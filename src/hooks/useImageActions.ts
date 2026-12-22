import { Alert, Image, Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import * as MediaLibrary from "expo-media-library";
import {
  formatExtension,
  formatFromFilename,
  formatMime,
  GenerateResult,
  ImageFormat,
  RefImage,
} from "../lib/api";
import { friendlyErrorMessage } from "../lib/errors";
import { persistImage } from "../lib/image-store";

/** 读取本地图片的像素宽高（用于「原图」比例匹配），失败返回 0 */
function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve({ width: 0, height: 0 }),
    );
  });
}

type UseImageActionsParams = {
  /** 把某张作品作为参考图带回创作页时调用 */
  onEditStart: (ref: RefImage) => void;
};

/**
 * 作品级操作：保存到相册 / 文件、复制提示词、带着作品回到创作页继续改图。
 */
export function useImageActions({ onEditStart }: UseImageActionsParams) {
  // SVG 是矢量格式，iOS 相册不支持：改用系统分享面板「存储到文件」保存 .svg，
  // 或把 SVG 源码复制到剪贴板，绝不能用 saveToLibraryAsync 硬塞导致保存失败。
  async function saveSvgFile(uri: string) {
    const copySvgCode = async () => {
      try {
        const xml = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        await Clipboard.setStringAsync(xml);
        Alert.alert(
          "已复制",
          "SVG 源码已复制到剪贴板，可粘贴到任意矢量软件或代码编辑器。",
        );
      } catch (e) {
        Alert.alert("复制失败", friendlyErrorMessage(e));
      }
    };
    const shareSvg = async () => {
      try {
        if (Platform.OS === "ios") {
          // React Native 内置 Share：传入本地文件 URL 会拉起系统分享面板，
          // 用户可选择「存储到文件」把 .svg 存进手机「文件」App。
          await Share.share({ url: uri });
        } else {
          await copySvgCode();
        }
      } catch (e) {
        if (
          !/cancel/i.test(String((e as { message?: unknown })?.message || e))
        ) {
          Alert.alert("打开分享失败", friendlyErrorMessage(e));
        }
      }
    };
    Alert.alert(
      "保存 SVG 矢量图",
      "SVG 是矢量格式，系统相册不支持保存。可选择「存到文件」把 .svg 保存到手机（在「文件」App 中查看），或「复制代码」直接使用。",
      [
        { text: "取消", style: "cancel" },
        { text: "复制代码", onPress: copySvgCode },
        { text: "存到文件", onPress: shareSvg },
      ],
    );
  }

  async function saveToAlbum(item: GenerateResult) {
    try {
      const saved = item.localUri ? item : await persistImage(item);
      const uri = saved.localUri || saved.url;
      if (!uri) throw new Error("图片文件不存在");
      const fmt: ImageFormat = saved.format || formatFromFilename(uri) || "png";
      // 矢量图走「文件」保存，不进相册
      if (fmt === "svg") {
        saveSvgFile(uri);
        return;
      }
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted)
        return Alert.alert("需要相册权限", "请允许保存图片到相册。");
      // 文件扩展名已在 persistImage 里按真实内容校正（.gif/.jpg/.png），
      // 相册会按扩展名与文件内容解析，GIF 动画可完整保留。
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert(
        "已保存",
        fmt === "gif"
          ? "GIF 动图已保存到系统相册，动画会完整保留。"
          : fmt === "jpeg"
            ? "JPG 图片已保存到系统相册。"
            : "图片已保存到系统相册。",
      );
    } catch (e) {
      Alert.alert("保存失败", friendlyErrorMessage(e));
    }
  }

  async function editAgain(item: GenerateResult) {
    try {
      const saved = item.localUri ? item : await persistImage(item);
      const uri = saved.localUri || saved.url;
      if (!uri.startsWith("file:"))
        throw new Error("无法把这张图转换成本地参考图文件");
      const fmt: ImageFormat = saved.format || formatFromFilename(uri) || "png";
      // 官方限制：SVG 不能作为编辑的输入图，提前拦截而不是发一个必失败的请求。
      if (fmt === "svg") {
        return Alert.alert(
          "SVG 不能作为参考图",
          "SVG 是矢量文件，接口不支持把 SVG 作为以图改图的输入。请改用 PNG 或 GIF 生成的作品再继续修改。",
        );
      }
      let refUri = uri;
      let refName = `generated-reference.${formatExtension(fmt)}`;
      let refMime = formatMime(fmt);
      let refWidth = 0;
      let refHeight = 0;
      if (fmt === "gif") {
        // 参考图用静态首帧更稳：部分接口不接受 GIF 作为 edits 的输入图。
        try {
          const converted = await ImageManipulator.manipulateAsync(uri, [], {
            compress: 0.92,
            format: ImageManipulator.SaveFormat.JPEG,
          });
          refUri = converted.uri;
          refName = "generated-reference.jpg";
          refMime = "image/jpeg";
          refWidth = converted.width;
          refHeight = converted.height;
        } catch {}
      }
      if (!refWidth || !refHeight) {
        const size = await getImageSize(uri);
        refWidth = size.width;
        refHeight = size.height;
      }
      onEditStart({
        name: refName,
        uri: refUri,
        mimeType: refMime,
        width: refWidth || undefined,
        height: refHeight || undefined,
      });
    } catch (e) {
      Alert.alert("再次修改失败", friendlyErrorMessage(e));
    }
  }

  async function copyPrompt(text?: string) {
    const value = (text || "").trim();
    if (!value) return Alert.alert("没有可复制的提示词");
    await Clipboard.setStringAsync(value);
    Alert.alert("已复制", "提示词已复制到剪贴板。");
  }

  return { saveToAlbum, editAgain, copyPrompt };
}
