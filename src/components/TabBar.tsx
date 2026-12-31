import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Tab } from "../types";
import { C, useTheme } from "../theme";
import { FU_FONT } from "./FestivalDecor";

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

const FEST_TABS: [Tab, string, keyof typeof Ionicons.glyphMap][] = [
  ["create", "创作", "sparkles"],
  ["gallery", "画廊", "images-outline"],
  ["profile", "设置", "options-outline"],
];

/**
 * 底部标签栏：与内容页同宽同轴（left / width 由外层按屏宽计算传入）。
 * 默认主题保持原玻璃胶囊；新春主题切换为 v6 织锦红底金边：
 * 四角回纹 + 金色菱形分隔 + 选中金色渐变胶囊 + 每个标签两侧金色「福」字。
 */
export function TabBar({ tab, onChange, pageLeft, pageWidth }: TabBarProps) {
  // 悬浮在 Home 指示条上方：全面屏机型按底部安全区抬升，非全面屏保持固定留白。
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const bottom = Math.max(insets.bottom, 12) + 8;

  if (!theme.festival) {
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

  return (
    <View
      style={[festStyles.tabs, { left: pageLeft, width: pageWidth, bottom }]}
    >
      <LinearGradient
        colors={["#E4432F", "#C4221F", "#8C1111"]}
        locations={[0, 0.4, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={festStyles.tabsFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[
          "rgba(246,220,158,0)",
          "rgba(255,236,190,.85)",
          "rgba(246,220,158,0)",
        ]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[festStyles.hairline, festStyles.hairTop]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[
          "rgba(246,220,158,0)",
          "rgba(246,220,158,.45)",
          "rgba(246,220,158,0)",
        ]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[festStyles.hairline, festStyles.hairBottom]}
        pointerEvents="none"
      />
      <View style={[festStyles.corner, festStyles.cornerTL]} />
      <View style={[festStyles.corner, festStyles.cornerTR]} />
      <View style={[festStyles.corner, festStyles.cornerBL]} />
      <View style={[festStyles.corner, festStyles.cornerBR]} />
      <View style={[festStyles.sep, { left: "33.33%" }]} pointerEvents="none">
        <LinearGradient
          colors={[
            "rgba(246,220,158,0)",
            "rgba(252,232,180,.92)",
            "rgba(246,220,158,0)",
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={festStyles.sepLine}
        />
        <View style={festStyles.sepDiamond} />
      </View>
      <View style={[festStyles.sep, { left: "66.66%" }]} pointerEvents="none">
        <LinearGradient
          colors={[
            "rgba(246,220,158,0)",
            "rgba(252,232,180,.92)",
            "rgba(246,220,158,0)",
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={festStyles.sepLine}
        />
        <View style={festStyles.sepDiamond} />
      </View>
      {FEST_TABS.map(([key, label, icon]) => {
        const active = tab === key;
        return (
          <Pressable
            key={key}
            style={({ pressed }) => [
              festStyles.tab,
              pressed && festStyles.pressed,
            ]}
            onPress={() => onChange(key)}
          >
            {active && (
              <LinearGradient
                colors={["#FFF0C6", "#F3CE7A", "#DFA944"]}
                locations={[0, 0.52, 1]}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={festStyles.tabActiveBg}
                pointerEvents="none"
              />
            )}
            <Text style={[festStyles.fu, active && festStyles.fuActive]}>
              福
            </Text>
            <View style={festStyles.tabCore}>
              <Ionicons
                name={icon}
                size={20}
                color={active ? "#A81E1E" : "rgba(255,243,224,.84)"}
              />
              <Text
                style={[festStyles.tabText, active && festStyles.tabTextActive]}
              >
                {label}
              </Text>
            </View>
            <Text style={[festStyles.fu, active && festStyles.fuActive]}>
              福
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

const festStyles = StyleSheet.create({
  tabs: {
    position: "absolute",
    height: 66,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#F2CC74",
    paddingTop: 7,
    paddingBottom: 6,
    paddingHorizontal: 6,
    flexDirection: "row",
    gap: 4,
    shadowColor: "#8C1E10",
    shadowOpacity: 0.38,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  tabsFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 21,
  },
  hairline: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 1,
  },
  hairTop: { top: 4 },
  hairBottom: { bottom: 4 },
  corner: {
    position: "absolute",
    width: 15,
    height: 15,
    borderWidth: 1.5,
    borderColor: "rgba(250,224,160,.85)",
  },
  cornerTL: {
    left: 5,
    top: 5,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 9,
  },
  cornerTR: {
    right: 5,
    top: 5,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 9,
  },
  cornerBL: {
    left: 5,
    bottom: 5,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 9,
  },
  cornerBR: {
    right: 5,
    bottom: 5,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 9,
  },
  sep: {
    position: "absolute",
    top: "50%",
    marginTop: -10,
    width: 7,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  sepLine: { width: 1, height: 16 },
  sepDiamond: {
    position: "absolute",
    width: 5,
    height: 5,
    borderRadius: 1,
    backgroundColor: "#F6DC9E",
    transform: [{ rotate: "45deg" }],
  },
  tab: {
    flex: 1,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 2,
  },
  tabActiveBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 17,
    shadowColor: "#460E06",
    shadowOpacity: 0.34,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  tabCore: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabText: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,243,224,.78)",
  },
  tabTextActive: { color: "#A81E1E", fontWeight: "900" },
  fu: {
    color: "#F8DE9E",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 15,
    fontFamily: Platform.OS === "ios" ? FU_FONT : undefined,
    textShadowColor: "rgba(70,10,6,.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  fuActive: {
    color: "#A81E1E",
    textShadowColor: "transparent",
    opacity: 0.92,
  },
  pressed: { opacity: 0.82 },
});
