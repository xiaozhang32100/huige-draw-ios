import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { formatLabel, GenerateResult, ImageFormat } from "../lib/api";
import { resultFormat } from "../lib/app-utils";
import { C, glass, plain } from "../theme";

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
  return (
    <Modal visible={!!item} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        {/* 预览页是深色底，全局 dark 状态栏会看不见，这里局部改为浅色。 */}
        <StatusBar style="light" />
        {item && (
          <>
            <Pressable
              style={({ pressed }) => [
                styles.modalClose,
                pressed && styles.pressed,
              ]}
              onPress={onClose}
            >
              <Ionicons name="close" size={28} color="#f7f9ff" />
            </Pressable>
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
                  <Text style={styles.modalActionHotText}>再改</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalSafe: { flex: 1, backgroundColor: "#070a10" },
  modalClose: {
    position: "absolute",
    // 已在 SafeAreaView 内，这里只留视觉间距，不再重复加刘海高度。
    top: 12,
    right: 16,
    zIndex: 10,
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
    backgroundColor: "rgba(255,255,255,.96)",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    borderBottomWidth: 0,
  },
  modalTitle: {
    color: C.ink,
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
    color: C.purple,
    fontSize: 11,
    fontWeight: "900",
    backgroundColor: "rgba(61,90,254,.10)",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modalPrompt: { color: C.muted, lineHeight: 20 },
  modalActions: { flexDirection: "row", gap: 9, marginTop: 14 },
  modalAction: {
    ...plain,
    flex: 1,
    height: 48,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  modalActionText: { color: C.ink, fontSize: 13, fontWeight: "900" },
  modalActionHot: {
    flex: 1,
    height: 48,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.purple,
  },
  modalActionHotText: { color: C.onAccent, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
