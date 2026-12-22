/**
 * 生图模型的「供应商 → 协议 → 能力」登记表。
 *
 * 为什么必须单独一张表：
 * 1) 协议形状不同。Google 走 generateContent + inlineData；其余厂商在中转站上
 *    基本都是 OpenAI 兼容的 /v1/images/*。协议判错会出现"请求 200 但完全不按
 *    参考图改"——因为把图塞给了不认识图片字段的端点。
 * 2) 能力边界不同。有的模型根本没有编辑接口（imagen / grok / dall-e-3），
 *    有的不认 quality、有的不认 size。提前知道才能给出准确提示，
 *    而不是发一个注定失败的请求再让用户看报错。
 * 3) /v1/models 只返回 id，不返回供应商，只能靠命名规则反查。
 *
 * 维护约定：新增厂商只在 RULES 里加一条，不要在业务代码里散落正则。
 */

export type ImageProtocol = 'openai' | 'gemini';

export type ImageProvider =
  | 'openai'
  | 'google'
  | 'xai'
  | 'bfl'
  | 'bytedance'
  | 'alibaba'
  | 'kuaishou'
  | 'ideogram'
  | 'recraft'
  | 'stability'
  | 'midjourney'
  | 'luma'
  | 'zhipu'
  | 'baidu'
  | 'tencent'
  | 'unknown';

/** 改图能力：yes 确定支持 / no 确定不支持 / unknown 取决于中转站实现，允许尝试 */
export type EditCapability = 'yes' | 'no' | 'unknown';

/** Gemini imageConfig.imageSize 的三档取值 */
export type ImageSizeTier = '1K' | '2K' | '4K';

const SIZE_ORDER: readonly ImageSizeTier[] = ['1K', '2K', '4K'];

/**
 * 生图输出格式。
 * png / jpeg 为通用静态图；gif 为动图、svg 为矢量图（GPT Image 2.6 新增能力）；
 * webp 仅用于识别服务端实际返回的格式，不作为界面选项暴露。
 */
export type ImageFormat = 'png' | 'jpeg' | 'gif' | 'svg' | 'webp';

/** 创作页「格式」一行的可选项 */
export const IMAGE_FORMAT_OPTIONS: readonly { key: ImageFormat; label: string }[] = [
  { key: 'png', label: 'PNG' },
  { key: 'jpeg', label: 'JPG' },
  { key: 'gif', label: 'GIF' },
  { key: 'svg', label: 'SVG' },
];

/** GIF 帧数 / 帧间隔的官方取值范围与默认值（GPT Image 2.6） */
export const GIF_FRAME_MIN = 2;
export const GIF_FRAME_MAX = 16;
export const GIF_FRAME_DEFAULT = 9;
export const GIF_DELAY_MIN_MS = 20;
export const GIF_DELAY_MAX_MS = 2000;
export const GIF_DELAY_DEFAULT_MS = 200;
export const GIF_FRAME_CHOICES: readonly number[] = [4, 6, 9, 12, 16];
export const GIF_DELAY_CHOICES_MS: readonly number[] = [80, 120, 200, 300, 500];

export function clampGifFrames(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return GIF_FRAME_DEFAULT;
  return Math.min(GIF_FRAME_MAX, Math.max(GIF_FRAME_MIN, n));
}

/** 帧间隔按 10ms 取整（接口要求），并收敛到 20–2000ms */
export function clampGifFrameMs(value: unknown): number {
  const n = Math.round(Number(value));
  const safe = Number.isFinite(n) ? n : GIF_DELAY_DEFAULT_MS;
  const clamped = Math.min(GIF_DELAY_MAX_MS, Math.max(GIF_DELAY_MIN_MS, safe));
  return Math.round(clamped / 10) * 10;
}

const FORMAT_MIME: Record<ImageFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

export function formatMime(format?: string): string {
  return FORMAT_MIME[(String(format || 'png').toLowerCase() as ImageFormat)] || 'image/png';
}

/** 文件扩展名：jpeg 用 .jpg，其余同名 */
export function formatExtension(format?: string): string {
  const f = String(format || 'png').toLowerCase();
  if (f === 'jpeg' || f === 'jpg') return 'jpg';
  if (f === 'gif' || f === 'svg' || f === 'webp') return f;
  return 'png';
}

export function formatLabel(format?: string): string {
  const f = String(format || 'png').toLowerCase();
  if (f === 'jpeg' || f === 'jpg') return 'JPG';
  if (f === 'gif') return 'GIF';
  if (f === 'svg') return 'SVG';
  if (f === 'webp') return 'WebP';
  return 'PNG';
}

export function formatFromMime(mime?: string): ImageFormat | null {
  const m = String(mime || '').toLowerCase();
  if (m.includes('svg')) return 'svg';
  if (m.includes('gif')) return 'gif';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpeg';
  if (m.includes('webp')) return 'webp';
  if (m.includes('png')) return 'png';
  return null;
}

export function formatFromFilename(name?: string): ImageFormat | null {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)(?:[?#].*)?$/);
  if (!m) return null;
  const ext = m[1];
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg';
  if (ext === 'gif' || ext === 'svg' || ext === 'png' || ext === 'webp') return ext;
  return null;
}

function decodeBase64Head(base64: string): Uint8Array {
  const clean = String(base64 || '')
    .replace(/^data:[^,]*,/, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '=') break;
    const v = alphabet.indexOf(ch);
    if (v < 0) continue;
    buffer = ((buffer << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

/**
 * 生图接口支持的画面比例（Gemini aspectRatio 列表；OpenAI 兼容侧在像素表补齐）。
 * 顺序按从方到长排列，便于界面与匹配逻辑共用同一份定义。
 */
export const ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
] as const;

export type AspectRatio = (typeof ASPECT_RATIOS)[number];

function ratioNumber(ratio: string): number {
  const [w, h] = ratio.split(':').map(Number);
  return w > 0 && h > 0 ? w / h : 1;
}

/**
 * 把参考图宽高匹配到接口支持的最接近比例。
 * 用对数距离比较（横竖方向对称），无效尺寸回退 1:1。
 */
export function nearestAspectRatio(width?: number, height?: number): AspectRatio {
  const w = Number(width);
  const h = Number(height);
  if (!(w > 0) || !(h > 0)) return '1:1';
  const target = Math.log(w / h);
  let best: AspectRatio = '1:1';
  let bestScore = Infinity;
  for (const ratio of ASPECT_RATIOS) {
    const score = Math.abs(Math.log(ratioNumber(ratio)) - target);
    if (score < bestScore) {
      bestScore = score;
      best = ratio;
    }
  }
  return best;
}

/**
 * 从文件头（base64 编码的前若干字节）识别真实图片格式。
 *
 * 为什么需要它：中转站可能忽略 output_format 参数，请求 SVG/GIF 却返回 PNG，
 * 也可能返回 200 + HTML 错误页。保存时若只信请求参数，就会把 PNG 字节写进
 * .svg 文件，或把网页存成 .gif。这里按魔数判定，扩展名永远跟真实内容一致。
 */
export function detectImageFormatFromBase64(base64Head: string): ImageFormat | null {
  const bytes = decodeBase64Head(base64Head);
  if (bytes.length < 4) return null;
  const starts = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (starts([0xff, 0xd8, 0xff])) return 'jpeg';
  if (starts([0x47, 0x49, 0x46, 0x38])) return 'gif';
  if (
    starts([0x52, 0x49, 0x46, 0x46]) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  // 文本型 SVG：允许 UTF-8 BOM 与空白，要求开头是 <svg 或 XML/DOCTYPE 声明且包含 <svg
  let i = 0;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) i = 3;
  let text = '';
  for (; i < bytes.length && text.length < 240; i++) text += String.fromCharCode(bytes[i]);
  const trimmed = text.replace(/^\s+/, '').toLowerCase();
  if (trimmed.startsWith('<svg')) return 'svg';
  // 允许 XML 声明 / DOCTYPE / 注释在前，只要开头是标签且前若干字节内出现 <svg
  if (
    trimmed.startsWith('<') &&
    !/^<(!doctype\s+html|html)\b/.test(trimmed) &&
    /<svg[\s>]/.test(trimmed)
  ) {
    return 'svg';
  }
  return null;
}

/** 网关把 200 + HTML 错误页当图片返回时的识别（避免把网页存成图片文件） */
export function looksLikeHtmlBase64(base64Head: string): boolean {
  const bytes = decodeBase64Head(base64Head);
  let text = '';
  for (let i = 0; i < Math.min(bytes.length, 160); i++) text += String.fromCharCode(bytes[i]);
  return /^\s*<(!doctype\s+html|html|head|body)\b/i.test(text);
}

export type ProviderSpec = {
  /** 供应商中文名，展示用 */
  label: string;
  protocol: ImageProtocol;
  edit: EditCapability;
  /** 是否接受 OpenAI 的 quality 参数 */
  quality: boolean;
  /** 是否接受 OpenAI 的 size 参数 */
  size: boolean;
  /** Gemini 协议下 imageSize 的最高档；OpenAI 兼容协议不用此字段，为 undefined */
  maxSize?: ImageSizeTier;
  /** 支持通过 output_format 指定的输出格式；缺省仅 png（保持老模型行为不变） */
  formats?: ImageFormat[];
};

const SPECS: Record<ImageProvider, ProviderSpec> = {
  // GPT Image 系列：/v1/images/generations + /v1/images/edits，认 quality 与自定义 size
  openai: { label: 'OpenAI', protocol: 'openai', edit: 'yes', quality: true, size: true },
  // Gemini Image（Nano Banana）走 Google 原生协议；Imagen 单独在规则里降级为不支持改图
  // maxSize 表示 imageConfig.imageSize 的最高档：Nano Banana 2 / Pro 支持 4K。
  google: { label: 'Google', protocol: 'gemini', edit: 'yes', quality: false, size: false, maxSize: '4K' },
  // Grok Imagine：OpenAI 形状，但不认 size / quality，也没有编辑接口
  xai: { label: 'xAI', protocol: 'openai', edit: 'no', quality: false, size: false },
  // FLUX：Kontext 系列支持改图，走 OpenAI 兼容层
  bfl: { label: 'Black Forest', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  // Seedream 生图 / SeedEdit 改图
  bytedance: { label: '字节跳动', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  // 通义万相 / Qwen-Image / Qwen-Image-Edit
  alibaba: { label: '阿里通义', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  kuaishou: { label: '快手可图', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  ideogram: { label: 'Ideogram', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  recraft: { label: 'Recraft', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  stability: { label: 'Stability', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  // Midjourney 在绝大多数中转站只有任务式接口，标准 Images API 调不通
  midjourney: { label: 'Midjourney', protocol: 'openai', edit: 'no', quality: false, size: false },
  luma: { label: 'Luma', protocol: 'openai', edit: 'no', quality: false, size: false },
  zhipu: { label: '智谱', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  baidu: { label: '百度文心', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  tencent: { label: '腾讯混元', protocol: 'openai', edit: 'unknown', quality: false, size: true },
  unknown: { label: '其它', protocol: 'openai', edit: 'unknown', quality: false, size: true },
};

type Rule = {
  re: RegExp;
  provider: ImageProvider;
  /** 同一供应商内部能力不同的模型，在这里单独覆盖 */
  edit?: EditCapability;
  /** 同供应商内部清晰度上限不同的模型，在这里单独覆盖 */
  maxSize?: ImageSizeTier;
  /** 同供应商内部输出格式不同的模型，在这里单独覆盖 */
  formats?: ImageFormat[];
};

/**
 * 顺序有意义：先匹配更具体的规则。
 * 例如 imagen 与 gemini-image 同属 Google，但 imagen 没有图片编辑接口、最高 2K。
 */
const RULES: Rule[] = [
  { re: /imagen/i, provider: 'google', edit: 'no', maxSize: '2K' },
  // 初代 Nano Banana（gemini-2.5-flash-image）只支持 1K，发 2K/4K 会直接 400。
  // 必须排在通用 gemini 规则之前，否则会被覆盖成 4K。
  { re: /gemini-2\.5-flash-image/i, provider: 'google', edit: 'yes', maxSize: '1K' },
  { re: /gemini[-\w.]*image|nano-?banana/i, provider: 'google', edit: 'yes' },
  { re: /dall-?e-?3/i, provider: 'openai', edit: 'no' },
  // GPT Image 2.6（Flare / Sunburst）：在 2.5 基础上新增 GIF 动图与 SVG 矢量输出，
  // 同时支持 png/jpeg。必须排在通用 gpt-image 规则之前，否则 formats 会退回只有 png。
  {
    re: /gpt-image[-_ ]?2[.\-]6/i,
    provider: 'openai',
    edit: 'yes',
    formats: ['png', 'jpeg', 'gif', 'svg'],
  },
  { re: /gpt-image|dall-?e|gpt-4o[-\w]*image|chatgpt-image/i, provider: 'openai', edit: 'yes' },
  { re: /grok[-\w]*(image|imagine)|grok-imagine/i, provider: 'xai', edit: 'no' },
  { re: /flux/i, provider: 'bfl' },
  { re: /seedream|seededit|jimeng|doubao[-\w]*image/i, provider: 'bytedance' },
  { re: /qwen[-\w]*image|wanx|wan2\.|tongyi[-\w]*wan/i, provider: 'alibaba' },
  { re: /kolors/i, provider: 'kuaishou' },
  { re: /ideogram/i, provider: 'ideogram' },
  { re: /recraft/i, provider: 'recraft' },
  { re: /stable-?diffusion|sdxl|sd-?xl|sd3|stable-image/i, provider: 'stability' },
  { re: /midjourney|^mj-/i, provider: 'midjourney', edit: 'no' },
  { re: /photon|luma[-\w]*image/i, provider: 'luma', edit: 'no' },
  { re: /cogview|glm[-\w]*image/i, provider: 'zhipu' },
  { re: /ernie[-\w]*image|wenxin[-\w]*image|yige/i, provider: 'baidu' },
  { re: /hunyuan[-\w]*image/i, provider: 'tencent' },
];

/** 明确不是生图模型的 id，避免把 embedding / 语音 / 审核模型混进列表 */
const NON_IMAGE = /embed|tts|whisper|transcri|moderation|rerank|audio|speech|vision-ocr|rerank/i;

/** 兜底：命名里带 image 的，一律当图像模型（中转站常见 xxx-image 命名） */
const IMAGE_FALLBACK = /image|图像|画图|draw|paint/i;

export type ModelDescriptor = ProviderSpec & {
  id: string;
  provider: ImageProvider;
  /** 始终有值：该模型可指定的输出格式列表，缺省为 ['png'] */
  formats: ImageFormat[];
};

/** 解析模型 → 供应商 / 协议 / 能力。永远有返回值，未知模型落到 unknown 规格 */
export function describeImageModel(model?: string): ModelDescriptor {
  const id = String(model || '').trim();
  const rule = RULES.find((r) => r.re.test(id));
  const provider = rule?.provider ?? 'unknown';
  const spec = SPECS[provider];
  return {
    ...spec,
    id,
    provider,
    edit: rule?.edit ?? spec.edit,
    maxSize: rule?.maxSize ?? spec.maxSize,
    formats: rule?.formats ?? spec.formats ?? ['png'],
  };
}

/**
 * 把 UI 的 std/2k/4k 换算成 Gemini 的 imageSize，并按模型上限收敛。
 *
 * std 返回 null：请求体里不带 imageSize，行为与改造前完全一致，
 * 避免对不认这个字段的中转站引入新的失败面。
 */
export function effectiveImageSize(
  resolution?: string,
  model?: string,
): ImageSizeTier | null {
  const key = String(resolution || 'std').toLowerCase();
  const requested: ImageSizeTier | null =
    key === '4k' ? '4K' : key === '2k' ? '2K' : null;
  if (!requested) return null;
  const cap = describeImageModel(model).maxSize;
  if (!cap) return requested;
  return SIZE_ORDER.indexOf(requested) > SIZE_ORDER.indexOf(cap) ? cap : requested;
}

/** 协议推断：只有 Google 原生系列走 gemini，其余一律 OpenAI 兼容 */
export function inferImageProtocol(model?: string): ImageProtocol {
  return describeImageModel(model).protocol;
}

/** 模型列表过滤用：这个 id 是不是生图模型 */
export function isImageModelId(id: string): boolean {
  const value = String(id || '').trim();
  if (!value) return false;
  if (NON_IMAGE.test(value)) return false;
  if (RULES.some((r) => r.re.test(value))) return true;
  return IMAGE_FALLBACK.test(value);
}

/** 供应商中文名，展示用 */
export function providerLabel(model?: string): string {
  return describeImageModel(model).label;
}

/**
 * 模型 chip 短标签。优先给出「供应商 + 版本」这种一眼能认的信息，
 * 认不出来的再退回截断 id。
 */
export function modelChipLabel(model: string): string {
  const m = String(model || '').toLowerCase();
  const { provider } = describeImageModel(model);

  if (m.includes('gpt-image')) {
    const sunburst = m.includes('sunburst');
    const flare = m.includes('flare');
    if (m.includes('2.6')) {
      return sunburst ? '2.6 Sunburst' : flare ? '2.6 Flare' : 'GPT Image 2.6';
    }
    if (m.includes('2.5')) {
      return sunburst ? '2.5 Sunburst' : flare ? '2.5 Flare' : 'GPT 2.5';
    }
    if (m.includes('2')) return 'GPT Image 2';
    return 'GPT Image';
  }
  if (m.includes('grok')) {
    const v = m.match(/grok-?([0-9][\w.]*)/);
    if (/imagine/.test(m)) return 'Grok Imagine';
    const flavor = /image/.test(m) ? ' Image' : '';
    return `Grok ${v?.[1] || ''}${flavor}`.replace(/\s+/g, ' ').trim();
  }
  if (m.includes('gemini')) {
    const v = m.match(/gemini-?([0-9][\w.]*)/);
    const flavor = /flash/.test(m) ? ' Flash' : /pro/.test(m) ? ' Pro' : '';
    const image = /image/.test(m) ? ' Image' : '';
    return `Gemini ${v?.[1] || ''}${flavor}${image}`.replace(/\s+/g, ' ').trim();
  }
  if (m.includes('imagen')) {
    const v = m.match(/imagen-?([0-9][\w.]*)/);
    return `Imagen ${v?.[1] || ''}`.replace(/\s+/g, ' ').trim();
  }
  if (m.includes('flux')) {
    const v = m.match(/flux[-\w.]*?([0-9]+(?:\.[0-9]+)?)/);
    const variant = /kontext/.test(m) ? ' Kontext' : /pro/.test(m) ? ' Pro' : /schnell/.test(m) ? ' Schnell' : /dev/.test(m) ? ' Dev' : '';
    return `FLUX${variant}${v ? ` ${v[1]}` : ''}`.replace(/\s+/g, ' ').trim();
  }
  if (m.includes('seedream') || m.includes('seededit')) {
    const v = m.match(/seed(?:ream|edit)[-\w.]*?([0-9]+(?:\.[0-9]+)?)/);
    const kind = m.includes('seededit') ? 'SeedEdit' : 'Seedream';
    return `${kind}${v ? ` ${v[1]}` : ''}`;
  }
  if (m.includes('qwen') && m.includes('image')) {
    return /edit/.test(m) ? 'Qwen Edit' : 'Qwen Image';
  }
  if (m.includes('wanx') || /wan2\./.test(m)) return '通义万相';
  if (m.includes('kolors')) return '可图 Kolors';
  if (m.includes('ideogram')) {
    const v = m.match(/ideogram[-\w.]*?([0-9]+(?:\.[0-9]+)?)/);
    return `Ideogram${v ? ` ${v[1]}` : ''}`;
  }
  if (m.includes('recraft')) {
    const v = m.match(/recraft[-\w.]*?([0-9]+(?:\.[0-9]+)?)/);
    return `Recraft${v ? ` ${v[1]}` : ''}`;
  }
  if (m.includes('cogview')) return 'CogView';
  if (m.includes('hunyuan')) return '混元图像';

  const label = SPECS[provider].label;
  if (provider !== 'unknown') {
    return model.length > 14 ? `${label} · ${model.slice(0, 10)}…` : `${label} · ${model}`;
  }
  return model.length > 16 ? model.slice(0, 15) + '…' : model;
}
