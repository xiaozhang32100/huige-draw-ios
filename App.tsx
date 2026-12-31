import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useKeepAwake } from "expo-keep-awake";
import { CreateScreen } from "./src/screens/CreateScreen";
import { GalleryScreen } from "./src/screens/GalleryScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { TabBar } from "./src/components/TabBar";
import { ImagePreviewModal } from "./src/components/ImagePreviewModal";
import { PromptPlazaModal } from "./src/components/PromptPlazaModal";
import type { PromptPreset } from "./src/components/PromptPlazaModal";
import {
  FestivalBackdrop,
  FestivalStrip,
  FuSeal,
} from "./src/components/FestivalDecor";
import { useConfigStore } from "./src/hooks/useConfigStore";
import { useGeneration } from "./src/hooks/useGeneration";
import { useHistory } from "./src/hooks/useHistory";
import { useImageActions } from "./src/hooks/useImageActions";
import {
  describeImageModel,
  effectiveImageSize,
  formatLabel,
  GenerateResult,
  ImageFormat,
  RefImage,
} from "./src/lib/api";
import type { Mode, Tab } from "./src/types";
import { getTheme, ThemeContext } from "./src/theme";
import type { ThemePalette } from "./src/theme";

export default function App() {
  return (
    <SafeAreaProvider>
      <AppShell />
    </SafeAreaProvider>
  );
}

/**
 * 应用壳层：只负责页面布局、标签切换、弹窗编排与各模块间的数据接线。
 * 具体业务分别在 src/hooks（配置 / 历史 / 生成 / 作品操作）与 src/screens（三个页面）中。
 */
function AppShell() {
  const { width: viewportWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pageWidth = Math.max(
    280,
    Math.min(viewportWidth - (Platform.OS === "web" ? 120 : 40), 520),
  );
  // 底部标签栏与内容页同宽同轴：宽屏（平板 / Web）下居中，而不是硬编码左贴边。
  const pageLeft = Math.max(0, (viewportWidth - pageWidth) / 2);

  const config = useConfigStore();
  const {
    hydrated: configHydrated,
    endpoints,
    activeEndpointId,
    fetchingEndpointId,
    imageQuality,
    setImageQuality,
    imageFormat,
    setImageFormat,
    gifFrames,
    setGifFrames,
    gifFrameMs,
    setGifFrameMs,
    festivalTheme,
    setFestivalTheme,
    connected,
    checkHealth,
    updateEndpoint,
    activateEndpoint,
    fetchModels,
    toggleFetchedModel,
    applyProtocol,
    selectImageModel,
    imageApiBase,
    imageApiKey,
    imageModel,
    imageModelOptions,
    imageConfig,
    imageConfigured,
    configuredCount,
  } = config;
  const { results, addResult, clearHistory, historyHydrated } = useHistory();
  const hydrated = configHydrated && historyHydrated;
  // 新春主题由配置驱动：AppShell 自己按色板生成样式，子组件通过 Context 共享。
  const theme = getTheme(festivalTheme);
  const styles = useMemo(() => StyleSheet.create(makeStyles(theme)), [theme]);

  const [tab, setTab] = useState<Tab>("create");
  const [selected, setSelected] = useState<GenerateResult | null>(null);
  const [showPromptPlaza, setShowPromptPlaza] = useState(false);
  const [mode, setMode] = useState<Mode>("generate");
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("auto");
  const [resolution, setResolution] = useState("std");
  const [expandedEndpointId, setExpandedEndpointId] = useState<string | null>(
    null,
  );
  const settingsLayoutInitialized = useRef(false);

  useEffect(() => {
    if (!hydrated || settingsLayoutInitialized.current) return;
    settingsLayoutInitialized.current = true;
    // 默认展开第一个还没配置好的接口，避免用户不知道要填哪一栏。
    const firstUnconfigured = endpoints.findIndex(
      (ep) => !(ep.apiBase.trim() && ep.apiKey.trim() && ep.imageModel.trim()),
    );
    setExpandedEndpointId(
      firstUnconfigured >= 0 ? endpoints[firstUnconfigured].id : null,
    );
  }, [hydrated, endpoints]);

  // 提示词只由用户输入决定，不再拼接任何预设风格。
  const fullPrompt = useMemo(() => prompt.trim(), [prompt]);
  // 当前模型的改图能力（yes / no / unknown），用于给出准确提示而不是发必失败的请求。
  const imageCaps = useMemo(() => describeImageModel(imageModel), [imageModel]);
  // 清晰度上限：Gemini 侧由 imageSize（1K/2K/4K）决定，OpenAI 兼容侧走像素 size 无此限制。
  // 超出模型上限时按上限出图，并在界面上明示，避免"选了 4K 却看不出差别"。
  const requestedImageSize =
    resolution === "4k" ? "4K" : resolution === "2k" ? "2K" : null;
  const resolvedImageSize = effectiveImageSize(resolution, imageModel);
  const imageSizeClamped =
    !!requestedImageSize &&
    !!resolvedImageSize &&
    resolvedImageSize !== requestedImageSize;
  // 输出格式能力：只有 GPT Image 2.6（Sunburst / Flare）支持 png/jpeg/gif/svg，
  // 其余模型固定 PNG。选中的格式若当前模型不支持，实际按 PNG 下发并在界面提示。
  const supportedFormats = imageCaps.formats;
  const formatSupported = supportedFormats.includes(imageFormat);
  const effectiveFormat: ImageFormat = formatSupported ? imageFormat : "png";
  const svgUnsupportedInEdit = effectiveFormat === "svg" && mode === "edit";

  const {
    refs,
    setRefs,
    pickImages,
    resolvedSize,
    generating,
    progress,
    progressText,
    elapsedSeconds,
    showGenerationPage,
    runGenerate,
    cancelGenerate,
  } = useGeneration({
    imageConfig,
    imageApiKey,
    effectiveFormat,
    formatSelectable: supportedFormats.length > 1,
    mode,
    setMode,
    prompt: fullPrompt,
    size,
    resolution,
    imageQuality,
    gifFrames,
    gifFrameMs,
    addResult,
    onSaved: setSelected,
    onStart: () => setTab("create"),
  });
  const editBlocked = mode === "edit" && refs.length === 0;
  const generateDisabled = generating || editBlocked || !hydrated;

  // 从作品预览「再改」回到创作页：把作品作为唯一参考图并切到参考图模式。
  function handleEditStart(ref: RefImage) {
    setRefs([ref]);
    setMode("edit");
    setTab("create");
    setPrompt("在这张图基础上，");
    setSelected(null);
  }
  const { saveToAlbum, editAgain, copyPrompt } = useImageActions({
    onEditStart: handleEditStart,
  });

  useKeepAwake(generating ? "huaren-active-task" : undefined);

  // 格式选择：模型不支持时直接给出中文说明，不静默降级成 PNG。
  function chooseFormat(next: ImageFormat) {
    if (!supportedFormats.includes(next)) {
      Alert.alert(
        "当前模型不支持该格式",
        `${imageCaps.label} 的 ${imageModel} 仅支持 ${supportedFormats
          .map(formatLabel)
          .join(
            " / ",
          )}。请到「设置 → 我的配置」把模型切换为 GPT Image 2.6 Sunburst 后再选 ${formatLabel(next)}。`,
      );
      return;
    }
    if (next === "svg" && mode === "edit") {
      Alert.alert(
        "SVG 仅支持文生图",
        "以图改图不能输出 SVG 矢量图。请先切回「文生图」，或把格式改为 PNG / GIF。",
      );
      return;
    }
    setImageFormat(next);
  }

  function applyPromptPreset(item: PromptPreset) {
    setPrompt(item.prompt);
    setShowPromptPlaza(false);
    setTab("create");
  }

  const pageTitle = showGenerationPage
    ? "生成中"
    : tab === "create"
      ? "画刃"
      : tab === "gallery"
        ? "作品"
        : "设置";
  const pageSub = showGenerationPage
    ? "保持前台，完成后自动预览"
    : tab === "create"
      ? "移动 AI 图像工作台"
      : tab === "gallery"
        ? "复用、保存和继续改图"
        : "接口、模型和偏好";

  return (
    <ThemeContext.Provider value={theme}>
      <View style={styles.root}>
        <StatusBar style="dark" />
        {/* 背景层铺满整屏（含状态栏与底部 Home 指示条区域），避免上下出现纯色色带 */}
        <View style={styles.bg} pointerEvents="none">
          {theme.festival ? (
            <FestivalBackdrop topInset={insets.top} />
          ) : (
            <>
              <LinearGradient
                colors={["rgba(96,148,255,.46)", "rgba(96,148,255,0)"]}
                start={{ x: 0.15, y: 0.1 }}
                end={{ x: 0.9, y: 0.9 }}
                style={[styles.orb, styles.orbA]}
              />
              <LinearGradient
                colors={["rgba(172,128,255,.40)", "rgba(172,128,255,0)"]}
                start={{ x: 0.85, y: 0.15 }}
                end={{ x: 0.1, y: 0.85 }}
                style={[styles.orb, styles.orbB]}
              />
              <LinearGradient
                colors={["rgba(64,214,214,.34)", "rgba(64,214,214,0)"]}
                start={{ x: 0.2, y: 0.85 }}
                end={{ x: 0.85, y: 0.1 }}
                style={[styles.orb, styles.orbC]}
              />
              <View style={styles.veil} />
            </>
          )}
        </View>
        {/* 顶部仍由安全区避让灵动岛 / 刘海；底部不再整块留白，交给底部标签栏按 Home 指示条自适应 */}
        <SafeAreaView style={styles.flex} edges={["top", "left", "right"]}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={[styles.pageFrame, { width: pageWidth }]}>
                {theme.festival && !showGenerationPage && <FestivalStrip />}
                <View style={styles.top}>
                  <View style={styles.brandRow}>
                    {theme.festival && (
                      <FuSeal size={36} radius={12} fontSize={18} />
                    )}
                    <View style={styles.brandCopy}>
                      <View style={styles.brandTitleRow}>
                        <Text style={styles.brand}>{pageTitle}</Text>
                        {theme.festival &&
                          tab === "create" &&
                          !showGenerationPage && (
                            <View style={styles.brandBadge}>
                              <LinearGradient
                                colors={["#D8382C", "#A81E1E"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFill}
                              />
                              <Text style={styles.brandBadgeText}>新春</Text>
                            </View>
                          )}
                      </View>
                      <Text style={styles.brandSub}>{pageSub}</Text>
                    </View>
                  </View>
                  <Pressable
                    style={styles.pill}
                    onPress={() => setTab("profile")}
                  >
                    <View
                      style={[
                        styles.dot,
                        imageConfigured ? styles.dotOk : styles.dotOff,
                      ]}
                    />
                    <Text style={styles.pillText}>
                      {imageConfigured
                        ? imageApiBase.includes("sharehub")
                          ? "ShareHub"
                          : imageApiBase.includes("pucoding")
                            ? "PuCoding"
                            : "已连接"
                        : "未配置"}
                    </Text>
                  </Pressable>
                </View>

                {tab === "create" && (
                  <CreateScreen
                    hydrated={hydrated}
                    generating={generating}
                    progress={progress}
                    progressText={progressText}
                    elapsedSeconds={elapsedSeconds}
                    showGenerationPage={showGenerationPage}
                    mode={mode}
                    setMode={setMode}
                    prompt={prompt}
                    setPrompt={setPrompt}
                    refs={refs}
                    setRefs={setRefs}
                    pickImages={pickImages}
                    size={size}
                    setSize={setSize}
                    resolvedSize={resolvedSize}
                    resolution={resolution}
                    setResolution={setResolution}
                    imageQuality={imageQuality}
                    setImageQuality={setImageQuality}
                    effectiveFormat={effectiveFormat}
                    formatSupported={formatSupported}
                    supportedFormats={supportedFormats}
                    chooseFormat={chooseFormat}
                    gifFrames={gifFrames}
                    setGifFrames={setGifFrames}
                    gifFrameMs={gifFrameMs}
                    setGifFrameMs={setGifFrameMs}
                    imageModel={imageModel}
                    imageModelOptions={imageModelOptions}
                    selectImageModel={selectImageModel}
                    imageCaps={imageCaps}
                    imageSizeClamped={imageSizeClamped}
                    resolvedImageSize={resolvedImageSize}
                    svgUnsupportedInEdit={svgUnsupportedInEdit}
                    editBlocked={editBlocked}
                    generateDisabled={generateDisabled}
                    activeEndpointId={activeEndpointId}
                    onOpenPromptPlaza={() => setShowPromptPlaza(true)}
                    onGenerate={runGenerate}
                    onCancelGenerate={cancelGenerate}
                  />
                )}
                {tab === "gallery" && (
                  <GalleryScreen
                    results={results}
                    hydrated={hydrated}
                    onOpen={setSelected}
                    onEdit={editAgain}
                    onClear={clearHistory}
                  />
                )}
                {tab === "profile" && (
                  <ProfileScreen
                    endpoints={endpoints}
                    activeEndpointId={activeEndpointId}
                    fetchingEndpointId={fetchingEndpointId}
                    connected={connected}
                    imageConfigured={imageConfigured}
                    configuredCount={configuredCount}
                    resultsCount={results.length}
                    checkHealth={checkHealth}
                    activateEndpoint={activateEndpoint}
                    updateEndpoint={updateEndpoint}
                    fetchModels={fetchModels}
                    toggleFetchedModel={toggleFetchedModel}
                    applyProtocol={applyProtocol}
                    expandedEndpointId={expandedEndpointId}
                    setExpandedEndpointId={setExpandedEndpointId}
                    festivalTheme={festivalTheme}
                    onToggleFestivalTheme={() =>
                      setFestivalTheme((prev) => !prev)
                    }
                  />
                )}
              </View>
            </ScrollView>
            {!showGenerationPage && (
              <TabBar
                tab={tab}
                onChange={setTab}
                pageLeft={pageLeft}
                pageWidth={pageWidth}
              />
            )}
            <ImagePreviewModal
              item={selected}
              onClose={() => setSelected(null)}
              onSave={saveToAlbum}
              onCopy={copyPrompt}
              onEdit={editAgain}
            />
            <PromptPlazaModal
              visible={showPromptPlaza}
              onClose={() => setShowPromptPlaza(false)}
              onPick={applyPromptPreset}
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </ThemeContext.Provider>
  );
}

const makeStyles = (t: ThemePalette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    flex: { flex: 1 },
    bg: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: t.bg,
      overflow: "hidden",
    },
    orb: { position: "absolute", width: 520, height: 520, borderRadius: 260 },
    orbA: { left: -210, top: -240 },
    orbB: { right: -230, top: 40 },
    orbC: { left: -160, bottom: -180 },
    veil: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(255,255,255,.30)",
    },
    content: {
      paddingTop: 10,
      paddingHorizontal: 20,
      paddingBottom: 230,
      alignItems: "center",
    },
    pageFrame: { alignSelf: "center" },
    top: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      marginBottom: 10,
    },
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    brandCopy: { flex: 1, minWidth: 0 },
    brandTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    brand: {
      color: t.ink,
      fontSize: 21,
      lineHeight: 27,
      fontWeight: "900",
      letterSpacing: 0,
    },
    brandBadge: {
      borderRadius: 8,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: "rgba(246,220,158,.55)",
      paddingHorizontal: 7,
      paddingVertical: 3,
      marginTop: 2,
    },
    brandBadgeText: {
      color: "#FFF4DC",
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1,
    },
    brandSub: { color: t.muted, fontSize: 12, fontWeight: "700", marginTop: 3 },
    pill: {
      backgroundColor: t.pillBg,
      borderWidth: 1,
      borderColor: t.pillBorder,
      height: 32,
      borderRadius: 999,
      paddingHorizontal: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    dot: { width: 7, height: 7, borderRadius: 99 },
    dotOk: { backgroundColor: t.green },
    dotOff: {
      backgroundColor: t.festival ? "rgba(58,31,22,.30)" : "rgba(15,23,41,.30)",
    },
    pillText: { color: t.pillText, fontSize: 11, fontWeight: "900" },
  });
