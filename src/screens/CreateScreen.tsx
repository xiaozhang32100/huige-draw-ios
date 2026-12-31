import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  clampGifFrames,
  clampGifFrameMs,
  effectiveImageSize,
  formatLabel,
  GIF_DELAY_CHOICES_MS,
  GIF_FRAME_CHOICES,
  IMAGE_FORMAT_OPTIONS,
  IMAGE_QUALITY_OPTIONS,
  ImageFormat,
  ImageModelOption,
  imageModelChipLabel,
  RefImage,
} from "../lib/api";
import type { ModelDescriptor } from "../lib/models";
import { endpointLabel } from "../config";
import type { Mode } from "../types";
import { OptionRow } from "../components/OptionRow";
import type { OptionItem } from "../components/OptionRow";
import { FuSeal, Lantern } from "../components/FestivalDecor";
import { useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

const sizeOptions: OptionItem<string>[] = [
  { key: "auto", label: "原图" },
  { key: "3:4", label: "竖图" },
  { key: "4:3", label: "横图" },
  { key: "9:16", label: "手机" },
  { key: "16:9", label: "壁纸" },
];

const resolutionOptions: OptionItem<string>[] = [
  { key: "std", label: "标准" },
  { key: "2k", label: "2K" },
  { key: "4k", label: "4K" },
];

const QUALITY_LABELS: Record<string, string> = {
  auto: "自动",
  low: "低",
  medium: "中",
  high: "高",
  xhigh: "超精",
  max: "极致",
};
const qualityOptions: OptionItem<string>[] = IMAGE_QUALITY_OPTIONS.map((q) => ({
  key: q,
  label: QUALITY_LABELS[q] ?? q,
}));

type CreateScreenProps = {
  hydrated: boolean;
  generating: boolean;
  progress: number;
  progressText: string;
  elapsedSeconds: number;
  showGenerationPage: boolean;
  mode: Mode;
  setMode: (mode: Mode) => void;
  prompt: string;
  setPrompt: (value: string) => void;
  refs: RefImage[];
  setRefs: (refs: RefImage[]) => void;
  pickImages: () => void;
  size: string;
  setSize: (size: string) => void;
  /** 实际下发的比例：选了「原图」时为参考图匹配比例，文生图为 1:1 */
  resolvedSize: string;
  resolution: string;
  setResolution: (resolution: string) => void;
  imageQuality: string;
  setImageQuality: (quality: string) => void;
  effectiveFormat: ImageFormat;
  formatSupported: boolean;
  supportedFormats: ImageFormat[];
  chooseFormat: (next: ImageFormat) => void;
  gifFrames: number;
  setGifFrames: (frames: number) => void;
  gifFrameMs: number;
  setGifFrameMs: (ms: number) => void;
  imageModel: string;
  imageModelOptions: ImageModelOption[];
  selectImageModel: (id: string) => void;
  imageCaps: ModelDescriptor;
  imageSizeClamped: boolean;
  resolvedImageSize: ReturnType<typeof effectiveImageSize>;
  svgUnsupportedInEdit: boolean;
  editBlocked: boolean;
  generateDisabled: boolean;
  activeEndpointId: string;
  onOpenPromptPlaza: () => void;
  onGenerate: () => void;
  onCancelGenerate: () => void;
};

/** 创作页：文生图 / 参考图输入与创作工具；生成中切换为进度页。 */
export function CreateScreen(props: CreateScreenProps) {
  const {
    hydrated,
    generating,
    progress,
    progressText,
    elapsedSeconds,
    showGenerationPage,
    mode,
    setMode,
    prompt,
    setPrompt,
    refs,
    setRefs,
    pickImages,
    size,
    setSize,
    resolvedSize,
    resolution,
    setResolution,
    imageQuality,
    setImageQuality,
    effectiveFormat,
    formatSupported,
    supportedFormats,
    chooseFormat,
    gifFrames,
    setGifFrames,
    gifFrameMs,
    setGifFrameMs,
    imageModel,
    imageModelOptions,
    selectImageModel,
    imageCaps,
    imageSizeClamped,
    resolvedImageSize,
    svgUnsupportedInEdit,
    editBlocked,
    generateDisabled,
    activeEndpointId,
    onOpenPromptPlaza,
    onGenerate,
    onCancelGenerate,
  } = props;

  const t = useTheme();
  const styles = useThemedStyles(makeStyles);

  const modelOptions = imageModelOptions.map((m) => ({
    key: m.id,
    label: imageModelChipLabel(m.id),
  }));
  const formatOptions = IMAGE_FORMAT_OPTIONS.map((f) => ({
    key: f.key,
    label: f.label,
    muted: !supportedFormats.includes(f.key),
  }));
  const gifFrameOptions: OptionItem<number>[] = GIF_FRAME_CHOICES.map((n) => ({
    key: n,
    label: `${n} 帧`,
  }));
  const gifDelayOptions: OptionItem<number>[] = GIF_DELAY_CHOICES_MS.map(
    (ms) => ({ key: ms, label: `${ms}ms` }),
  );

  if (showGenerationPage) {
    return (
      <View style={styles.generationPage}>
        <View style={styles.generationHero}>
          {t.festival && (
            <View style={styles.heroSeal}>
              <FuSeal size={30} radius={7} fontSize={15} rotate="6deg" />
            </View>
          )}
          <Text style={styles.generationKicker}>GENERATING</Text>
          <Text style={styles.generationTitle}>
            {mode === "edit" ? "正在以图改图" : "正在生成图片"}
          </Text>
          <Text style={styles.generationSub}>
            {progressText || "正在排队渲染画面，请保持应用在前台。"}
            {elapsedSeconds > 0 ? ` · 已用 ${elapsedSeconds} 秒` : ""}
          </Text>
          {elapsedSeconds >= 30 && (
            <Text style={styles.generationTip}>
              2.6 高画质 / 4K / GIF 通常需要 1~2 分钟，可随时点击下方取消
            </Text>
          )}
        </View>

        <View style={styles.generationProgressCard}>
          {t.festival && (
            <>
              <View style={styles.miniLanternLeft}>
                <Lantern size={22} text="福" />
              </View>
              <View style={styles.miniLanternRight}>
                <Lantern size={20} text="春" />
              </View>
            </>
          )}
          <View style={styles.generationRing}>
            <Text style={styles.generationPct}>
              {Math.round(progress * 100)}%
            </Text>
            <Text style={styles.generationPctSub}>画面成型中</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progress * 100)}%` as const },
              ]}
            >
              <LinearGradient
                colors={t.progressGradient}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
          </View>
        </View>

        <View style={styles.generationMetaCard}>
          <View style={styles.generationMetaRow}>
            <Text style={styles.generationMetaLabel}>模式</Text>
            <Text style={styles.generationMetaValue}>
              {mode === "edit" ? "参考图" : "文生图"}
            </Text>
          </View>
          <View style={styles.generationMetaRow}>
            <Text style={styles.generationMetaLabel}>尺寸</Text>
            <Text style={styles.generationMetaValue}>
              {resolvedSize} ·{" "}
              {resolution === "std" ? "标准" : resolution.toUpperCase()}
            </Text>
          </View>
          <View
            style={[styles.generationMetaRow, styles.generationMetaRowLast]}
          >
            <Text style={styles.generationMetaLabel}>格式</Text>
            <Text style={styles.generationMetaValue}>
              {formatLabel(effectiveFormat)}
              {effectiveFormat === "gif"
                ? ` · ${gifFrames} 帧 · ${gifFrameMs}ms`
                : ""}
            </Text>
          </View>
        </View>

        <Pressable style={styles.generationCancel} onPress={onCancelGenerate}>
          <Ionicons
            name="close-circle-outline"
            size={19}
            color={t.dangerText}
          />
          <Text style={styles.cancelTaskText}>取消生成</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <View style={styles.studioHero}>
        <View style={styles.specular} pointerEvents="none" />
        {t.festival && (
          <View style={styles.heroSeal}>
            <FuSeal size={30} radius={7} fontSize={15} rotate="6deg" />
          </View>
        )}
        {t.festival ? (
          <FuSeal size={48} radius={19} fontSize={24} rotate="-4deg" />
        ) : (
          <View style={styles.logoMark}>
            <View style={styles.logoRing} />
            <Ionicons name="sparkles" size={18} color={t.accent} />
          </View>
        )}
        <View
          style={[styles.studioCopy, t.festival && styles.studioCopyWithSeal]}
        >
          <Text style={styles.studioKicker}>HUAREN AI</Text>
          <Text style={styles.studioTitle}>AI 创造 · 无限想象</Text>
          <Text style={styles.studioSub}>
            {mode === "generate"
              ? "输入想象，写清要求，一键生成你的视觉作品。"
              : "用参考图延展构图、光影和商业质感。"}
          </Text>
        </View>
      </View>

      <View style={styles.modeSwitch}>
        {(["generate", "edit"] as Mode[]).map((m) => (
          <Pressable
            key={m}
            style={({ pressed }) => [
              styles.modePill,
              m === mode && styles.modePillActive,
              pressed && styles.pressed,
            ]}
            onPress={() => setMode(m)}
          >
            {m === mode && (
              <LinearGradient
                colors={t.accentGradient}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={styles.modePillFill}
                pointerEvents="none"
              />
            )}
            <Ionicons
              name={m === "generate" ? "text-outline" : "image-outline"}
              size={16}
              color={m === mode ? t.onAccent : t.muted}
            />
            <Text
              style={
                m === mode ? styles.modePillTextActive : styles.modePillText
              }
            >
              {m === "generate" ? "文生图" : "参考图"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.composerCard}>
        <View style={styles.specular} pointerEvents="none" />
        <View style={styles.composerAura} pointerEvents="none" />
        <View style={styles.promptHead}>
          <View style={styles.promptCopy}>
            <Text style={styles.promptLabel}>描述你的想象</Text>
            <Text style={styles.promptHint}>AI 会为你创建独一无二的作品</Text>
          </View>
        </View>
        <TextInput
          style={styles.promptInputDock}
          multiline
          placeholder="一张 618 足浴盆电商主图，白色产品置于明亮浴室环境，干净高级，暖色灯光，商业摄影质感。"
          placeholderTextColor={t.placeholder}
          value={prompt}
          onChangeText={setPrompt}
          editable={!generating}
        />

        <Pressable
          style={({ pressed }) => [
            styles.inlinePrimary,
            generating && styles.cancelPrimary,
            !generating && generateDisabled && styles.inlinePrimaryOff,
            pressed && styles.primaryPressed,
          ]}
          onPress={generating ? onCancelGenerate : onGenerate}
          disabled={!generating && generateDisabled}
        >
          {!generating && !generateDisabled && (
            <LinearGradient
              colors={t.accentGradient}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.95, y: 1 }}
              style={styles.primaryFill}
              pointerEvents="none"
            />
          )}
          <Text
            style={[
              styles.inlinePrimaryText,
              !generating && generateDisabled && styles.inlinePrimaryTextOff,
            ]}
          >
            {!hydrated
              ? "正在恢复数据..."
              : generating
                ? "取消生成"
                : editBlocked
                  ? "请先上传参考图"
                  : "开始创作"}
          </Text>
          <Ionicons
            name={generating ? "close" : "sparkles"}
            size={18}
            color={!generating && generateDisabled ? t.muted : t.onAccent}
          />
        </Pressable>
      </View>

      <View style={styles.toolPanel}>
        <View style={styles.specular} pointerEvents="none" />
        <View style={styles.toolPanelHead}>
          <Text style={styles.sectionTitle}>创作工具</Text>
          <Text style={styles.activeEndpointHint}>
            当前 · {endpointLabel(activeEndpointId)}
          </Text>
        </View>
        <View style={styles.toolGrid}>
          <Pressable
            style={({ pressed }) => [styles.toolBox, pressed && styles.pressed]}
            onPress={onOpenPromptPlaza}
          >
            <Ionicons name="albums-outline" size={18} color={t.accent} />
            <Text style={styles.toolBoxText}>提示词</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.toolBox, pressed && styles.pressed]}
            onPress={pickImages}
          >
            <Ionicons name="image-outline" size={18} color={t.accent} />
            <Text style={styles.toolBoxText}>
              {refs.length ? `参考 ${refs.length}/4` : "参考图"}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.toolBox,
              !prompt && styles.disabled,
              pressed && styles.pressed,
            ]}
            onPress={() => setPrompt("")}
            disabled={!prompt}
          >
            <Ionicons name="backspace-outline" size={18} color={t.accent} />
            <Text style={styles.toolBoxText}>清空</Text>
          </Pressable>
        </View>

        <OptionRow
          label="模型"
          variant="model"
          options={modelOptions}
          value={imageModel}
          onChange={selectImageModel}
          emptyText="在「我的配置」里拉取或勾选生图模型"
        />

        {mode === "edit" && imageCaps.edit === "no" && (
          <Text style={styles.modelWarn}>
            {imageCaps.label} 的 {imageModel}{" "}
            没有图片编辑接口，以图改图会失败或直接忽略参考图。 建议换成 GPT
            Image、Gemini Image、FLUX Kontext 或 Seedream。
          </Text>
        )}

        <OptionRow
          label="尺寸"
          options={sizeOptions}
          value={size}
          onChange={setSize}
        />
        {size === "auto" && mode === "edit" && refs.length > 0 && (
          <Text style={styles.sizeHint}>
            按参考图比例 {resolvedSize} 输出，像素由清晰度决定
          </Text>
        )}

        <OptionRow
          label="清晰度"
          options={resolutionOptions}
          value={resolution}
          onChange={setResolution}
        />
        {imageSizeClamped && (
          <Text style={styles.modelWarn}>
            {imageCaps.label} 的 {imageModel} 最高支持 {resolvedImageSize}，
            已按 {resolvedImageSize} 出图。想真正拿到 4K 请换用 Gemini 3
            系列图像模型。
          </Text>
        )}

        {/gpt-image/i.test(imageModel) && (
          <>
            <OptionRow
              label="画质"
              options={qualityOptions}
              value={imageQuality}
              onChange={setImageQuality}
            />
            {imageQuality !== "auto" && imageQuality !== "low" && (
              <Text style={styles.formatHint}>
                画质「{QUALITY_LABELS[imageQuality] ?? imageQuality}
                」生成更慢，2.6 通常需要 1~2
                分钟；追求速度可选「自动」或「低」。
              </Text>
            )}
          </>
        )}

        <OptionRow
          label="格式"
          last={effectiveFormat !== "gif"}
          options={formatOptions}
          value={effectiveFormat}
          onChange={chooseFormat}
        />

        {(effectiveFormat === "gif" || effectiveFormat === "svg") && (
          <Text style={styles.formatHint}>
            {effectiveFormat === "gif" ? "GIF 动图" : "SVG 矢量图"}
            生成比静态图更慢，请耐心等待，可随时点击「取消生成」。
          </Text>
        )}

        {!formatSupported && (
          <Text style={styles.modelWarn}>
            当前模型 {imageModel} 仅支持 PNG 输出。GIF 动图与 SVG 矢量图需使用
            GPT Image 2.6（Sunburst / Flare），可在「设置 →
            我的配置」里切换模型。
          </Text>
        )}

        {effectiveFormat === "gif" && (
          <>
            <OptionRow
              label="帧数"
              options={gifFrameOptions}
              value={gifFrames}
              onChange={(n) => setGifFrames(clampGifFrames(n))}
            />
            <OptionRow
              label="帧间隔"
              last
              options={gifDelayOptions}
              value={gifFrameMs}
              onChange={(ms) => setGifFrameMs(clampGifFrameMs(ms))}
            />
            <Text style={styles.formatHint}>
              GIF 动图：{gifFrames} 帧 × {gifFrameMs}ms ≈{" "}
              {((gifFrames * gifFrameMs) / 1000).toFixed(1)} 秒循环（2–16 帧 /
              20–2000ms）；保存到相册会按 .gif 保留动画。
            </Text>
          </>
        )}

        {effectiveFormat === "svg" && (
          <Text style={styles.formatHint}>
            SVG 矢量图：仅支持文生图，自动透明背景；保存时按 .svg
            文件存到手机「文件」。
          </Text>
        )}

        {svgUnsupportedInEdit && (
          <Text style={styles.modelWarn}>
            当前是「参考图」模式，SVG
            仅支持文生图；请切回「文生图」，或把格式改为 PNG / GIF。
          </Text>
        )}

        {!!refs.length && (
          <View style={styles.refStrip}>
            {refs.map((r, i) => (
              <Pressable
                key={i}
                style={styles.refWrap}
                onPress={() => setRefs(refs.filter((_, idx) => idx !== i))}
              >
                <Image source={{ uri: r.uri }} style={styles.refThumb} />
                <View style={styles.refRemove}>
                  <Ionicons name="close" size={12} color="#fff" />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {editBlocked && (
        <Text style={styles.warnText}>
          以图改图需要先上传参考图，否则不会请求接口。
        </Text>
      )}
    </>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    specular: {
      position: "absolute",
      left: 16,
      right: 16,
      top: 0,
      height: 1,
      backgroundColor: "rgba(255,255,255,.95)",
    },
    sectionTitle: { color: t.ink, fontSize: 17, fontWeight: "900" },
    studioHero: {
      minHeight: 88,
      borderRadius: 22,
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 13,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 10,
      overflow: "hidden",
      position: "relative",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.13 : 0.16,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 12 },
      elevation: 7,
    },
    heroSeal: { position: "absolute", right: 12, top: 12, zIndex: 2 },
    logoMark: {
      width: 48,
      height: 48,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(109,91,255,.12)",
      borderWidth: 1,
      borderColor: "rgba(61,90,254,.30)",
    },
    logoRing: {
      position: "absolute",
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 2,
      borderColor: "rgba(18,184,200,.30)",
    },
    studioCopy: { flex: 1, minWidth: 0 },
    studioCopyWithSeal: { paddingRight: 26 },
    studioKicker: {
      color: t.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: t.festival ? 1.2 : 0,
      marginBottom: 4,
    },
    studioTitle: {
      color: t.ink,
      fontSize: 19,
      lineHeight: 24,
      fontWeight: "900",
      letterSpacing: 0,
    },
    studioSub: {
      color: t.muted,
      fontSize: 11,
      lineHeight: 16,
      fontWeight: "700",
      marginTop: 4,
    },
    modeSwitch: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 7,
    },
    modePill: {
      width: "48.7%",
      height: 40,
      borderRadius: 15,
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },
    modePillActive: {
      borderColor: t.accentGradientBorder,
      shadowColor: t.festival ? "#B71C1C" : t.shadow,
      shadowOpacity: t.festival ? 0.26 : 0,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 8 },
      elevation: t.festival ? 6 : 0,
    },
    modePillFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 15,
    },
    modePillText: { color: t.muted, fontSize: 13, fontWeight: "900" },
    modePillTextActive: { color: t.onAccent, fontSize: 13, fontWeight: "900" },
    composerCard: {
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 22,
      padding: 14,
      marginBottom: 11,
      overflow: "hidden",
      position: "relative",
      shadowColor: t.shadow,
      shadowOpacity: 0.1,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 8,
    },
    composerAura: {
      position: "absolute",
      width: 140,
      height: 140,
      borderRadius: 70,
      right: -34,
      top: -42,
      backgroundColor: t.festival
        ? "rgba(246,205,122,.18)"
        : "rgba(18,184,200,.08)",
    },
    promptInputDock: {
      minHeight: 90,
      maxHeight: 134,
      width: "100%",
      color: t.ink,
      fontSize: 14,
      lineHeight: 22,
      fontWeight: "600",
      textAlignVertical: "top",
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 10,
      marginBottom: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.inputBorder,
      backgroundColor: t.inputBg,
    },
    promptHint: {
      color: t.faint,
      fontSize: 10,
      lineHeight: 14,
      fontWeight: "700",
      marginTop: 4,
    },
    toolPanel: {
      backgroundColor: t.panelBg,
      borderWidth: 1,
      borderColor: t.panelBorder,
      borderRadius: 22,
      padding: 12,
      marginBottom: 16,
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.08 : 0,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: t.festival ? 4 : 0,
    },
    toolGrid: {
      flexDirection: "row",
      flexWrap: "nowrap",
      justifyContent: "space-between",
      marginTop: 10,
      marginBottom: 10,
    },
    toolBox: {
      width: "31.5%",
      height: 56,
      borderRadius: 16,
      backgroundColor: t.boxBg,
      borderWidth: 1,
      borderColor: t.boxBorder,
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 4,
    },
    toolBoxText: { color: t.ink, fontSize: 10, fontWeight: "900" },

    formatHint: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "700",
      lineHeight: 16,
      marginTop: 8,
      marginBottom: 2,
    },
    sizeHint: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "700",
      lineHeight: 16,
      marginTop: 6,
      marginBottom: 2,
    },

    modelWarn: {
      color: t.warn,
      fontSize: 11,
      fontWeight: "800",
      lineHeight: 16,
      marginTop: 8,
      marginBottom: 2,
    },
    inlinePrimary: {
      height: 50,
      borderRadius: 16,
      backgroundColor: t.accentSolid,
      borderWidth: 1,
      borderColor: t.accentGradientBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 0,
      marginBottom: 0,
      shadowColor: t.festival ? "#B71C1C" : t.accentStrong,
      shadowOpacity: 0.3,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },
    primaryFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 15,
    },
    inlinePrimaryOff: {
      backgroundColor: t.festival
        ? "rgba(230,180,80,.18)"
        : "rgba(15,23,41,.09)",
      borderColor: "transparent",
      shadowOpacity: 0,
      elevation: 0,
    },
    cancelPrimary: {
      backgroundColor: t.festival ? "rgba(198,40,40,.12)" : "#D14D62",
    },
    inlinePrimaryText: {
      color: t.onAccent,
      fontSize: 16,
      fontWeight: "900",
    },
    inlinePrimaryTextOff: { color: t.muted },
    promptHead: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 10,
      marginBottom: 10,
    },
    promptCopy: { flex: 1, minWidth: 0 },
    promptLabel: {
      color: t.festival ? t.ink : t.accent,
      fontSize: t.festival ? 13 : 11,
      fontWeight: t.festival ? "900" : "800",
      letterSpacing: t.festival ? 0 : 1.2,
    },
    refWrap: { position: "relative" },
    refRemove: {
      position: "absolute",
      right: -5,
      top: -5,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: t.festival
        ? "rgba(120,20,16,.80)"
        : "rgba(15,23,41,.78)",
      borderWidth: 1,
      borderColor: t.festival
        ? "rgba(246,220,158,.65)"
        : "rgba(255,255,255,.65)",
      alignItems: "center",
      justifyContent: "center",
    },
    disabled: { opacity: 0.48 },
    pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
    primaryPressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
    refStrip: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 12,
      flexWrap: "wrap",
    },
    refThumb: {
      width: 62,
      height: 62,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.hair,
      backgroundColor: t.hairSoft,
    },
    cancelTaskText: { color: t.dangerText, fontSize: 12, fontWeight: "900" },
    progressTrack: {
      width: "100%",
      height: 8,
      borderRadius: 99,
      overflow: "hidden",
      backgroundColor: t.festival
        ? "rgba(198,40,40,.12)"
        : "rgba(15,23,41,.10)",
      marginTop: 18,
    },
    progressFill: {
      height: 8,
      borderRadius: 99,
      overflow: "hidden",
    },
    generationPage: {
      minHeight: 620,
      paddingTop: 6,
      gap: 12,
    },
    generationHero: {
      borderRadius: 24,
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 18,
      position: "relative",
      overflow: "hidden",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.12 : 0,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: t.festival ? 5 : 0,
    },
    generationKicker: {
      color: t.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: t.festival ? 2 : 0,
      marginBottom: 6,
    },
    generationTitle: {
      color: t.ink,
      fontSize: 24,
      lineHeight: 31,
      fontWeight: "900",
    },
    generationSub: {
      color: t.muted,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "700",
      marginTop: 6,
    },
    generationTip: {
      color: t.faint,
      fontSize: 11,
      lineHeight: 17,
      fontWeight: "700",
      marginTop: 6,
    },
    generationProgressCard: {
      minHeight: 260,
      borderRadius: 26,
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 22,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.16 : 0.2,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: 16 },
      elevation: 9,
    },
    miniLanternLeft: { position: "absolute", left: 16, top: 8 },
    miniLanternRight: { position: "absolute", right: 16, top: 8 },
    generationRing: {
      width: 148,
      height: 148,
      borderRadius: 74,
      backgroundColor: t.ringBg,
      borderWidth: 3,
      borderColor: t.ringBorder,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 22,
    },
    generationPct: { color: t.ringPct, fontSize: 34, fontWeight: "900" },
    generationPctSub: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "900",
      marginTop: 4,
    },
    generationMetaCard: {
      borderRadius: 20,
      backgroundColor: t.panelBg,
      borderWidth: 1,
      borderColor: t.panelBorder,
      overflow: "hidden",
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.07 : 0,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: t.festival ? 3 : 0,
    },
    generationMetaRow: {
      minHeight: 48,
      paddingHorizontal: 15,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
      borderStyle: t.festival ? "dashed" : "solid",
    },
    generationMetaRowLast: { borderBottomWidth: 0 },
    generationMetaLabel: { color: t.muted, fontSize: 12, fontWeight: "900" },
    generationMetaValue: { color: t.ink, fontSize: 13, fontWeight: "900" },
    generationCancel: {
      height: 46,
      borderRadius: 16,
      backgroundColor: t.dangerSoft,
      borderWidth: 1,
      borderColor: t.dangerBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.08 : 0,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: t.festival ? 3 : 0,
    },
    warnText: {
      color: t.dangerText,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: "800",
      marginTop: 8,
    },
    toolPanelHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    activeEndpointHint: {
      color: t.festival ? t.faint : t.accent,
      fontSize: t.festival ? 10 : 11,
      fontWeight: "900",
    },
  });
