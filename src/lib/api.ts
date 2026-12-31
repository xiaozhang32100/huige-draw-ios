import * as FileSystem from 'expo-file-system/legacy';
import { extractGeminiImageUrl } from './image-response';
import {
  describeImageModel,
  effectiveImageSize,
  formatFromMime,
  formatMime,
  inferImageProtocol,
  isImageModelId,
  modelChipLabel,
  providerLabel,
  clampGifFrames,
  clampGifFrameMs,
  type ImageFormat,
  type ImageProtocol,
} from './models';
import {
  ApiError,
  describeHttpStatus,
  localizeError,
  withDevDetail,
} from './messages';

// 协议类型与推断逻辑的唯一事实来源在 ./models（供应商登记表），这里只做转出，
// 避免 App 层同时从两个模块导入同一个类型。
export type { ImageProtocol } from './models';
// 清晰度换算同样只从一处出口暴露，App 层不必知道 Gemini 的 1K/2K/4K 细节。
export { effectiveImageSize } from './models';
export { inferImageProtocol } from './models';
export { nearestAspectRatio } from './models';
// 输出格式（PNG / JPG / GIF / SVG）相关工具统一从 models 转出，App 层只从本模块导入。
export type { ImageFormat } from './models';
export {
  IMAGE_FORMAT_OPTIONS,
  GIF_FRAME_CHOICES,
  GIF_DELAY_CHOICES_MS,
  clampGifFrames,
  clampGifFrameMs,
  formatMime,
  formatExtension,
  formatLabel,
  formatFromMime,
  formatFromFilename,
  detectImageFormatFromBase64,
  looksLikeHtmlBase64,
} from './models';

export const DEFAULT_API_BASE = 'https://pucoding.com';
export const DEFAULT_IMAGE_MODEL = 'gpt-image-2.6-sunburst';
// GPT Image 2.6（2026-11-04 发布）拆成两个模型 ID：
// - flare：小模型，速度快，官方建议新流程先试
// - sunburst：基础模型，细节、版式与编辑精度更高
// 两者都支持 /v1/images/generations 与 /v1/images/edits，并新增 output_format
// 的 gif / svg 取值（gif 另带 frame_count / frame_duration_ms；svg 仅 generations）。
// 2.5 及更早型号仍共用同一组端点，但没有 gif / svg 输出。
export const IMAGE_MODEL_PRESETS = [
  { id: 'gpt-image-2.6-sunburst', label: '2.6 Sunburst · 质' },
  { id: 'gpt-image-2.6-flare', label: '2.6 Flare · 快' },
  { id: 'gpt-image-2.5-flare', label: '2.5 Flare · 快' },
  { id: 'gpt-image-2.5-sunburst', label: '2.5 Sunburst · 质' },
  { id: 'gpt-image-2', label: 'Image 2 · 旧版' },
] as const;

// gpt-image-2.5 支持 low/medium/high/xhigh/max/auto（xhigh、max 为 2.5 新增；auto 为默认）。
export const IMAGE_QUALITY_OPTIONS = ['auto', 'low', 'medium', 'high', 'xhigh', 'max'] as const;
export const DEFAULT_IMAGE_QUALITY: (typeof IMAGE_QUALITY_OPTIONS)[number] = 'auto';

export type GenerateResult = { id?: string; type: 'image'; url: string; localUri?: string; prompt?: string; revised_prompt?: string; elapsed?: number; createdAt?: number; format?: ImageFormat; mimeType?: string; notice?: string };
// 生图协议：openai = OpenAI 兼容 Images API（GPT / Grok / 各类中转），
// gemini = Google generateContent / inlineData（gemini-*-image、imagen 系列）。
export type ImageModelOption = { id: string; protocol: ImageProtocol };
export type DirectApiConfig = { apiBase: string; apiKey: string; imageModel: string; imageProtocol?: ImageProtocol };
export type RefImage = { name: string; uri: string; mimeType?: string; width?: number; height?: number };

// 未显式记录协议时按模型名推断：判定逻辑见 ./models 的供应商登记表。
export { describeImageModel, providerLabel };

// 主页模型 chip 的短标签，实现见 ./models（按供应商 + 版本压缩长 id）。
export function imageModelChipLabel(model: string): string {
  return modelChipLabel(model);
}

type Json = Record<string, unknown>;

/** 判断任意值是否为普通对象（排除 null 与数组） */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 非对象统一收敛为空对象，避免层层判空；不改变原始值语义 */
function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

/** 非数组统一收敛为空数组 */
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** 从任意抛出值里安全取字段：错误对象不一定是 Error 实例，也可能是字符串/普通对象 */
function errorField(error: unknown, key: string): unknown {
  return isRecord(error) ? error[key] : undefined;
}

/** 从任意错误中提取 ApiError 兼容的 status / raw，非预期类型一律丢弃 */
function errorInit(error: unknown): { status?: number; raw?: string } {
  const status = errorField(error, 'status');
  const raw = errorField(error, 'raw');
  return {
    status: typeof status === 'number' ? status : undefined,
    raw: typeof raw === 'string' ? raw : undefined,
  };
}

function readJsonBody(text: string): Json {
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : { raw: text };
  } catch {
    return { raw: text };
  }
}

/** 从响应体里取服务端错误原文，只用于内部判定与开发期排查 */
function serverErrorText(json: Json): string {
  const err = json?.error;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object') {
    const record = asRecord(err);
    return String(record.message || record.code || JSON.stringify(err));
  }
  return typeof json?.raw === 'string' ? json.raw : '';
}

/**
 * 统一构造接口错误：message 是中文（可直接弹给用户），
 * raw 保留服务端原文，供"是否切换下一个端点"这类机器判定使用。
 */
function badResponseError(res: Response, json: Json): ApiError {
  const raw = serverErrorText(json);
  const endpointMissing =
    res.status === 404 ||
    res.status === 405 ||
    res.status === 501 ||
    /404|not found|invalid url|unsupported|not compatible|not support/i.test(raw);
  const message = raw
    ? localizeError({ message: raw, status: res.status })
    : describeHttpStatus(res.status);
  return new ApiError(withDevDetail(message, raw), {
    status: res.status,
    raw,
    endpointMissing,
  });
}

// 本地 AI Studio 生图慢，默认 fetch 走系统 60s 超时会被掐断。
// 统一拉满到 300s；测试连接等轻量请求另传短超时（快速失败）。
const DEFAULT_TIMEOUT_MS = 300_000;
const HEALTH_TIMEOUT_MS = 20_000;
// 连接阶段快速失败（<5s）才自动重试：此时请求大概率还没被服务端处理；
// 慢失败（含超时）不自动重试，避免重复消耗额度，交给用户点「重试」。
const NETWORK_RETRY_WINDOW_MS = 5_000;

type TextResponse = { res: Response; text: string };

/**
 * 发一次请求并读完响应体。
 *
 * 超时与外部取消必须覆盖「建立连接 → 等待响应头 → 读取响应体」全程。
 * 旧实现拿到响应头就清掉定时器：响应体卡住时 XHR 会一直占着 iOS 同域连接
 * （NSURLSession 默认每 host 6 条），连续几次后新请求全部排队直到失败，
 * 表现为「生图几次后连不上接口，退出重进才恢复」。这里把 res.text() 也纳入
 * 同一套超时/取消控制，请求结束时连接一定被释放。
 */
async function requestTextOnce(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<TextResponse> {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const { signal: _signal, ...fetchOptions } = options;
  const abortFromExternal = () => controller.abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener('abort', abortFromExternal);
  try {
    const res = await fetch(url, { ...fetchOptions, signal: controller.signal });
    const text = await res.text();
    // 响应体读完后再次确认外部取消：取消瞬间恰好返回的结果按取消处理。
    if (externalSignal?.aborted) throw new ApiError('已取消生成');
    return { res, text };
  } catch (e: unknown) {
    if (e instanceof ApiError) throw e;
    // 先看外部取消：不同平台 abort 抛出的错误类型不一致（AbortError / Network request failed），
    // 只要用户主动取消就统一转成"已取消生成"，避免误弹"生成失败"。
    if (externalSignal?.aborted) throw new ApiError('已取消生成');
    if (timedOut || errorField(e, 'name') === 'AbortError') {
      throw new ApiError(
        `请求超时（已等待 ${Math.round(timeoutMs / 1000)} 秒），请检查网络或稍后重试`,
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', abortFromExternal);
  }
}

/**
 * 带一次快速失败重试的请求入口。
 * 只重试「网络层错误（没拿到 HTTP 响应）、未取消、且第一次尝试在 5 秒内失败」的情况；
 * 超时（ApiError）与 HTTP 错误不重试。
 */
async function requestText(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = 0,
): Promise<TextResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const startedAt = Date.now();
    try {
      return await requestTextOnce(url, options, timeoutMs);
    } catch (e: unknown) {
      lastError = e;
      const elapsed = Date.now() - startedAt;
      if (attempt >= maxRetries) {
        console.warn(
          `[api] 请求失败 ${options.method || 'GET'} ${url} 耗时 ${elapsed}ms：${String(errorField(e, 'message') || e)}`,
        );
        break;
      }
      if (e instanceof ApiError) break;
      if (options.signal?.aborted) break;
      if (elapsed >= NETWORK_RETRY_WINDOW_MS) break;
      console.warn(
        `[api] 网络层快速失败 ${options.method || 'GET'} ${url} 耗时 ${elapsed}ms，自动重试一次`,
      );
    }
  }
  throw lastError;
}

function normalizeBaseUrl(input: string) {
  return String(input || '').trim().replace(/\/+$/, '').replace(/\/v1(?:beta)?$/, '');
}

// Gemini 官方地址常带 /v1beta 后缀，统一剥掉后由各调用方自行拼版本段。
function normalizeGeminiBaseUrl(input: string) {
  return normalizeBaseUrl(input);
}

function headersFor(config: DirectApiConfig, json = true) {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  return headers;
}

// Gemini 认证走 x-goog-api-key，不用 Bearer。
function geminiHeaders(config: { apiKey: string }, json = true) {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (config.apiKey?.trim()) headers['x-goog-api-key'] = config.apiKey.trim();
  return headers;
}

async function readAsBase64(uri: string): Promise<string> {
  if (!uri) throw new Error('参考图地址为空');
  if (/^data:/i.test(uri)) {
    const idx = uri.indexOf('base64,');
    if (idx < 0) throw new Error('参考图不是有效的 Base64 图片');
    return uri.slice(idx + 7);
  }
  try {
    return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  } catch {
    throw new Error('无法读取参考图，请重新选择图片');
  }
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string') {
      // 超长字符串（多为 base64）首尾不会带空白，跳过整串 trim 避免复制几 MB。
      if (value.length > 4096) {
        const head = value[0];
        const tail = value[value.length - 1];
        if (head && tail && !/\s/.test(head) && !/\s/.test(tail)) return value;
      }
      if (value.trim()) return value.trim();
    }
    if (Array.isArray(value)) {
      const nested = firstString(...value);
      if (nested) return nested;
    }
    if (isRecord(value)) {
      const nested = firstString(
        value.text,
        value.content,
        value.output_text,
        value.message,
        value.value,
        value.optimized,
        value.result,
        value.response,
        value.data,
        value.url,
        value.image_url,
      );
      if (nested) return nested;
    }
  }
  return '';
}

function normalizeMaybeBase64(value: string, format?: ImageFormat) {
  if (!value) return '';
  const trimmed = value.trim();
  const jsonLike = trimmed.startsWith('{') || trimmed.startsWith('[');
  if (jsonLike) return trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image/') || trimmed.startsWith('file:')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.length > 100) {
    // 大 base64 串避免整串正则：前 256 字符符合 base64 字符集即按 base64 处理，
    // 只有含换行时才做整串去空白，避免复制几 MB 字符串。
    if (/^[A-Za-z0-9+/=\r\n]+$/.test(trimmed.slice(0, 256))) {
      const clean = /[\r\n]/.test(trimmed) ? trimmed.replace(/\s+/g, '') : trimmed;
      return `data:${formatMime(format)};base64,` + clean;
    }
  }
  return trimmed;
}

function deepFindByKeys(value: unknown, keys: string[], seen = new Set<object>()): string {
  if (!value) return '';
  if (typeof value === 'string') return '';
  if (typeof value !== 'object') return '';
  if (seen.has(value)) return '';
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepFindByKeys(item, keys, seen);
      if (found) return found;
    }
    return '';
  }
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  for (const key of Object.keys(record)) {
    const found = deepFindByKeys(record[key], keys, seen);
    if (found) return found;
  }
  return '';
}

function contentText(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.map(contentText).filter(Boolean).join('\n').trim();
  }
  if (isRecord(value)) {
    return firstString(
      value.text,
      value.content,
      value.output_text,
      value.message,
      value.value,
      value.response_text,
      asRecord(value.delta).content,
    ) || '';
  }
  return '';
}

async function apiPost(config: DirectApiConfig, path: string, body: unknown, signal?: AbortSignal): Promise<Json> {
  const baseUrl = normalizeBaseUrl(config.apiBase);
  const { res, text } = await requestText(`${baseUrl}${path}`, {
    method: 'POST',
    headers: headersFor(config),
    body: JSON.stringify(body),
    signal,
  }, DEFAULT_TIMEOUT_MS, 1);
  const json = readJsonBody(text);
  if (!res.ok || json.error) throw badResponseError(res, json);
  return json;
}

function asImageUrl(item: unknown, format?: ImageFormat): string {
  if (!item) return '';
  if (typeof item === 'string') {
    return normalizeMaybeBase64(item, format);
  }
  if (!isRecord(item)) return '';
  if (typeof item.url === 'string' && item.url) return normalizeMaybeBase64(item.url, format);
  if (typeof item.image_url === 'string' && item.image_url) return normalizeMaybeBase64(item.image_url, format);
  if (typeof item.image === 'string' && item.image) return asImageUrl(item.image, format);
  const mime = formatMime(format);
  if (typeof item.b64_json === 'string' && item.b64_json) return `data:${mime};base64,${item.b64_json}`;
  if (typeof item.base64 === 'string' && item.base64) return `data:${mime};base64,${item.base64}`;
  if (typeof item.png_base64 === 'string' && item.png_base64) return `data:${mime};base64,${item.png_base64}`;
  return '';
}

function pickImageCandidate(raw: unknown, format?: ImageFormat) {
  const record = asRecord(raw);
  const result = asRecord(record.result);
  const pools: unknown[] = [
    record.data,
    record.images,
    record.output,
    record.results,
    result.images,
    record.result,
    record.image,
  ];
  for (const pool of pools) {
    if (Array.isArray(pool)) {
      for (const item of pool) {
        const url = asImageUrl(item, format);
        if (url) return { item, url };
      }
    } else if (pool) {
      const url = asImageUrl(pool, format);
      if (url) return { item: pool, url };
    }
  }
  const direct = asImageUrl(raw, format);
  if (direct) return { item: raw, url: direct };
  return null;
}

function normalizeImageUrl(url: string, baseUrl: string) {
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${baseUrl}${url}`;
  return url;
}

// 比例 × 分辨率 → 实际像素。对齐 gpt-image-2.5 尺寸规则：
// 每条边必须是 16 的倍数、单边 ≤ 3840px、长短边比例 ≤ 3:1、
// 总像素需在 655,360–8,294,400 之间（超过 2560x1440 属实验性，仍可请求）。
// resolution: 'std'(标准 1K) | '2k' | '4k'
const SIZE_TABLE: Record<string, Record<string, string>> = {
  std: { '1:1': '1024x1024', '3:4': '864x1152', '4:3': '1152x864', '16:9': '1792x1008', '9:16': '1008x1792', '2:3': '832x1248', '3:2': '1248x832', '4:5': '896x1120', '5:4': '1120x896', '21:9': '1568x672' },
  '2k': { '1:1': '2048x2048', '3:4': '1536x2048', '4:3': '2048x1536', '16:9': '2560x1440', '9:16': '1440x2560', '2:3': '1664x2496', '3:2': '2496x1664', '4:5': '1792x2240', '5:4': '2240x1792', '21:9': '3136x1344' },
  '4k': { '1:1': '2880x2880', '3:4': '2160x2880', '4:3': '2880x2160', '16:9': '3840x2160', '9:16': '2160x3840', '2:3': '2336x3504', '3:2': '3504x2336', '4:5': '2560x3200', '5:4': '3200x2560', '21:9': '3808x1632' },
};

function sizeValue(size: string, resolution = 'std') {
  const tier = SIZE_TABLE[resolution] || SIZE_TABLE.std;
  return tier[size] || tier['1:1'];
}

function imageUrlFromResponse(data: Json, format?: ImageFormat) {
  const deep = deepFindByKeys(data, ['url', 'image_url', 'imageUrl', 'image', 'b64_json', 'base64', 'png_base64']);
  if (deep) return normalizeMaybeBase64(deep, format);
  // 各种中转网关的返回结构差异很大，这里把嵌套层级摊平成局部变量再逐个取值，
  // 取值顺序与改造前完全一致；非对象/非数组一律按空处理。
  const body = asRecord(data.data);
  const bodyFirst = asRecord(asArray(data.data)[0]);
  const bodyFirstContent = asRecord(asArray(bodyFirst.content)[0]);
  const imagesFirst = asRecord(asArray(data.images)[0]);
  const outputFirst = asRecord(asArray(data.output)[0]);
  const outputFirstContent = asRecord(asArray(outputFirst.content)[0]);
  const response = asRecord(data.response);
  const responseOutputFirst = asRecord(asArray(response.output)[0]);
  const responseOutputFirstContent = asRecord(asArray(responseOutputFirst.content)[0]);
  const choiceFirst = asRecord(asArray(data.choices)[0]);
  const direct = firstString(
    data.url,
    data.image,
    data.image_url,
    data.imageUrl,
    data.output,
    data.result,
    data.content,
    data.output_text,
    data.response,
    body.url,
    body.image,
    body.image_url,
    body.imageUrl,
    body.output,
    body.result,
    body.content,
    body.output_text,
    body.response,
    bodyFirst.url,
    bodyFirst.image,
    bodyFirst.image_url,
    bodyFirst.b64_json,
    bodyFirst.base64,
    bodyFirst.png_base64,
    bodyFirstContent.text,
    bodyFirstContent.output_text,
    imagesFirst.url,
    imagesFirst.image_url,
    imagesFirst.b64_json,
    imagesFirst.base64,
    outputFirst.url,
    outputFirst.image_url,
    outputFirst.b64_json,
    outputFirst.base64,
    outputFirstContent.text,
    outputFirstContent.output_text,
    responseOutputFirstContent.text,
    responseOutputFirstContent.output_text,
    response.output_text,
    asRecord(choiceFirst.message).content,
    choiceFirst.text,
    asRecord(choiceFirst.delta).content,
    choiceFirst.content,
  );
  if (!direct) return '';
  return normalizeMaybeBase64(contentText(direct) || direct, format);
}

function revisedPromptFromResponse(data: Json) {
  const body = asRecord(data.data);
  const response = asRecord(data.response);
  return firstString(
    data.revised_prompt,
    data.revisedPrompt,
    data.prompt,
    body.revised_prompt,
    body.revisedPrompt,
    response.revised_prompt,
    response.prompt,
  );
}

function assertImageResult(data: Json, format?: ImageFormat): GenerateResult {
  const geminiUrl = extractGeminiImageUrl(data);
  if (geminiUrl) {
    // Gemini inlineData 自带 mimeType，按它记录真实格式（gif/svg 不会走这里）。
    const mime = /^data:([^;,]+)/i.exec(geminiUrl)?.[1];
    const geminiFormat = formatFromMime(mime) || format || 'png';
    return { type: 'image', url: geminiUrl, format: geminiFormat, mimeType: formatMime(geminiFormat) };
  }
  if (Array.isArray(data.candidates)) {
    throw new Error('接口未返回图片，请确认所选模型支持生图；返回的是文本或内容被拦截。');
  }
  const found = pickImageCandidate(data, format);
  const base = typeof data.baseUrl === 'string' && data.baseUrl ? data.baseUrl : DEFAULT_API_BASE;
  const url = normalizeImageUrl(found?.url || imageUrlFromResponse(data, format), normalizeBaseUrl(base));
  if (!url) {
    const preview = JSON.stringify(data).slice(0, 600);
    throw new ApiError(
      withDevDetail('接口返回成功，但没能解析出图片。请确认所选模型支持生图，或内容是否被拦截', preview),
    );
  }
  // 未指定格式（2.5 及更早模型）时按默认 PNG 记录，保存阶段仍会按文件魔数校正。
  const resultFormat = format || 'png';
  return {
    id: firstString(data.id, asRecord(data.data).id, asRecord(data.response).id),
    type: 'image',
    url,
    revised_prompt: revisedPromptFromResponse(data),
    format: resultFormat,
    mimeType: formatMime(resultFormat),
  };
}

// gpt-image 系列（含 2.5）走 OpenAI Images API 时：
// - 不接受 response_format，默认即返回 b64_json（asImageUrl 已兼容该形态）；
// - quality 是请求参数（auto/low/medium/high/xhigh/max），不是提示词里的形容词。
// 非 gpt-image 模型保持旧行为，不附加 quality。
function isGptImageModel(model?: string) {
  return /gpt-image/i.test(String(model || ''));
}

// Gemini 协议生图（含以图改图）：参考图以 inlineData parts 传入，
// 图片从 candidates[].content.parts[].inlineData.data（base64）解析。
/**
 * 服务端是否明确因为清晰度参数报错。
 * 只用于决定"去掉该字段重试一次"，因此判定必须窄：提到 imageSize /
 * sampleImageSize 才算，避免把无关的 400 也重试一遍（重试会多消耗一次额度）。
 */
function rejectsImageSize(json: Json): boolean {
  const text = `${serverErrorText(json)} ${typeof json?.raw === 'string' ? json.raw : ''}`;
  return /image_?size/i.test(text);
}

async function generateImageGemini(config: DirectApiConfig, payload: { prompt: string; size: string; resolution?: string; signal?: AbortSignal; images?: RefImage[] }): Promise<GenerateResult> {
  const baseUrl = normalizeGeminiBaseUrl(config.apiBase);
  // Imagen 使用 predict 协议；当前接口只支持文生图，参考图编辑交给 Gemini image 模型。
  if (/^imagen/i.test(config.imageModel)) {
    if (payload.images?.length) {
      throw new Error('Imagen 模型不支持当前参考图编辑协议，请选择 gemini-*-image 模型');
    }
    // Imagen 的清晰度字段叫 sampleImageSize（1K/2K），与 Gemini 的 imageSize 不同名。
    const imageSize = effectiveImageSize(payload.resolution, config.imageModel);
    const buildBody = (withSize: boolean) => ({
      instances: [{ prompt: payload.prompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio: /^\d+:\d+$/.test(payload.size) ? payload.size : '1:1',
        ...(withSize && imageSize ? { sampleImageSize: imageSize } : {}),
      },
    });
    const call = async (withSize: boolean) => {
      const { res, text } = await requestText(`${baseUrl}/v1beta/models/${encodeURIComponent(config.imageModel)}:predict`, {
        method: 'POST',
        headers: geminiHeaders(config),
        body: JSON.stringify(buildBody(withSize)),
        signal: payload.signal,
      }, DEFAULT_TIMEOUT_MS, 1);
      return { res, json: readJsonBody(text) };
    };
    let { res, json } = await call(true);
    if ((!res.ok || json.error) && imageSize && rejectsImageSize(json)) {
      ({ res, json } = await call(false));
    }
    if (!res.ok || json.error) throw badResponseError(res, json);
    const prediction = asRecord(asArray(json.predictions)[0]);
    const b64 = prediction.bytesBase64Encoded || prediction.bytes_base64_encoded || prediction.b64_json;
    if (typeof b64 === 'string' && b64) {
      const mimeRaw = prediction.mimeType || prediction.mime_type;
      const mime = typeof mimeRaw === 'string' && mimeRaw ? mimeRaw : 'image/png';
      return { type: 'image', url: `data:${mime};base64,${b64}` };
    }
    json.baseUrl = baseUrl;
    return assertImageResult(json);
  }

  const parts: Record<string, unknown>[] = [];
  for (const img of payload.images || []) {
    const data = await readAsBase64(img.uri);
    if (data) parts.push({ inlineData: { mimeType: img.mimeType || 'image/png', data } });
  }
  parts.push({ text: payload.prompt });

  const aspectRatio = /^\d+:\d+$/.test(payload.size || '') ? payload.size : undefined;
  // 2K / 4K 必须通过 generationConfig.imageConfig.imageSize 下发（取值 1K/2K/4K）。
  // 改造前这个字段完全没发，所以清晰度选择对 Gemini 生图毫无作用。
  const imageSize = effectiveImageSize(payload.resolution, config.imageModel);

  const buildBody = (withSize: boolean) => {
    const generationConfig: Record<string, unknown> = { responseModalities: ['TEXT', 'IMAGE'] };
    const imageConfig: Record<string, unknown> = {};
    if (aspectRatio) imageConfig.aspectRatio = aspectRatio;
    if (withSize && imageSize) imageConfig.imageSize = imageSize;
    if (Object.keys(imageConfig).length) generationConfig.imageConfig = imageConfig;
    return { contents: [{ role: 'user', parts }], generationConfig };
  };

  const call = async (withSize: boolean) => {
    const { res, text } = await requestText(`${baseUrl}/v1beta/models/${encodeURIComponent(config.imageModel)}:generateContent`, {
      method: 'POST',
      headers: geminiHeaders(config),
      body: JSON.stringify(buildBody(withSize)),
      signal: payload.signal,
    }, DEFAULT_TIMEOUT_MS, 1);
    return { res, json: readJsonBody(text) };
  };

  let { res, json } = await call(true);
  // 初代 Nano Banana（gemini-2.5-flash-image）只支持 1K，部分中转站也没实现
  // imageSize。这类拒绝不该让用户卡死：去掉该字段重试一次，至少能出图。
  if ((!res.ok || json.error) && imageSize && rejectsImageSize(json)) {
    ({ res, json } = await call(false));
  }
  if (!res.ok || json.error) throw badResponseError(res, json);
  // 兜底：个别中转网关会把 Gemini 结果包装成 b64_json / url 结构。
  json.baseUrl = baseUrl;
  return assertImageResult(json);
}

/**
 * 解析实际要下发的 output_format。
 *
 * - 只有支持多格式的模型（当前为 GPT Image 2.6）才会带 output_format；
 *   2.5 及更早型号返回 null，请求体与改造前完全一致，不引入新的失败面。
 * - 请求了模型不支持的格式时收敛为 png（而不是把不认识的字段发给网关）。
 */
function resolveOutputFormat(
  requested: string | undefined,
  caps: { formats: ImageFormat[] },
): ImageFormat | null {
  if (!caps.formats || caps.formats.length <= 1) return null;
  const raw = String(requested || 'png').toLowerCase();
  const normalized: ImageFormat =
    raw === 'jpg' ? 'jpeg' : (raw as ImageFormat);
  return caps.formats.includes(normalized) ? normalized : 'png';
}

/**
 * 把输出格式与动图参数写进请求体（JSON 与 FormData 共用同一套规则）。
 * - gif：frame_count 2–16（默认 9），frame_duration_ms 20–2000 且按 10ms 取整（默认 200）
 * - svg：n 必须为 1，支持透明背景；仅 generations 可用（edits 在调用前已拦截）
 */
function formatRequestParams(
  format: ImageFormat,
  payload: { frameCount?: number; frameDurationMs?: number },
): Record<string, string | number> {
  if (format === 'gif') {
    return {
      frame_count: clampGifFrames(payload.frameCount),
      frame_duration_ms: clampGifFrameMs(payload.frameDurationMs),
    };
  }
  if (format === 'svg') {
    return { n: 1, background: 'transparent' };
  }
  return {};
}

type ImageFormatPayload = {
  format?: ImageFormat;
  frameCount?: number;
  frameDurationMs?: number;
};

export async function generateImage(config: DirectApiConfig, payload: { prompt: string; size: string; resolution?: string; quality?: string; signal?: AbortSignal } & ImageFormatPayload) {
  const protocol = config.imageProtocol || inferImageProtocol(config.imageModel);
  if (protocol === 'gemini') return generateImageGemini(config, payload);
  const baseUrl = normalizeBaseUrl(config.apiBase);
  const px = sizeValue(payload.size, payload.resolution);
  const quality = payload.quality?.trim();
  // 尺寸与 quality 是否发送，由供应商能力决定：
  // Grok 不接受 size/quality，FLUX/Seedream 等只认 size，只有 GPT Image 认 quality。
  const caps = describeImageModel(config.imageModel);
  const outputFormat = resolveOutputFormat(payload.format, caps);
  const body: Record<string, unknown> = { model: config.imageModel, prompt: payload.prompt, n: 1 };
  if (caps.size) body.size = px;
  if (caps.quality && quality) body.quality = quality;
  if (outputFormat) {
    body.output_format = outputFormat;
    Object.assign(body, formatRequestParams(outputFormat, payload));
  }
  try {
    const data = await apiPost(config, '/v1/images/generations', body, payload.signal);
    data.baseUrl = baseUrl;
    return assertImageResult(data, outputFormat || undefined);
  } catch (e: unknown) {
    // 用户主动取消不属于接口故障，原样抛出，避免被包上调试信息。
    if (/已取消生成/.test(String(errorField(e, 'message') || e))) throw e;
    // 端点与模型只放进开发期调试信息，不拼进用户看到的文案里。
    throw new ApiError(
      withDevDetail(
        localizeError(e),
        `POST /v1/images/generations · 模型 ${config.imageModel}${outputFormat ? ` · 格式 ${outputFormat}` : ''}`,
      ),
      errorInit(e),
    );
  }
}

// 以图改图的提示词锚定。
// 只把用户原话丢给模型时，模型会把它当成"新图描述"从零重画，参考图等于没用。
// 这里统一补一句"先守住参考图"的约束；用户已经自己写了这类约束就不再重复。
const EDIT_ANCHOR = '以参考图为基础修改，保持主体、构图与人物身份一致：';
function anchorEditPrompt(prompt: string) {
  const text = String(prompt || '').trim();
  if (!text) return EDIT_ANCHOR;
  if (/保持|保留|不变|不要改变|基于(这张|参考)|在原图/.test(text)) return text;
  return `${EDIT_ANCHOR}${text}`;
}

export async function editImage(config: DirectApiConfig, payload: { prompt: string; size: string; images: RefImage[]; resolution?: string; quality?: string; signal?: AbortSignal } & ImageFormatPayload) {
  if (!payload.images?.length) throw new Error('参考图编辑需要先上传图片');
  const protocol = config.imageProtocol || inferImageProtocol(config.imageModel);
  const prompt = anchorEditPrompt(payload.prompt);
  if (protocol === 'gemini') return generateImageGemini(config, { ...payload, prompt });
  const baseUrl = normalizeBaseUrl(config.apiBase);
  const quality = payload.quality?.trim();
  const caps = describeImageModel(config.imageModel);
  const outputFormat = resolveOutputFormat(payload.format, caps);
  // 官方限制：SVG 只能在 /v1/images/generations 输出，edits 端点不支持，
  // SVG 也不能作为编辑的输入图。提前拦截，避免发出必失败的请求。
  if (outputFormat === 'svg') {
    throw new ApiError('SVG 仅支持文生图，不支持以图改图。请改用 PNG 或 GIF，或切回文生图模式。');
  }
  // input_fidelity 只有 gpt-image 系列认，其它模型传了可能直接 400。
  const supportsFidelity = isGptImageModel(config.imageModel);
  // 多图字段兼容策略：官方 edits 多图用 image[]；部分中转站只认重复的 image 字段，
  // 还有的仅支持单图。按 array → repeat → single 依次降级，single 成功时附带提示。
  type ImageFieldMode = 'array' | 'repeat' | 'single';
  const modes: ImageFieldMode[] = payload.images.length > 1 ? ['array', 'repeat', 'single'] : ['single'];
  const fieldNameFor = (mode: ImageFieldMode) => (mode === 'array' ? 'image[]' : 'image');
  const imagesFor = (mode: ImageFieldMode) => (mode === 'single' ? payload.images.slice(0, 1) : payload.images);

  const buildForm = (withFidelity: boolean, mode: ImageFieldMode) => {
    const form = new FormData();
    form.append('model', config.imageModel);
    form.append('prompt', prompt);
    if (caps.size) form.append('size', sizeValue(payload.size, payload.resolution));
    form.append('n', '1');
    if (caps.quality && quality) form.append('quality', quality);
    if (outputFormat) {
      form.append('output_format', outputFormat);
      const extra = formatRequestParams(outputFormat, payload);
      Object.keys(extra).forEach((k) => form.append(k, String(extra[k])));
    }
    // 默认 low 只保留大意，人脸/材质/文字会漂；high 才是真正"照着改"。
    if (supportsFidelity && withFidelity) form.append('input_fidelity', 'high');
    const field = fieldNameFor(mode);
    imagesFor(mode).forEach((img, i) => {
      form.append(field, { uri: img.uri, name: img.name || `ref-${i + 1}.png`, type: img.mimeType || 'image/png' } as unknown as Blob);
    });
    return form;
  };

  let lastError: unknown = null;
  outer: for (const ep of ['/v1/images/edits', '/v1/images/edit']) {
    for (const mode of modes) {
      let withFidelity = supportsFidelity;
      let nextMode = false;
      let nextEndpoint = false;
      // 第二轮只在"网关不认识 input_fidelity"时发生，用于降级兼容老中转。
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const form = buildForm(withFidelity, mode);
        let res: Response;
        let json: Json;
        try {
          const r = await requestText(`${baseUrl}${ep}`, { method: 'POST', headers: config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : undefined, body: form, signal: payload.signal }, DEFAULT_TIMEOUT_MS, 1);
          res = r.res;
          json = readJsonBody(r.text);
        } catch (e: unknown) {
          const raw = String(errorField(e, 'raw') || errorField(e, 'message') || e);
          if (/已取消生成/.test(raw)) throw e;
          lastError = e;
          if (/404|not found|Invalid URL|unsupported|not compatible/i.test(raw)) {
            nextEndpoint = true;
            break;
          }
          throw e;
        }
        if (res.ok && !json.error) {
          json.baseUrl = baseUrl;
          const result = assertImageResult(json, outputFormat || undefined);
          if (mode === 'single' && payload.images.length > 1) {
            return { ...result, notice: '当前接口仅支持单张参考图，已使用第一张图改图。' };
          }
          return result;
        }
        const err = badResponseError(res, json);
        lastError = err;
        // 判定用服务端原文。
        const raw = err.raw || '';
        const clientError = res.status >= 400 && res.status < 500;
        // 多图字段/数量不被支持：降级到下一个字段方案（array → repeat → single）。
        if (clientError && mode !== 'single' && /image|multiple|array|too many|count|only one|number of|single/i.test(raw)) {
          nextMode = true;
          break;
        }
        // 网关不认识 input_fidelity：去掉该字段重试一次。
        if (clientError && withFidelity && /input_fidelity|(unsupported|unknown|unrecognized|invalid).{0,40}(param|field|argument)/i.test(raw)) {
          withFidelity = false;
          continue;
        }
        if (/404|not found|Invalid URL/i.test(raw)) {
          nextEndpoint = true;
          break;
        }
        throw err;
      }
      if (nextEndpoint) continue outer;
      if (nextMode) continue;
    }
  }
  throw lastError ?? new ApiError('参考图编辑接口调用失败，请稍后重试');
}

// 拉取可用模型列表：
// - openai 协议：GET {base}/v1/models（GPT / Grok / 中转网关通用）
// - gemini 协议：GET {base}/v1beta/models，按名称与能力过滤出图像模型
// 图像模型识别统一走 ./models 的供应商登记表（覆盖 OpenAI / Google / xAI /
// Black Forest / 字节 / 阿里 / 快手 / Ideogram / Recraft / Stability 等），
// 不再在这里维护第二份正则，避免两处漂移导致漏模型。
const MODELS_FETCH_TIMEOUT_MS = 60_000;

export async function fetchImageModels(config: { apiBase: string; apiKey: string; protocol?: ImageProtocol }): Promise<string[]> {
  const protocol = config.protocol || 'openai';
  if (protocol === 'gemini') {
    const baseUrl = normalizeGeminiBaseUrl(config.apiBase);
    const { res, text } = await requestText(`${baseUrl}/v1beta/models?pageSize=1000`, {
      headers: geminiHeaders(config, false),
    }, MODELS_FETCH_TIMEOUT_MS, 1);
    const json = readJsonBody(text);
    if (!res.ok || json.error) throw badResponseError(res, json);
    const models = asArray(json.models);
    const ids: string[] = models
      .map((m) => {
        const record = asRecord(m);
        const id = String(record.name || '').replace(/^models\//, '').trim();
        const methods = Array.isArray(record.supportedGenerationMethods) ? record.supportedGenerationMethods : [];
        return { id, imageLike: isImageModelId(id) || methods.includes('predict') };
      })
      .filter((x) => x.id && x.imageLike)
      .map((x) => x.id);
    return Array.from(new Set(ids)).sort();
  }
  const baseUrl = normalizeBaseUrl(config.apiBase);
  const { res, text } = await requestText(`${baseUrl}/v1/models`, {
    headers: headersFor(config as DirectApiConfig, false),
  }, MODELS_FETCH_TIMEOUT_MS, 1);
  const json = readJsonBody(text);
  if (!res.ok || json.error) throw badResponseError(res, json);
  const pool = Array.isArray(json.data) ? json.data : Array.isArray(json.models) ? json.models : [];
  const ids: string[] = pool
    .map((m) => {
      if (typeof m === 'string') return m;
      const record = asRecord(m);
      return String(record.id || record.name || '').replace(/^models\//, '').trim();
    })
    .filter(Boolean);
  // 图像相关模型排前面，纯文本模型靠后，避免长列表里找不到生图模型。
  return Array.from(new Set(ids))
    .sort((a, b) => Number(isImageModelId(b)) - Number(isImageModelId(a)) || a.localeCompare(b))
    .slice(0, 200);
}

export async function health(config: DirectApiConfig) {
  const protocol = config.imageProtocol || inferImageProtocol(config.imageModel);
  const attempts = protocol === 'gemini'
    ? [{ base: normalizeGeminiBaseUrl(config.apiBase), path: '/v1beta/models', headers: geminiHeaders(config, false) }]
    : [
        { base: normalizeBaseUrl(config.apiBase), path: '/v1/health', headers: config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } as Record<string, string> : {} },
        { base: normalizeBaseUrl(config.apiBase), path: '/v1/models', headers: config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } as Record<string, string> : {} },
      ];
  let lastErr = '';
  for (const attempt of attempts) {
    try {
      const { res, text } = await requestText(`${attempt.base}${attempt.path}`, {
        headers: attempt.headers,
      }, HEALTH_TIMEOUT_MS, 1);
      const json = readJsonBody(text);
      if (!res.ok) throw badResponseError(res, json);
      return { ok: true, baseUrl: attempt.base, imageModel: config.imageModel, raw: json };
    } catch (e: unknown) {
      lastErr = localizeError(e, '连接失败，请检查接口地址与网络');
    }
  }
  return { ok: false, baseUrl: attempts[0].base, imageModel: config.imageModel, error: lastErr };
}
