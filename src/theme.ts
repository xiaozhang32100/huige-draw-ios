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
