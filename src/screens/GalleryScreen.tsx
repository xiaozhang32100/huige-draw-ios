import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { GenerateResult } from "../lib/api";
import type { GalleryFilter } from "../types";
import { GalleryTile } from "../components/GalleryTile";
import { C, plain } from "../theme";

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

  return (
    <View>
      <View style={styles.galleryHero}>
        <View>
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
          <Ionicons
            name="images-outline"
            size={34}
            color="rgba(15,23,41,.28)"
          />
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
          <Ionicons
            name="funnel-outline"
            size={30}
            color="rgba(15,23,41,.28)"
          />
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

const styles = StyleSheet.create({
  galleryHero: {
    backgroundColor: "rgba(255,255,255,.80)",
    borderWidth: 1,
    borderColor: "rgba(61,90,254,.12)",
    borderRadius: 22,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  galleryHeroTitle: { color: C.ink, fontSize: 18, fontWeight: "900" },
  galleryHeroSub: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  filterChip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,.74)",
    borderWidth: 1,
    borderColor: C.hairSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  filterChipActive: {
    backgroundColor: "rgba(109,91,255,.12)",
    borderColor: "rgba(109,91,255,.30)",
  },
  filterText: { color: C.muted, fontSize: 12, fontWeight: "800" },
  filterTextActive: { color: C.purple, fontSize: 12, fontWeight: "900" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  galleryEmpty: {
    minHeight: 180,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,.88)",
    borderWidth: 1,
    borderColor: C.hairSoft,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    marginTop: 4,
  },
  galleryEmptyTitle: {
    color: C.ink,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 10,
  },
  galleryEmptySub: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    textAlign: "center",
    lineHeight: 18,
  },
  smallBtn: {
    ...plain,
    borderRadius: 999,
    paddingHorizontal: 12,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  smallBtnText: { color: C.ink, fontSize: 12, fontWeight: "900" },
  masonry: { flexDirection: "row", flexWrap: "wrap", gap: 11 },
});
