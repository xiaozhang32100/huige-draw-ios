import type { ImageModelOption, ImageProtocol } from "./lib/api";

export type Mode = "generate" | "edit";
export type Tab = "create" | "gallery" | "profile";
export type GalleryFilter = "all" | "recent" | "fast";

// 生图接口槽位：设置页提供 3 个并列的生图接口，任意时刻只有一个处于「已启动」，
// 生成 / 改图 / 测试连接 / 拉取模型都只使用当前启动的接口。
export type ImageEndpoint = {
  id: string;
  apiBase: string;
  apiKey: string;
  imageModel: string;
  protocol: ImageProtocol;
  modelOptions: ImageModelOption[];
  fetchedModels: string[];
};

export type SavedEndpoint = {
  id?: string;
  apiBase?: string;
  imageModel?: string;
  protocol?: string;
  modelOptions?: { id?: string; protocol?: string }[];
};

export type SavedConfig = {
  endpoints?: SavedEndpoint[];
  activeEndpointId?: string;
  endpointKeys?: Record<string, string>;
  imageQuality?: string;
  imageFormat?: string;
  gifFrames?: number;
  gifFrameMs?: number;
  /** 新春主题开关（缺省按季节窗口决定：窗口内默认开，节后默认关） */
  festivalTheme?: boolean;
  // 旧版字段：仅用于迁移 0.7.x 及更早的「生图接口 + 文本接口」单槽位存档。
  imageApiBase?: string;
  imageApiKey?: string;
  imageModel?: string;
  imageProtocol?: string;
  imageModels?: { id?: string; protocol?: string }[];
  textApiBase?: string;
  textApiKey?: string;
  apiBase?: string;
  apiKey?: string;
};
