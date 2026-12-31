import {
  DEFAULT_API_BASE,
  DEFAULT_IMAGE_MODEL,
  IMAGE_MODEL_PRESETS,
  inferImageProtocol,
} from "./lib/api";
import type { ImageModelOption } from "./lib/api";
import type { ImageEndpoint } from "./types";

declare const process: { env: Record<string, string | undefined> };

export const CONFIG_KEY = "huige-draw-direct-config-v4";
export const LEGACY_CONFIG_KEY = "huige-draw-direct-config-v3";
export const HISTORY_KEY = "huige-draw-history-v3";
export const MAX_HISTORY = 50;

// 新春主题季节窗口：2027 年春节 2 月 6 日，元宵 2 月 20 日结束。
// 窗口内默认开启；过完元宵自动关闭（用户仍可在设置里手动打开）。
export const FESTIVAL_SEASON_END = new Date(2027, 1, 20, 23, 59, 59);
export function isFestivalSeason(now: Date = new Date()): boolean {
  return now.getTime() <= FESTIVAL_SEASON_END.getTime();
}

// 3 个生图接口槽位：每个槽位的 Key 独立存 Keychain。
// 第 1 个沿用旧键名，保证升级后原 Key 仍能读回。
export const ENDPOINT_IDS = ["ep-1", "ep-2", "ep-3"] as const;
export const SECURE_ENDPOINT_KEYS = [
  "huige-draw-image-key",
  "huige-draw-image-key-2",
  "huige-draw-image-key-3",
] as const;
// 旧版文本接口 Key：仅用于迁移到第 2 个生图接口。
export const SECURE_TEXT_KEY = "huige-draw-text-key";

// 默认可选模型：内置 GPT 预设三件套，拉取模型后由用户勾选覆盖。
export const DEFAULT_IMAGE_MODEL_OPTIONS: ImageModelOption[] =
  IMAGE_MODEL_PRESETS.map((p) => ({ id: p.id, protocol: "openai" as const }));

// 默认服务端地址的唯一事实来源在 src/lib/api.ts（DEFAULT_API_BASE）。
// 这里只负责环境变量覆盖，避免多处默认值互相漂移导致请求打到不同服务端。
const DEFAULT_DIRECT_API_BASE =
  process.env.EXPO_PUBLIC_HUIGE_API_BASE || DEFAULT_API_BASE;
export const DEFAULT_IMAGE_API_BASE =
  process.env.EXPO_PUBLIC_HUIGE_IMAGE_API_BASE || DEFAULT_DIRECT_API_BASE;
export const DEFAULT_IMAGE_API_KEY = "";
// 仅用于把旧版「文本接口」存档迁移到第 2 个生图接口。
export const DEFAULT_TEXT_API_BASE =
  process.env.EXPO_PUBLIC_HUIGE_TEXT_API_BASE || DEFAULT_DIRECT_API_BASE;
export const DEFAULT_IMAGE_MODEL_VALUE =
  process.env.EXPO_PUBLIC_HUIGE_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;

export function createDefaultEndpoint(id: string): ImageEndpoint {
  return {
    id,
    apiBase: DEFAULT_IMAGE_API_BASE,
    apiKey: DEFAULT_IMAGE_API_KEY,
    imageModel: DEFAULT_IMAGE_MODEL_VALUE,
    protocol: inferImageProtocol(DEFAULT_IMAGE_MODEL_VALUE),
    modelOptions: DEFAULT_IMAGE_MODEL_OPTIONS,
    fetchedModels: [],
  };
}

export function endpointLabel(id: string): string {
  const index = (ENDPOINT_IDS as readonly string[]).indexOf(id);
  return `生图接口 ${index >= 0 ? index + 1 : 1}`;
}

export function normalizeModelOptions(
  raw: { id?: string; protocol?: string }[] | undefined,
): ImageModelOption[] {
  if (!Array.isArray(raw)) return DEFAULT_IMAGE_MODEL_OPTIONS;
  const opts: ImageModelOption[] = raw
    .filter((m) => typeof m?.id === "string" && m.id.trim())
    .map((m) => ({
      id: (m.id as string).trim(),
      protocol:
        m.protocol === "gemini" || m.protocol === "openai"
          ? m.protocol
          : inferImageProtocol(m.id as string),
    }));
  return opts.length ? opts : DEFAULT_IMAGE_MODEL_OPTIONS;
}
