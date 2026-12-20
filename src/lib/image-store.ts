/**
 * 生成作品的本地落盘。
 *
 * 关键点：扩展名必须跟随文件真实内容，而不是请求参数。
 * - 接口可能忽略 output_format（请求 GIF/SVG 却返回 PNG）；
 * - 网关可能返回 200 + HTML 错误页；
 * - SVG 是文本 XML、GIF 是二进制，写错扩展名会让相册按错误类型解析或直接失败。
 *
 * 因此先落临时文件 → 读文件头按魔数识别 → 再改成正确扩展名（.png/.jpg/.gif/.svg）。
 */
import * as FileSystem from 'expo-file-system/legacy';
import type { GenerateResult, ImageFormat } from './api';
import {
  detectImageFormatFromBase64,
  formatExtension,
  formatFromMime,
  formatMime,
  looksLikeHtmlBase64,
} from './models';

function makeLocalId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** 读取本地文件前 128 字节的 base64，用于按魔数识别真实图片格式 */
async function readFileHeadBase64(uri: string): Promise<string> {
  try {
    return await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      length: 128,
      position: 0,
    });
  } catch {
    return '';
  }
}

export async function persistImage(result: GenerateResult): Promise<GenerateResult> {
  // 生成作品属于用户资产，必须落在 Documents（随 iCloud 备份）。
  // Caches 目录会被 iOS 在存储紧张时静默清理，历史作品会因此丢失。
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) return result;
  const id = result.id || makeLocalId();
  const tmpUri = `${baseDir}huaren-${id}.download`;
  const cleanup = () =>
    FileSystem.deleteAsync(tmpUri, { idempotent: true }).catch(() => {});
  let headBase64 = '';
  let declaredFormat: ImageFormat | null = result.format || null;

  if (result.url.startsWith('data:image/')) {
    const commaIdx = result.url.indexOf(',');
    const meta = commaIdx >= 0 ? result.url.slice(5, commaIdx) : 'image/png';
    const mime = meta.split(';')[0];
    declaredFormat = formatFromMime(mime) || declaredFormat;
    const payload = commaIdx >= 0 ? result.url.slice(commaIdx + 1) : '';
    if (/;base64/i.test(meta)) {
      headBase64 = payload.slice(0, 180);
      await FileSystem.writeAsStringAsync(tmpUri, payload, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } else {
      let decoded = payload;
      try {
        decoded = decodeURIComponent(payload);
      } catch {}
      await FileSystem.writeAsStringAsync(tmpUri, decoded, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      headBase64 = await readFileHeadBase64(tmpUri);
    }
  } else if (/^https?:/i.test(result.url)) {
    // 直接下载到目标文件，避免 arrayBuffer → base64 在 JS 堆上产生
    // 数倍于图片体积的瞬时内存占用（4MB 图约 10MB 峰值）。
    const downloaded = await FileSystem.downloadAsync(result.url, tmpUri);
    if (downloaded.status !== 200) {
      await cleanup();
      throw new Error(`图片下载失败 HTTP ${downloaded.status}`);
    }
    headBase64 = await readFileHeadBase64(tmpUri);
  } else if (result.url.startsWith('file:')) {
    if (result.url !== tmpUri) {
      try {
        await FileSystem.copyAsync({ from: result.url, to: tmpUri });
      } catch {
        // 不再吞掉复制失败，否则后面的 move 只会报一个与真实原因无关的错。
        throw new Error('读取本地图片文件失败，文件可能已被清理，请重新生成');
      }
    }
    headBase64 = await readFileHeadBase64(tmpUri);
  } else {
    return result;
  }

  const sniffed = detectImageFormatFromBase64(headBase64);
  if (!sniffed && looksLikeHtmlBase64(headBase64)) {
    await cleanup();
    throw new Error('接口返回的是网页而不是图片，请检查接口地址或模型名是否正确');
  }
  // 优先级：文件魔数 > 声明的 MIME/格式 > 默认 PNG
  const actual: ImageFormat = sniffed || declaredFormat || 'png';
  const localUri = `${baseDir}huaren-${id}.${formatExtension(actual)}`;
  await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
  await FileSystem.moveAsync({ from: tmpUri, to: localUri });
  return {
    ...result,
    localUri,
    url: localUri,
    format: actual,
    mimeType: formatMime(actual),
  };
}
