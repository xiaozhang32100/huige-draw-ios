import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { GenerateResult } from "../lib/api";
import type { GalleryFilter } from "../types";
import { GalleryTile } from "../components/GalleryTile";
import { useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

type GalleryScreenProps = {
  results: GenerateResult[];
  hydrated: boolean;
  onOpen: (item: GenerateResult) => void;
  onEdit: (item: GenerateResult) => void;
  onClear: () => void;
};

/** 作品页：资产库、筛选（全部 / 最近 / 快速）与瀑布流网格。 */
export function GalleryScreen({
  results,
  hydrated,
  onOpen,
  onEdit,
  onClear,
}: GalleryScreenProps) {
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>("all");
  const galleryResults = useMemo(() => {
    if (galleryFilter === "recent") return results.slice(0, 12);
    if (galleryFilter === "fast") {
      return results.filter(
        (r) => (r.elapsed || 0) > 0 && (r.elapsed || 999) <= 30,
      );
    }
    return results;
  }, [galleryFilter, results]);
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View>
      <View style={styles.galleryHero}>
        {t.festival && (
          <LinearGradient
            colors={["rgba(246,205,122,.30)", "rgba(246,205,122,0)"]}
            start={{ x: 0.8, y: 0 }}
            end={{ x: 0.1, y: 1 }}
            style={styles.heroAura}
            pointerEvents="none"
          />
        )}
        <View style={styles.heroCopy}>
          <Text style={styles.galleryHeroTitle}>创作资产库</Text>
          <Text style={styles.galleryHeroSub}>
            共 {results.length} 张作品，点击可预览或继续改图
          </Text>
        </View>
        {!!results.length && (
          <Pressable
            style={({ pressed }) => [
              styles.smallBtn,
              pressed && styles.pressed,
            ]}
            onPress={onClear}
          >
            <Text style={styles.smallBtnText}>清空</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.filterRow}>
        {(
          [
            ["all", "全部"],
            ["recent", "最近"],
            ["fast", "快速"],
          ] as [typeof galleryFilter, string][]
        ).map(([key, label]) => {
          const active = galleryFilter === key;
          return (
            <Pressable
              key={key}
              style={({ pressed }) => [
                styles.filterChip,
                active && styles.filterChipActive,
                pressed && styles.pressed,
              ]}
              onPress={() => setGalleryFilter(key)}
            >
              {active && (
                <LinearGradient
                  colors={t.chipGradient}
                  start={{ x: 0.1, y: 0 }}
                  end={{ x: 0.9, y: 1 }}
                  style={styles.filterChipFill}
                  pointerEvents="none"
                />
              )}
              <Text
                style={active ? styles.filterTextActive : styles.filterText}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!results.length && (
        <View style={styles.galleryEmpty}>
          <Ionicons name="images-outline" size={34} color={t.muted} />
          <Text style={styles.galleryEmptyTitle}>
            {hydrated ? "还没有作品" : "正在恢复作品..."}
          </Text>
          <Text style={styles.galleryEmptySub}>
            去创作页生成第一张图，它会自动出现在这里。
          </Text>
        </View>
      )}
      {!!results.length && !galleryResults.length && (
        <View style={styles.galleryEmpty}>
          <Ionicons name="funnel-outline" size={30} color={t.muted} />
          <Text style={styles.galleryEmptyTitle}>当前筛选没有作品</Text>
          <Text style={styles.galleryEmptySub}>
            切回「全部」查看完整作品流。
          </Text>
        </View>
      )}
      <View style={styles.masonry}>
        {galleryResults.map((r, i) => (
          <GalleryTile
            key={r.id || r.url + "-" + i}
            item={r}
            tall={i % 3 === 1}
            onOpen={onOpen}
            onEdit={onEdit}
          />
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    galleryHero: {
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 22,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      marginBottom: 12,
      overflow: "hidden",
      position: "relative",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.11 : 0,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 12 },
      elevation: t.festival ? 5 : 0,
    },
    heroAura: {
      position: "absolute",
      width: 140,
      height: 140,
      borderRadius: 70,
      right: -36,
      top: -46,
    },
    heroCopy: { flex: 1, minWidth: 0 },
    galleryHeroTitle: { color: t.ink, fontSize: 18, fontWeight: "900" },
    galleryHeroSub: {
      color: t.muted,
      fontSize: 12,
      fontWeight: "600",
      marginTop: 4,
    },
    filterRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
    filterChip: {
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    filterChipActive: {
      borderColor: t.chipGradientBorder,
      shadowColor: t.festival ? "#B71C1C" : t.shadow,
      shadowOpacity: t.festival ? 0.24 : 0,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
      elevation: t.festival ? 4 : 0,
    },
    filterChipFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 999,
    },
    filterText: { color: t.muted, fontSize: 12, fontWeight: "800" },
    filterTextActive: {
      color: t.chipGradientText,
      fontSize: 12,
      fontWeight: "900",
    },
    pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
    galleryEmpty: {
      minHeight: 180,
      borderRadius: 20,
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      alignItems: "center",
      justifyContent: "center",
      padding: 18,
      marginTop: 4,
    },
    galleryEmptyTitle: {
      color: t.ink,
      fontSize: 16,
      fontWeight: "900",
      marginTop: 10,
    },
    galleryEmptySub: {
      color: t.muted,
      fontSize: 12,
      fontWeight: "600",
      marginTop: 6,
      textAlign: "center",
      lineHeight: 18,
    },
    smallBtn: {
      backgroundColor: t.smallBtnBg,
      borderWidth: 1,
      borderColor: t.smallBtnBorder,
      borderRadius: 999,
      paddingHorizontal: 13,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.1 : 0,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    smallBtnText: { color: t.smallBtnText, fontSize: 12, fontWeight: "900" },
    masonry: { flexDirection: "row", flexWrap: "wrap", gap: 11 },
  });
