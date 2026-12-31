import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

export type OptionItem<T extends string | number> = {
  key: T;
  label: string;
  /** 视觉置灰但仍可点击（例如当前模型不支持的格式，点击会给出说明） */
  muted?: boolean;
  disabled?: boolean;
};

type OptionRowProps<T extends string | number> = {
  label: string;
  options: readonly OptionItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** chip：常规选项；model：模型选项（略高、字略大） */
  variant?: "chip" | "model";
  /** 空列表时的占位文案 */
  emptyText?: string;
  /** 最后一行：去掉底部间距 */
  last?: boolean;
};

/**
 * 创作工具里的横向选项行：左侧标签 + 右侧可横滑的单选 chip。
 * 模型 / 尺寸 / 清晰度 / 画质 / 格式 / 帧数 / 帧间隔共用同一套结构与按压反馈。
 */
export function OptionRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
  variant = "chip",
  emptyText,
  last,
}: OptionRowProps<T>) {
  const styles = useThemedStyles(makeStyles);
  const isModel = variant === "model";
  return (
    <View style={[styles.toolRail, last && styles.toolRailLast]}>
      <Text style={styles.railLabel}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.optionRow}
      >
        {options.map((opt) => {
          const active = opt.key === value;
          return (
            <Pressable
              key={String(opt.key)}
              disabled={opt.disabled}
              style={({ pressed }) => [
                isModel ? styles.modelChip : styles.miniChip,
                active &&
                  (isModel ? styles.modelChipActive : styles.miniChipActive),
                opt.muted && styles.chipOff,
                opt.disabled && styles.chipDisabled,
                pressed && !opt.disabled && styles.pressed,
              ]}
              onPress={() => onChange(opt.key)}
            >
              <Text
                style={[
                  isModel
                    ? active
                      ? styles.modelChipTextActive
                      : styles.modelChipText
                    : active
                      ? styles.miniChipTextActive
                      : styles.miniChipText,
                  opt.muted && styles.chipTextOff,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
        {!options.length && !!emptyText && (
          <Text style={styles.emptyText}>{emptyText}</Text>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    toolRail: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 8,
      paddingTop: t.festival ? 7 : 0,
      borderTopWidth: t.festival ? 1 : 0,
      borderTopColor: t.divider,
      borderStyle: t.festival ? "dashed" : "solid",
    },
    toolRailLast: { marginBottom: 0 },
    railLabel: {
      width: 44,
      color: t.muted,
      fontSize: 11,
      fontWeight: "900",
    },
    optionRow: { gap: 7, paddingRight: 8, alignItems: "center" },
    miniChip: {
      height: 28,
      borderRadius: 999,
      paddingHorizontal: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
    },
    miniChipActive: {
      backgroundColor: t.chipActiveBg,
      borderColor: t.chipActiveBorder,
    },
    miniChipText: { color: t.muted, fontSize: 11, fontWeight: "900" },
    miniChipTextActive: { color: t.accent, fontSize: 11, fontWeight: "900" },
    modelChip: {
      height: 30,
      borderRadius: 999,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
    },
    modelChipActive: {
      backgroundColor: t.chipActiveBg,
      borderColor: t.chipActiveBorder,
    },
    modelChipText: { color: t.muted, fontSize: 12, fontWeight: "900" },
    modelChipTextActive: { color: t.accent, fontSize: 12, fontWeight: "900" },
    emptyText: { color: t.muted, fontSize: 11, fontWeight: "700" },
    chipOff: { opacity: 0.42 },
    chipTextOff: { color: t.muted },
    chipDisabled: { opacity: 0.48 },
    pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  });
