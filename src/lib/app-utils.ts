import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { MAX_HISTORY } from "../config";
import {
  DEFAULT_API_BASE,
  formatExtension,
  formatFromFilename,
  formatMime,
  ImageFormat,
  RefImage,
  GenerateResult,
} from "./api";

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function nonEmpty(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

/** 作品实际格式：优先用落盘时识别出的 format，旧记录按文件扩展名回退 */
export function resultFormat(item: {
  format?: ImageFormat;
  localUri?: string;
  url?: string;
}): ImageFormat {
  return item.format || formatFromFilename(item.localUri || item.url) || "png";
}

export function sameBaseUrl(a: string, b: string) {
  return (
    a
      .trim()
      .replace(/\/v1\/?$/, "")
      .replace(/\/$/, "") ===
    b
      .trim()
      .replace(/\/v1\/?$/, "")
      .replace(/\/$/, "")
  );
}

export function shouldReplaceOldDefaultBase(
  savedBase: string,
  savedKey: string,
) {
  return !savedBase || (!savedKey && sameBaseUrl(savedBase, DEFAULT_API_BASE));
}

export async function makeUploadableRef(
  asset: { uri: string; fileName?: string | null; mimeType?: string | null },
  index = 0,
): Promise<RefImage> {
  const baseName =
    asset.fileName?.replace(/\.[^.]+$/, "") || `ref-${Date.now()}-${index}`;
  // 先转 JPEG 拿到尺寸；长边超过 2048 再缩一次，避免多张大图上传体积过大导致改图失败。
  const first = await ImageManipulator.manipulateAsync(asset.uri, [], {
    compress: 0.92,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  let converted = first;
  const longest = Math.max(first.width || 0, first.height || 0);
  if (longest > 2048) {
    const scale = 2048 / longest;
    converted = await ImageManipulator.manipulateAsync(
      first.uri,
      [
        {
          resize: {
            width: Math.round(first.width * scale),
            height: Math.round(first.height * scale),
          },
        },
      ],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
    );
  }
  return {
    name: `${baseName}.jpg`,
    uri: converted.uri,
    mimeType: "image/jpeg",
    width: converted.width,
    height: converted.height,
  };
}

/**
 * 历史版本把作品存在 Caches 目录，iOS 会在存储紧张时静默清理。
 * 启动时把仍可读的 cache 文件搬到 Documents 并重写路径，
 * 避免老用户升级后历史作品被当成"文件不存在"直接剔除。
 */
export async function migrateCachedResults(
  items: GenerateResult[],
): Promise<GenerateResult[]> {
  const cacheDir = FileSystem.cacheDirectory;
  const docDir = FileSystem.documentDirectory;
  if (!cacheDir || !docDir) return items;
  return Promise.all(
    (items || []).map(async (item) => {
      if (!item?.localUri || !item.localUri.startsWith(cacheDir)) return item;
      try {
        // 扩展名跟随作品真实格式，GIF / SVG 不能沿用 .png
        const fmt: ImageFormat =
          item.format || formatFromFilename(item.localUri) || "png";
        const target = `${docDir}huaren-${item.id || makeId()}.${formatExtension(fmt)}`;
        await FileSystem.copyAsync({ from: item.localUri, to: target });
        await FileSystem.deleteAsync(item.localUri, { idempotent: true }).catch(
          () => {},
        );
        return {
          ...item,
          localUri: target,
          url: target,
          format: fmt,
          mimeType: formatMime(fmt),
        };
      } catch {
        return item;
      }
    }),
  );
}

/**
 * 删除作品对应的本地文件。只删 App 自己保存在 Documents 下的 huaren-* 文件，
 * 其它路径一律不动，避免误删用户数据。
 */
export async function deleteResultFiles(items: GenerateResult[]) {
  const docDir = FileSystem.documentDirectory;
  if (!docDir) return;
  await Promise.all(
    (items || []).map(async (item) => {
      const uri = item?.localUri;
      if (!uri || !uri.startsWith(docDir)) return;
      if (!uri.slice(docDir.length).startsWith("huaren-")) return;
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }),
  );
}

export async function filterExistingResults(items: GenerateResult[]) {
  const next: GenerateResult[] = [];
  for (const item of items || []) {
    if (!item) continue;
    if (item.localUri) {
      try {
        const info = await FileSystem.getInfoAsync(item.localUri);
        if (info.exists) {
          next.push({ ...item, url: item.localUri });
          continue;
        }
      } catch {}
    }
    if (
      typeof item.url === "string" &&
      (item.url.startsWith("data:image/") || /^https?:/i.test(item.url))
    ) {
      next.push(item);
    }
  }
  return next.slice(0, MAX_HISTORY);
}
