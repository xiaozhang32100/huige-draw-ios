import { Platform, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/** 福字 / 春联类文字用宋体，接近预览稿的书法感；缺失时回退系统字体。 */
export const FU_FONT = Platform.select({
  ios: "Songti SC",
  android: "serif",
  default: "serif",
});

type LanternProps = {
  /** 灯笼主体宽度（px），高度按 1.12 倍自动推算 */
  size?: number;
  /** 灯笼上的字，默认「福」 */
  text?: string;
};

/** 纯 View + 渐变绘制的小灯笼：吊绳、金帽、红灯笼身、流苏。 */
export function Lantern({ size = 34, text = "福" }: LanternProps) {
  const height = Math.round(size * 1.12);
  const capWidth = Math.round(size * 0.6);
  const capHeight = Math.max(4, Math.round(size * 0.14));
  return (
    <View style={styles.lantern} pointerEvents="none">
      <View style={styles.lanternString} />
      <View
        style={[styles.lanternCap, { width: capWidth, height: capHeight }]}
      />
      <View
        style={[
          styles.lanternBody,
          { width: size, height, borderRadius: size / 2 },
        ]}
      >
        <LinearGradient
          colors={["#F4604F", "#D32F2A", "#9B1C1C"]}
          start={{ x: 0.3, y: 0.15 }}
          end={{ x: 0.85, y: 0.95 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.lanternRibL} />
        <View style={styles.lanternRibR} />
        <Text
          style={[
            styles.lanternFu,
            { fontSize: Math.max(9, Math.round(size * 0.36)) },
          ]}
        >
          {text}
        </Text>
      </View>
      <View
        style={[styles.lanternCap, { width: capWidth, height: capHeight }]}
      />
      <View style={styles.lanternTassel} />
      <View style={styles.lanternBead} />
    </View>
  );
}

/** 新春顶栏条幅：两侧金线 + 菱形 + 「新春快乐 · 丁未羊年」 */
export function FestivalStrip() {
  return (
    <View style={styles.strip} pointerEvents="none">
      <LinearGradient
        colors={["rgba(230,180,80,0)", "#E6B450"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.stripLine}
      />
      <View style={styles.stripDiamond} />
      <Text style={styles.stripText}>新春快乐 · 丁未羊年</Text>
      <View style={styles.stripDiamond} />
      <LinearGradient
        colors={["#E6B450", "rgba(230,180,80,0)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.stripLine}
      />
    </View>
  );
}

type FuSealProps = {
  size?: number;
  radius?: number;
  fontSize?: number;
  /** 轻微旋转角度，模拟手盖印章 */
  rotate?: string;
};

/** 红底金字福印：品牌标 / 卡片角标共用。 */
export function FuSeal({
  size = 36,
  radius = 12,
  fontSize = 18,
  rotate = "-4deg",
}: FuSealProps) {
  return (
    <View
      style={[
        styles.seal,
        {
          width: size,
          height: size,
          borderRadius: radius,
          transform: rotate ? [{ rotate }] : undefined,
        },
      ]}
      pointerEvents="none"
    >
      <LinearGradient
        colors={["#E23B2E", "#B71C1C"]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[styles.sealInner, { borderRadius: Math.max(4, radius - 3) }]}
      />
      <Text style={[styles.sealText, { fontSize }]}>福</Text>
    </View>
  );
}

type FestivalBackdropProps = {
  topInset: number;
};

/**
 * 新春主题背景层：暖米渐变 + 金色/红色光晕 + 左右悬挂灯笼 + 金色光点。
 * 只负责装饰，全部 pointerEvents="none"，不拦截任何点击。
 */
export function FestivalBackdrop({ topInset }: FestivalBackdropProps) {
  const lanternTop = Math.max(topInset - 22, 8);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={["#FFF3E2", "#FFF8EE", "#FFEFE4"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(246,205,122,.58)", "rgba(246,205,122,0)"]}
        start={{ x: 0.2, y: 0.2 }}
        end={{ x: 0.9, y: 0.9 }}
        style={[styles.orb, styles.orbGoldTop]}
      />
      <LinearGradient
        colors={["rgba(226,76,58,.26)", "rgba(226,76,58,0)"]}
        start={{ x: 0.8, y: 0.2 }}
        end={{ x: 0.1, y: 0.8 }}
        style={[styles.orb, styles.orbRedTop]}
      />
      <LinearGradient
        colors={["rgba(226,96,72,.24)", "rgba(226,96,72,0)"]}
        start={{ x: 0.2, y: 0.8 }}
        end={{ x: 0.8, y: 0.1 }}
        style={[styles.orb, styles.orbRedBottom]}
      />
      <LinearGradient
        colors={["rgba(246,205,122,.34)", "rgba(246,205,122,0)"]}
        start={{ x: 0.85, y: 0.85 }}
        end={{ x: 0.1, y: 0.15 }}
        style={[styles.orb, styles.orbGoldBottom]}
      />
      <View style={[styles.lanternWrap, { left: 10, top: lanternTop }]}>
        <Lantern size={34} text="福" />
      </View>
      <View style={[styles.lanternWrap, { right: 12, top: lanternTop + 4 }]}>
        <Lantern size={30} text="春" />
      </View>
      <View
        style={[styles.spark, { left: "24%", top: "9%", width: 4, height: 4 }]}
      />
      <View
        style={[
          styles.spark,
          { right: "25%", top: "13%", width: 5, height: 5, opacity: 0.45 },
        ]}
      />
      <View
        style={[
          styles.spark,
          { left: "13%", top: "22%", width: 3, height: 3, opacity: 0.5 },
        ]}
      />
      <View
        style={[
          styles.spark,
          { right: "11%", top: "34%", width: 4, height: 4, opacity: 0.4 },
        ]}
      />
      <View
        style={[
          styles.spark,
          { left: "18%", top: "56%", width: 3, height: 3, opacity: 0.35 },
        ]}
      />
      <View
        style={[
          styles.spark,
          { right: "15%", top: "68%", width: 4, height: 4, opacity: 0.3 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lantern: { alignItems: "center" },
  lanternString: {
    width: 1.5,
    height: 13,
    backgroundColor: "#D9A544",
  },
  lanternCap: {
    backgroundColor: "#E6B450",
    borderRadius: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#B8860B",
  },
  lanternBody: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#C62828",
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  lanternRibL: {
    position: "absolute",
    left: "32%",
    top: 4,
    bottom: 4,
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,220,160,.32)",
  },
  lanternRibR: {
    position: "absolute",
    right: "32%",
    top: 4,
    bottom: 4,
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,220,160,.32)",
  },
  lanternFu: {
    color: "#FBE3A8",
    fontFamily: FU_FONT,
    fontWeight: "900",
    transform: [{ rotate: "-4deg" }],
  },
  lanternTassel: {
    width: 2,
    height: 12,
    backgroundColor: "#E6B450",
  },
  lanternBead: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E6B450",
    opacity: 0.85,
  },
  strip: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  stripLine: { width: 34, height: 1 },
  stripDiamond: {
    width: 5,
    height: 5,
    borderRadius: 1,
    backgroundColor: "#C62828",
    opacity: 0.8,
    transform: [{ rotate: "45deg" }],
  },
  stripText: {
    color: "#B8860B",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 3,
    paddingLeft: 3,
    textShadowColor: "rgba(255,255,255,.55)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  seal: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(246,220,158,.75)",
    shadowColor: "#B71C1C",
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  sealInner: {
    position: "absolute",
    left: 3,
    right: 3,
    top: 3,
    bottom: 3,
    borderWidth: 1.2,
    borderColor: "rgba(246,220,158,.5)",
  },
  sealText: {
    color: "#FBE3A8",
    fontFamily: FU_FONT,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: undefined,
  },
  orb: { position: "absolute", width: 420, height: 420, borderRadius: 210 },
  orbGoldTop: { left: -170, top: -190 },
  orbRedTop: { right: -180, top: 40 },
  orbRedBottom: { left: -140, bottom: -200 },
  orbGoldBottom: {
    right: -120,
    bottom: 70,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  lanternWrap: { position: "absolute" },
  spark: {
    position: "absolute",
    borderRadius: 99,
    backgroundColor: "#E6B450",
    opacity: 0.55,
  },
});
