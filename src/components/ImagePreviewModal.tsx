import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import {
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatLabel, GenerateResult, ImageFormat } from "../lib/api";
import { resultFormat } from "../lib/app-utils";
import { glass, useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

type ImagePreviewModalProps = {
  item: GenerateResult | null;
  onClose: () => void;
  onSave: (item: GenerateResult) => void;
  onCopy: (text?: string) => void;
  onEdit: (item: GenerateResult) => void;
};

/** 作品预览弹窗：深色全屏看图 + 保存 / 复制 / 再改。 */
export function ImagePreviewModal({
  item,
  onClose,
  onSave,
  onCopy,
  onEdit,
}: ImagePreviewModalProps) {
  const selectedFormat: ImageFormat = item ? resultFormat(item) : "png";
  const uri = item?.localUri || item?.url || "";
  // 记录加载失败的 uri：文件被清理或远程地址失效时给出明确提示，而不是一片黑。
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const failed = !!uri && failedUri === uri;
  // Modal 是独立原生视图，内部的 SafeAreaView 经常拿不到 inset（为 0），
  // 会让关闭按钮落进状态栏 / 灵动岛区域点不到。这里用外层 provider 的 inset，
  // 并用启动时的窗口尺寸兜底，按钮放到最上层渲染。
  const insets = useSafeAreaInsets();
  const windowInsets = initialWindowMetrics?.insets;
  const topInset = Math.max(insets.top, windowInsets?.top ?? 0);
  const bottomInset = Math.max(insets.bottom, windowInsets?.bottom ?? 0);
  const rightInset = Math.max(insets.right, windowInsets?.right ?? 0);
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Modal visible={!!item} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        {/* 预览页是深色底，全局 dark 状态栏会看不见，这里局部改为浅色。 */}
        <StatusBar style="light" />
        {item && (
          <>
            <View
              style={[
                styles.modalSafe,
                { paddingTop: topInset, paddingBottom: bottomInset },
              ]}
            >
              {failed ? (
                <View style={styles.modalFallback}>
                  <Ionicons
                    name="image-outline"
                    size={40}
                    color="rgba(255,255,255,.42)"
                  />
                  <Text style={styles.modalFallbackTitle}>图片加载失败</Text>
                  <Text style={styles.modalFallbackSub}>
                    文件可能已被清理或地址已失效
                  </Text>
                </View>
              ) : (
                <Image
                  source={{ uri }}
                  style={styles.modalImg}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  transition={160}
                  autoplay
                  onError={() => setFailedUri(uri)}
                />
              )}
              <View style={styles.modalPanel}>
                <View style={styles.modalTitleRow}>
                  <Text style={styles.modalTitle}>作品详情</Text>
                  <Text style={styles.modalFormat}>
                    {formatLabel(selectedFormat)}
                    {selectedFormat === "gif"
                      ? " 动图"
                      : selectedFormat === "svg"
                        ? " 矢量"
                        : ""}
                  </Text>
                </View>
                <Text style={styles.modalPrompt} numberOfLines={4}>
                  {item.prompt || item.revised_prompt || ""}
                </Text>
                <View style={styles.modalActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.modalAction,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => onSave(item)}
                  >
                    <Text style={styles.modalActionText}>
                      {selectedFormat === "svg" ? "存文件" : "保存"}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.modalAction,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => onCopy(item.prompt || item.revised_prompt)}
                  >
                    <Text style={styles.modalActionText}>复制</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.modalActionHot,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => onEdit(item)}
                  >
                    <LinearGradient
                      colors={t.accentGradient}
                      start={{ x: 0.05, y: 0 }}
                      end={{ x: 0.95, y: 1 }}
                      style={styles.modalActionHotFill}
                      pointerEvents="none"
                    />
                    <Text style={styles.modalActionHotText}>再改</Text>
                  </Pressable>
                </View>
              </View>
            </View>
            {/* 放在最后渲染并提高层级，避免被图片原生视图盖住导致点不到。 */}
            <Pressable
              style={({ pressed }) => [
                styles.modalClose,
                { top: topInset + 8, right: rightInset + 16 },
                pressed && styles.pressed,
              ]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="关闭预览"
              onPress={onClose}
            >
              <Ionicons name="close" size={28} color="#f7f9ff" />
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    modalRoot: { flex: 1, backgroundColor: "#070a10" },
    modalSafe: { flex: 1, backgroundColor: "#070a10" },
    modalClose: {
      position: "absolute",
      zIndex: 20,
      elevation: 12,
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: "rgba(0,0,0,.42)",
      alignItems: "center",
      justifyContent: "center",
    },
    modalImg: { flex: 1, width: "100%" },
    modalFallback: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    modalFallbackTitle: {
      color: "rgba(255,255,255,.86)",
      fontSize: 15,
      fontWeight: "900",
    },
    modalFallbackSub: {
      color: "rgba(255,255,255,.52)",
      fontSize: 12,
      fontWeight: "700",
    },
    modalPanel: {
      ...glass,
      // 底部面板压在深色背景上，提高不透明度保证文字对比度。
      backgroundColor: t.modalPanelBg,
      borderColor: t.cardBorder,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 18,
      borderBottomWidth: 0,
    },
    modalTitle: {
      color: t.ink,
      fontSize: 17,
      fontWeight: "900",
    },
    modalTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    modalFormat: {
      color: t.accent,
      fontSize: 11,
      fontWeight: "900",
      backgroundColor: t.accentSoft,
      borderRadius: 999,
      overflow: "hidden",
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    modalPrompt: { color: t.muted, lineHeight: 20 },
    modalActions: { flexDirection: "row", gap: 9, marginTop: 14 },
    modalAction: {
      flex: 1,
      height: 48,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
    },
    modalActionText: { color: t.ink, fontSize: 13, fontWeight: "900" },
    modalActionHot: {
      flex: 1,
      height: 48,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentStrong,
      borderWidth: 1,
      borderColor: t.accentGradientBorder,
      overflow: "hidden",
    },
    modalActionHotFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 19,
    },
    modalActionHotText: { color: t.onAccent, fontSize: 13, fontWeight: "900" },
    pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  });
