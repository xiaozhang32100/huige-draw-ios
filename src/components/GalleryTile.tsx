import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { GenerateResult } from "../lib/api";
import { useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

type GalleryTileProps = {
  item: GenerateResult;
  tall: boolean;
  onOpen: (item: GenerateResult) => void;
  onEdit: (item: GenerateResult) => void;
};

/**
 * 画廊单元独立成 memo 组件：避免 App 内其它 state 变化时让最多 50 张图跟着重渲染。
 * 自定义比较只比对 item 与 tall，回调是否重新创建不影响复用。
 */
function GalleryTileImpl({ item, tall, onOpen, onEdit }: GalleryTileProps) {
  const uri = item.localUri || item.url;
  // 记录加载失败的 uri：文件被清理 / 地址失效时显示占位而不是空白卡片。
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const failed = failedUri === uri;
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tile,
        tall && styles.tileTall,
        pressed && styles.pressed,
      ]}
      onPress={() => onOpen(item)}
    >
      {failed ? (
        <View style={styles.tileFallback}>
          <Ionicons name="image-outline" size={26} color={t.muted} />
          <Text style={styles.tileFallbackText}>图片加载失败</Text>
        </View>
      ) : (
        <Image
          source={{ uri }}
          style={styles.tileImg}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
          recyclingKey={item.id || uri}
          autoplay
          onError={() => setFailedUri(uri)}
        />
      )}
      <LinearGradient
        colors={t.shadeGradient}
        style={styles.tileShade}
        pointerEvents="none"
      />
      <View style={styles.tileMeta} pointerEvents="none">
        <Text style={styles.tileText}>
          {item.elapsed ? item.elapsed + "s" : "作品"}
        </Text>
        <Text style={styles.tileSub}>
          {item.format === "gif"
            ? "GIF 动图"
            : item.format === "svg"
              ? "SVG 矢量"
              : "AI 生成"}
        </Text>
      </View>
      <Pressable
        style={({ pressed }) => [styles.tileEdit, pressed && styles.pressed]}
        onPress={() => onEdit(item)}
      >
        <Ionicons name="create-outline" size={15} color={t.tileEditIcon} />
      </Pressable>
    </Pressable>
  );
}

export const GalleryTile = React.memo(
  GalleryTileImpl,
  (prev, next) => prev.item === next.item && prev.tall === next.tall,
);

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    tileMeta: { position: "absolute", left: 12, right: 12, bottom: 12 },
    tileSub: {
      color: t.onImageSub,
      fontSize: 10,
      fontWeight: "700",
      marginTop: 3,
    },
    tile: {
      width: "48%",
      minHeight: 158,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.tileBg,
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.13 : 0,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 8 },
      elevation: t.festival ? 4 : 0,
    },
    tileTall: { minHeight: 214 },
    tileImg: { width: "100%", height: "100%", position: "absolute" },
    tileShade: {
      ...StyleSheet.absoluteFillObject,
    },
    tileText: {
      color: t.onImageText,
      fontSize: 11,
      fontWeight: "900",
    },
    tileEdit: {
      position: "absolute",
      right: 10,
      top: 10,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.tileEditBg,
      borderWidth: 1,
      borderColor: t.tileEditBorder,
    },
    tileFallback: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    tileFallbackText: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "800",
    },
    pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  });
