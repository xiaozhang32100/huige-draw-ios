import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { Tab } from "../types";
import { C } from "../theme";

type TabBarProps = {
  tab: Tab;
  onChange: (tab: Tab) => void;
  pageLeft: number;
  pageWidth: number;
};

const TABS: [Tab, string, keyof typeof Ionicons.glyphMap][] = [
  ["create", "创作", "sparkles-outline"],
  ["gallery", "画廊", "images-outline"],
  ["profile", "设置", "options-outline"],
];

/** 底部标签栏：与内容页同宽同轴（left / width 由外层按屏宽计算传入）。 */
export function TabBar({ tab, onChange, pageLeft, pageWidth }: TabBarProps) {
  // 悬浮在 Home 指示条上方：全面屏机型按底部安全区抬升，非全面屏保持固定留白。
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 12) + 8;
  return (
    <View style={[styles.tabs, { left: pageLeft, width: pageWidth, bottom }]}>
      {TABS.map(([key, label, icon]) => {
        const active = tab === key;
        return (
          <Pressable
            key={key}
            style={({ pressed }) => [
              styles.tab,
              active && styles.tabActive,
              pressed && styles.pressed,
            ]}
            onPress={() => onChange(key)}
          >
            <Ionicons
              name={icon}
              size={20}
              color={active ? C.purple : "rgba(15,23,41,.42)"}
            />
            <Text style={active ? styles.tabTextActive : styles.tabText}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    backgroundColor: "rgba(255,255,255,.90)",
    borderWidth: 1,
    borderColor: "rgba(61,90,254,.12)",
    shadowColor: "#1F3355",
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
    position: "absolute",
    height: 58,
    borderRadius: 20,
    padding: 5,
    flexDirection: "row",
    gap: 4,
  },
  tab: {
    flex: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabActive: { backgroundColor: "rgba(109,91,255,.14)" },
  tabText: { color: "rgba(15,23,41,.50)", fontSize: 10, fontWeight: "700" },
  tabTextActive: { color: C.purple, fontSize: 10, fontWeight: "900" },
  pressed: { opacity: 0.7 },
});
