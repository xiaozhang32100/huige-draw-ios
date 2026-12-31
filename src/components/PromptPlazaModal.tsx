import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

export type PromptPreset = { tag: string; title: string; prompt: string };

export const PROMPT_PRESETS: PromptPreset[] = [
  {
    tag: "电商",
    title: "618 高级产品主图",
    prompt:
      "一张 618 足浴盆电商主图，白色产品置于明亮浴室环境，干净高级，暖色灯光，商业摄影质感，主体突出，背景整洁，适合手机端详情页首图。",
  },
  {
    tag: "真实",
    title: "朋友圈真实自拍",
    prompt:
      "真实手机自拍照，前置摄像头视角，自然肤质，生活化室内光线，人物轻松自然，背景略微虚化，随手抓拍但构图舒服。",
  },
  {
    tag: "海报",
    title: "电影感活动海报",
    prompt:
      "电影感活动主视觉海报，主体居中，戏剧化侧逆光，深色背景，高级质感，文字区域留白，画面有强烈层次和商业大片氛围。",
  },
  {
    tag: "空间",
    title: "高级浴室空间图",
    prompt:
      "现代明亮浴室空间，浅色瓷砖，干净台面，柔和自然光，产品融入真实使用场景，画面高级、整洁、温暖，真实摄影质感。",
  },
  {
    tag: "潮流",
    title: "霓虹赛博场景",
    prompt:
      "雨夜霓虹城市街头，湿润地面反光，赛博朋克氛围，主体被青紫色灯光勾勒，高细节，高对比，电影镜头感。",
  },
];

type PromptPlazaModalProps = {
  visible: boolean;
  onClose: () => void;
  onPick: (item: PromptPreset) => void;
};

/** 内置提示词模板弹窗：点击任一条会回填到创作页输入框。 */
export function PromptPlazaModal({
  visible,
  onClose,
  onPick,
}: PromptPlazaModalProps) {
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        <LinearGradient
          colors={t.bgGradient}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.plazaModalHeader}>
          <View>
            <Text style={styles.plazaModalKicker}>PROMPT PLAZA</Text>
            <Text style={styles.plazaModalTitle}>提示词广场</Text>
          </View>
          <Pressable style={styles.modalCloseSmall} onPress={onClose}>
            <Ionicons name="close" size={22} color={t.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.plazaModalBody}>
          {PROMPT_PRESETS.map((item) => (
            <Pressable
              key={item.title}
              style={styles.plazaItem}
              onPress={() => onPick(item)}
            >
              <View style={styles.plazaItemTop}>
                <Text style={styles.plazaItemTag}>{item.tag}</Text>
              </View>
              <Text style={styles.plazaItemTitle}>{item.title}</Text>
              <Text style={styles.plazaItemPrompt}>{item.prompt}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    plazaModalHeader: {
      paddingTop: Platform.OS === "ios" ? 14 : 8,
      paddingHorizontal: 18,
      paddingBottom: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
    },
    plazaModalKicker: {
      color: t.accent,
      fontSize: 10,
      fontWeight: "900",
      marginBottom: 5,
    },
    plazaModalTitle: { color: t.ink, fontSize: 22, fontWeight: "900" },
    modalCloseSmall: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    plazaModalBody: {
      padding: 18,
      paddingBottom: 36,
      gap: 12,
    },
    plazaItem: {
      borderRadius: 18,
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 14,
    },
    plazaItemTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },
    plazaItemTag: {
      color: t.onAccent,
      backgroundColor: t.accentSolid,
      overflow: "hidden",
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 4,
      fontSize: 10,
      fontWeight: "900",
    },
    plazaItemTitle: { color: t.ink, fontSize: 16, fontWeight: "900" },
    plazaItemPrompt: {
      color: t.muted,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "700",
      marginTop: 8,
    },
    modalSafe: { flex: 1, backgroundColor: t.bg },
  });
