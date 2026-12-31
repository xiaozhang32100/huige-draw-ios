import { createContext, useContext, useMemo } from "react";
import { StyleSheet } from "react-native";

/** 全局配色与共享的玻璃拟态基础样式（供各界面 / 组件的 StyleSheet 复用）。 */
export const C = {
  ink: "#0F1729",
  muted: "rgba(15,23,41,.56)",
  hair: "rgba(15,23,41,.12)",
  hairSoft: "rgba(15,23,41,.08)",
  glass: "rgba(255,255,255,.72)",
  // 强调色块上的文字/图标。原来复用 C.bg（深底），浅色主题下必须显式区分。
  onAccent: "#FFFFFF",
  amber: "#3D5AFE",
  purple: "#5B4BE8",
  cyan: "#0EA5B7",
  violet: "#8B5CF6",
  green: "#1FA971",
  bg: "#F2F5FA",
};
export const glass = {
  backgroundColor: "rgba(255,255,255,.86)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,.95)",
  shadowColor: "#1F3355",
  shadowOpacity: 0.1,
  shadowRadius: 28,
  shadowOffset: { width: 0, height: 14 },
  elevation: 5,
};
export const plain = {
  backgroundColor: "rgba(255,255,255,.78)",
  borderWidth: 1,
  borderColor: "rgba(15,23,41,.06)",
};

/**
 * 主题色板：默认（蓝紫玻璃拟态）与新春（红金）两套。
 * 组件只引用语义 token，不直接写死色值，切换主题时样式工厂按 token 重新生成。
 */
export type ThemePalette = {
  id: "default" | "festival";
  festival: boolean;
  // 文本
  ink: string;
  muted: string;
  faint: string;
  hair: string;
  hairSoft: string;
  // 强调
  accent: string;
  accentStrong: string;
  accentSolid: string;
  accentSoft: string;
  accentBorder: string;
  accentBorderSoft: string;
  onAccent: string;
  green: string;
  danger: string;
  dangerText: string;
  dangerSoft: string;
  dangerBorder: string;
  warn: string;
  // 背景与容器
  bg: string;
  bgGradient: readonly [string, string, ...string[]];
  cardBg: string;
  cardBorder: string;
  shadow: string;
  panelBg: string;
  panelBorder: string;
  boxBg: string;
  boxBorder: string;
  chipBg: string;
  chipBorder: string;
  chipActiveBg: string;
  chipActiveBorder: string;
  inputBg: string;
  inputBorder: string;
  placeholder: string;
  divider: string;
  dividerStrong: string;
  statBg: string;
  statBorder: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  rowActiveBg: string;
  // 渐变按钮 / 胶囊
  accentGradient: readonly [string, string, ...string[]];
  accentGradientBorder: string;
  chipGradient: readonly [string, string, ...string[]];
  chipGradientBorder: string;
  chipGradientText: string;
  tabActiveGradient: readonly [string, string, ...string[]];
  tabActiveText: string;
  progressGradient: readonly [string, string, ...string[]];
  ringBg: string;
  ringBorder: string;
  ringPct: string;
  // 画廊 / 预览
  smallBtnBg: string;
  smallBtnBorder: string;
  smallBtnText: string;
  modalPanelBg: string;
  shadeGradient: readonly [string, string];
  tileBg: string;
  tileEditBg: string;
  tileEditBorder: string;
  tileEditIcon: string;
  onImageText: string;
  onImageSub: string;
};

const defaultPalette: ThemePalette = {
  id: "default",
  festival: false,
  ink: "#0F1729",
  muted: "rgba(15,23,41,.56)",
  faint: "rgba(15,23,41,.46)",
  hair: "rgba(15,23,41,.12)",
  hairSoft: "rgba(15,23,41,.08)",
  accent: "#5B4BE8",
  accentStrong: "#5B4BE8",
  accentSolid: "#3D5AFE",
  accentSoft: "rgba(61,90,254,.12)",
  accentBorder: "rgba(61,90,254,.34)",
  accentBorderSoft: "rgba(61,90,254,.12)",
  onAccent: "#FFFFFF",
  green: "#1FA971",
  danger: "#D14D62",
  dangerText: "#C2415A",
  dangerSoft: "rgba(209,77,98,.08)",
  dangerBorder: "rgba(209,77,98,.12)",
  warn: "#B45309",
  bg: "#F2F5FA",
  bgGradient: ["#F2F5FA", "#F2F5FA"],
  cardBg: "rgba(255,255,255,.82)",
  cardBorder: "rgba(61,90,254,.12)",
  shadow: "#1F3355",
  panelBg: "rgba(255,255,255,.78)",
  panelBorder: "rgba(15,23,41,.07)",
  boxBg: "rgba(255,255,255,.74)",
  boxBorder: "rgba(61,90,254,.12)",
  chipBg: "rgba(255,255,255,.72)",
  chipBorder: "rgba(15,23,41,.06)",
  chipActiveBg: "rgba(61,90,254,.12)",
  chipActiveBorder: "rgba(61,90,254,.34)",
  inputBg: "rgba(248,250,253,.92)",
  inputBorder: "rgba(15,23,41,.06)",
  placeholder: "rgba(15,23,41,.38)",
  divider: "rgba(15,23,41,.07)",
  dividerStrong: "rgba(15,23,41,.08)",
  statBg: "rgba(255,255,255,.78)",
  statBorder: "rgba(15,23,41,.08)",
  pillBg: "rgba(109,91,255,.10)",
  pillBorder: "rgba(61,90,254,.22)",
  pillText: "rgba(15,23,41,.84)",
  rowActiveBg: "rgba(91,75,232,.05)",
  accentGradient: ["#3D5AFE", "#3D5AFE"],
  accentGradientBorder: "transparent",
  chipGradient: ["rgba(109,91,255,.12)", "rgba(109,91,255,.12)"],
  chipGradientBorder: "rgba(109,91,255,.30)",
  chipGradientText: "#5B4BE8",
  tabActiveGradient: ["rgba(109,91,255,.14)", "rgba(109,91,255,.14)"],
  tabActiveText: "#5B4BE8",
  progressGradient: ["#0EA5B7", "#0EA5B7"],
  ringBg: "rgba(109,91,255,.10)",
  ringBorder: "rgba(61,90,254,.50)",
  ringPct: "#0F1729",
  smallBtnBg: "rgba(255,255,255,.78)",
  smallBtnBorder: "rgba(15,23,41,.06)",
  smallBtnText: "#0F1729",
  modalPanelBg: "rgba(255,255,255,.96)",
  shadeGradient: ["rgba(0,0,0,0)", "rgba(0,0,0,.58)"],
  tileBg: "rgba(255,255,255,.72)",
  tileEditBg: "rgba(15,23,41,.55)",
  tileEditBorder: "transparent",
  tileEditIcon: "#fff",
  onImageText: "#fff",
  onImageSub: "rgba(255,255,255,.80)",
};

const festivalPalette: ThemePalette = {
  id: "festival",
  festival: true,
  ink: "#3A1F16",
  muted: "rgba(58,31,22,.58)",
  faint: "rgba(58,31,22,.46)",
  hair: "rgba(230,180,80,.42)",
  hairSoft: "rgba(230,180,80,.32)",
  accent: "#C62828",
  accentStrong: "#C62828",
  accentSolid: "#C62828",
  accentSoft: "rgba(198,40,40,.10)",
  accentBorder: "rgba(198,40,40,.55)",
  accentBorderSoft: "rgba(230,180,80,.40)",
  onAccent: "#FFF6E4",
  green: "#1FA971",
  danger: "#C62828",
  dangerText: "#C62828",
  dangerSoft: "rgba(255,251,243,.90)",
  dangerBorder: "rgba(198,40,40,.32)",
  warn: "#B45309",
  bg: "#FFF7EC",
  bgGradient: ["#FFF3E2", "#FFF8EE", "#FFEFE4"],
  cardBg: "rgba(255,252,246,.86)",
  cardBorder: "rgba(230,180,80,.48)",
  shadow: "#B06028",
  panelBg: "rgba(255,252,246,.80)",
  panelBorder: "rgba(230,180,80,.38)",
  boxBg: "rgba(255,253,249,.86)",
  boxBorder: "rgba(230,180,80,.36)",
  chipBg: "rgba(255,253,249,.82)",
  chipBorder: "rgba(230,180,80,.34)",
  chipActiveBg: "rgba(198,40,40,.10)",
  chipActiveBorder: "rgba(198,40,40,.55)",
  inputBg: "#FFFBF4",
  inputBorder: "rgba(230,180,80,.30)",
  placeholder: "rgba(58,31,22,.42)",
  divider: "rgba(230,180,80,.30)",
  dividerStrong: "rgba(230,180,80,.28)",
  statBg: "rgba(255,253,249,.86)",
  statBorder: "rgba(230,180,80,.32)",
  pillBg: "rgba(255,250,240,.88)",
  pillBorder: "rgba(230,180,80,.55)",
  pillText: "#C62828",
  rowActiveBg: "rgba(198,40,40,.05)",
  accentGradient: ["#E23B2E", "#C62828", "#9B1C1C"],
  accentGradientBorder: "rgba(246,220,158,.72)",
  chipGradient: ["#D8382C", "#B71C1C"],
  chipGradientBorder: "rgba(246,220,158,.72)",
  chipGradientText: "#FFF6E4",
  tabActiveGradient: ["#FFF0C6", "#F3CE7A", "#DFA944"],
  tabActiveText: "#A81E1E",
  progressGradient: ["#E23B2E", "#C62828", "#E6B450"],
  ringBg: "#FFF8EA",
  ringBorder: "#E6B450",
  ringPct: "#B71C1C",
  smallBtnBg: "rgba(255,251,243,.92)",
  smallBtnBorder: "rgba(198,40,40,.36)",
  smallBtnText: "#C62828",
  modalPanelBg: "rgba(255,252,246,.97)",
  shadeGradient: ["rgba(0,0,0,0)", "rgba(66,12,8,.66)"],
  tileBg: "#FFF9F0",
  tileEditBg: "rgba(120,20,16,.62)",
  tileEditBorder: "rgba(246,220,158,.60)",
  tileEditIcon: "#FBE6B4",
  onImageText: "#FFF6E4",
  onImageSub: "rgba(255,243,224,.82)",
};

export const themes: Record<ThemePalette["id"], ThemePalette> = {
  default: defaultPalette,
  festival: festivalPalette,
};

export function getTheme(festival: boolean): ThemePalette {
  return festival ? festivalPalette : defaultPalette;
}

export const ThemeContext = createContext<ThemePalette>(defaultPalette);

/** 读取当前主题色板；主题切换时依赖它的组件会自动重渲染。 */
export function useTheme(): ThemePalette {
  return useContext(ThemeContext);
}

/**
 * 主题化样式工厂：factory 必须是模块级稳定引用，
 * 同一主题只生成一次 StyleSheet。
 */
export function useThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (t: ThemePalette) => T,
): T {
  const t = useTheme();
  return useMemo(() => StyleSheet.create(factory(t)), [factory, t]);
}
