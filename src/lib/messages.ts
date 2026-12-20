/**
 * 面向用户的错误文案统一出口。
 *
 * 这里刻意把两件事分开：
 * 1. 机器判定 —— 是否需要切换端点、是否被用户取消。这类判断必须基于
 *    原始响应（HTTP 状态码 + 服务端原文），不能基于翻译后的中文，
 *    否则「404 换下一个端点」这类逻辑会因为文案变化而失效。
 * 2. 展示文本 —— 一律中文，不把服务端英文原文直接抛给用户。
 *
 * 因此错误对象统一用 ApiError 承载：message 是中文，raw/status 保留原始信息。
 */

export type ApiErrorInit = {
  /** HTTP 状态码，便于给出针对性的中文解释 */
  status?: number;
  /** 服务端原始错误文本，仅用于内部判定与开发期排查 */
  raw?: string;
  /** 该错误是否意味着"当前端点不存在"，可尝试下一个候选端点 */
  endpointMissing?: boolean;
};

export class ApiError extends Error {
  status?: number;
  raw?: string;
  endpointMissing: boolean;

  constructor(message: string, init: ApiErrorInit = {}) {
    super(message);
    this.name = "ApiError";
    this.status = init.status;
    this.raw = init.raw;
    this.endpointMissing = init.endpointMissing ?? false;
  }
}

const HTTP_HINTS: Record<number, string> = {
  400: "请求参数不被接口接受",
  401: "API Key 无效或已过期",
  403: "当前 API Key 没有访问该模型的权限",
  404: "接口地址或模型名不存在",
  408: "请求超时",
  409: "请求冲突，请稍后重试",
  413: "上传内容过大，超出接口限制",
  415: "接口不支持该文件格式",
  422: "请求内容无法被接口解析",
  429: "请求过于频繁，或账户额度已用完",
  500: "接口内部错误",
  501: "接口不支持该功能",
  502: "网关错误，上游服务异常",
  503: "服务暂时不可用",
  504: "接口响应超时",
};

/** 把 HTTP 状态码翻译成中文说明，状态码本身保留以便用户反馈问题 */
export function describeHttpStatus(status: number): string {
  const hint = HTTP_HINTS[status];
  return hint ? `${hint}（HTTP ${status}）` : `接口返回错误（HTTP ${status}）`;
}

/** 服务端常见英文错误 → 中文。顺序有意义，先匹配更具体的。 */
const SERVER_PATTERNS: [RegExp, string][] = [
  [
    /insufficient_quota|exceeded your current quota|insufficient balance|billing|payment required|余额不足|额度/i,
    "账户额度不足，请检查余额或更换 API Key",
  ],
  [
    /invalid api key|incorrect api key|api key not valid|invalid_api_key|unauthorized|authentication/i,
    "API Key 无效或已过期，请到设置里重新填写",
  ],
  [
    /rate limit|too many requests|429/i,
    "请求过于频繁，请稍后再试",
  ],
  [
    /content policy|safety system|moderation|blocked|violat/i,
    "内容被安全策略拦截，请修改提示词后重试",
  ],
  [
    /context length|maximum.*tokens|prompt is too long|too long/i,
    "提示词过长，请精简后重试",
  ],
  [
    /payload too large|request entity too large|image.*too large|file.*too large/i,
    "上传内容过大，请压缩参考图后重试",
  ],
  [
    /model.*(not found|does not exist|not exist)|unknown model|no such model|invalid model/i,
    "模型不存在，或当前 API Key 无权使用该模型",
  ],
  [
    /timeout|timed out|gateway timeout/i,
    "接口响应超时，请稍后重试",
  ],
  [
    /network request failed|network error|failed to fetch|fetch failed|econnrefused|enotfound|econnreset|econnaborted|socket hang up|err_network/i,
    "网络连接失败，请检查网络与接口地址",
  ],
  [
    /gif.*(not supported|unsupported|requires access|access to the gif|not available|permission|not enabled)|(output_format|output format).*gif/i,
    "当前账号或接口未开通 GIF 动图输出，请切换为 PNG，或更换支持 GIF 的接口 / 模型",
  ],
  [
    /svg.*(not supported|unsupported|not allowed|only.*generations|not.*edit)|(output_format|output format).*svg/i,
    "当前接口不支持 SVG 矢量输出（SVG 仅支持文生图），请切换为 PNG 或 GIF",
  ],
  [
    /output_format|output format|frame_count|frame_duration|frame duration/i,
    "接口不接受所选输出格式或动图参数，请切换为 PNG 后重试",
  ],
  [
    /404|not found|invalid url|unknown url|unsupported|not supported|not implemented|not compatible|invalid/i,
    "接口不支持该操作，或接口地址不正确",
  ],
];

/**
 * 调试详情开关。
 *
 * 默认关闭——需求是"所有报错都用中文"，所以发布包和日常调试都不应该
 * 出现英文原文。排查接口问题时把 EXPO_PUBLIC_DEBUG_ERRORS=1 打开即可
 * 在中文提示后追加服务端原文。
 */
declare const process: { env: Record<string, string | undefined> };

function debugErrorsEnabled(): boolean {
  try {
    return process.env.EXPO_PUBLIC_DEBUG_ERRORS === "1";
  } catch {
    return false;
  }
}

const HAS_CHINESE = /[\u4e00-\u9fa5]/;

/** 仅在开启调试开关时把原始信息附在中文提示后面 */
export function withDevDetail(message: string, raw?: string): string {
  if (!debugErrorsEnabled()) return message;
  if (!raw || !raw.trim()) return message;
  const detail = raw.trim();
  if (HAS_CHINESE.test(detail) && detail.length < 80) return message;
  const clipped = detail.length > 200 ? `${detail.slice(0, 200)}…` : detail;
  return `${message}\n\n调试信息：${clipped}`;
}

/**
 * 把任意错误转成可直接展示的中文文案。
 * - 已经含中文（我们自己写的文案）原样返回
 * - 服务端英文错误按规则翻译
 * - 无法识别时用兜底文案，绝不把英文原文抛给用户
 */
export function localizeError(
  input: unknown,
  fallback = "操作失败，请稍后重试",
): string {
  const error = input as { message?: unknown; status?: unknown } | null;
  const rawMessage =
    typeof input === "string"
      ? input
      : typeof error?.message === "string"
        ? error.message
        : "";
  const text = String(rawMessage || "").trim();

  if (!text) return fallback;
  if (HAS_CHINESE.test(text)) return text;

  for (const [pattern, zh] of SERVER_PATTERNS) {
    if (pattern.test(text)) return zh;
  }

  const status = typeof error?.status === "number" ? error.status : undefined;
  if (status) return describeHttpStatus(status);

  return withDevDetail(fallback, text);
}
