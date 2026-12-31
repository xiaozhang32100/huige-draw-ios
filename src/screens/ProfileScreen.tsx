import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  IMAGE_MODEL_PRESETS,
  imageModelChipLabel,
  ImageProtocol,
  inferImageProtocol,
} from "../lib/api";
import {
  DEFAULT_IMAGE_API_BASE,
  DEFAULT_IMAGE_API_KEY,
  DEFAULT_IMAGE_MODEL_OPTIONS,
  DEFAULT_IMAGE_MODEL_VALUE,
} from "../config";
import type { ImageEndpoint } from "../types";
import { useTheme, useThemedStyles } from "../theme";
import type { ThemePalette } from "../theme";

type ProfileScreenProps = {
  endpoints: ImageEndpoint[];
  activeEndpointId: string;
  fetchingEndpointId: string | null;
  connected: string;
  imageConfigured: boolean;
  configuredCount: number;
  resultsCount: number;
  checkHealth: () => void;
  activateEndpoint: (id: string) => void;
  updateEndpoint: (id: string, patch: Partial<ImageEndpoint>) => void;
  fetchModels: (endpointId: string) => void;
  toggleFetchedModel: (endpointId: string, id: string) => void;
  applyProtocol: (endpointId: string, next: ImageProtocol) => void;
  expandedEndpointId: string | null;
  setExpandedEndpointId: (id: string | null) => void;
  /** 新春主题开关当前状态 */
  festivalTheme: boolean;
  onToggleFestivalTheme: () => void;
};

/** 设置页：我的配置（3 个生图接口的 Base / Key / 模型 / 协议）、连接测试与主题开关。 */
export function ProfileScreen(props: ProfileScreenProps) {
  const {
    endpoints,
    activeEndpointId,
    fetchingEndpointId,
    connected,
    imageConfigured,
    configuredCount,
    resultsCount,
    checkHealth,
    activateEndpoint,
    updateEndpoint,
    fetchModels,
    toggleFetchedModel,
    applyProtocol,
    expandedEndpointId,
    setExpandedEndpointId,
    festivalTheme,
    onToggleFestivalTheme,
  } = props;
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.settingsCard}>
      <View style={styles.specular} pointerEvents="none" />
      <View style={styles.configHero}>
        {t.festival && (
          <LinearGradient
            colors={["rgba(246,205,122,.26)", "rgba(246,205,122,0)"]}
            start={{ x: 0.8, y: 0 }}
            end={{ x: 0.1, y: 1 }}
            style={styles.heroAura}
            pointerEvents="none"
          />
        )}
        <View style={styles.rowText}>
          <Text style={styles.configKicker}>MY CONFIG</Text>
          <Text style={styles.configTitle}>我的配置</Text>
          <Text style={styles.configSub}>
            {connected ||
              (imageConfigured
                ? "尚未测试连接，点「测试连接」验证"
                : "请填写 API Key 后测试连接")}
          </Text>
        </View>
      </View>
      <>
        <View style={styles.configStats}>
          <View style={styles.profileStat}>
            <Text style={styles.profileStatNum}>{resultsCount}</Text>
            <Text style={styles.profileStatLabel}>作品</Text>
          </View>
          <View style={styles.profileStat}>
            <Text style={styles.profileStatNum}>
              {imageConfigured ? "已连" : "待配"}
            </Text>
            <Text style={styles.profileStatLabel}>生图</Text>
          </View>
          <View style={styles.profileStat}>
            <Text style={styles.profileStatNum}>{configuredCount}/3</Text>
            <Text style={styles.profileStatLabel}>接口</Text>
          </View>
        </View>
        <View style={styles.configToolbar}>
          <Pressable
            style={({ pressed }) => [
              styles.statusAction,
              pressed && styles.pressed,
            ]}
            onPress={checkHealth}
          >
            <LinearGradient
              colors={t.accentGradient}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.95, y: 1 }}
              style={styles.statusActionFill}
              pointerEvents="none"
            />
            <Text style={styles.statusActionText}>测试连接</Text>
          </Pressable>
        </View>
        <View style={styles.festivalRow}>
          <View style={styles.festivalCopy}>
            <Text style={styles.festivalTitle}>✦ 新春主题</Text>
            <Text style={styles.festivalSub}>
              红金界面与灯笼装饰，节后自动关闭
            </Text>
          </View>
          <Pressable
            style={styles.switchTrack}
            onPress={onToggleFestivalTheme}
            accessibilityRole="switch"
            accessibilityState={{ checked: festivalTheme }}
            accessibilityLabel="新春主题"
            hitSlop={8}
          >
            {festivalTheme && (
              <LinearGradient
                colors={t.accentGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.switchFill}
                pointerEvents="none"
              />
            )}
            <View
              style={[
                styles.switchKnob,
                festivalTheme ? styles.switchKnobOn : styles.switchKnobOff,
              ]}
            />
          </Pressable>
        </View>
        {endpoints.map((ep, idx) => {
          const isActive = ep.id === activeEndpointId;
          const isExpanded = expandedEndpointId === ep.id;
          const epConfigured =
            !!ep.apiBase.trim() && !!ep.apiKey.trim() && !!ep.imageModel.trim();
          const maskedKey = ep.apiKey
            ? `${ep.apiKey.slice(0, 6)}****${ep.apiKey.slice(-4)}`
            : "未填写";
          const epSummary = epConfigured
            ? `${ep.apiBase.replace(/^https?:\/\//, "")} · ${ep.imageModel} · ${maskedKey}`
            : "文生图 / 以图改图，待配置";
          const isFetching = fetchingEndpointId === ep.id;
          return (
            <View
              key={ep.id}
              style={[
                styles.endpointBlock,
                isActive && styles.endpointBlockActive,
              ]}
            >
              <View style={styles.settingsRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.rowText,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    setExpandedEndpointId(isExpanded ? null : ep.id)
                  }
                >
                  <Text style={styles.rowTitle}>生图接口 {idx + 1}</Text>
                  <Text style={styles.rowSub}>{epSummary}</Text>
                </Pressable>
                <View style={styles.endpointActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.startBtn,
                      isActive && styles.startBtnActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => activateEndpoint(ep.id)}
                    disabled={isActive}
                  >
                    <Text
                      style={[
                        styles.startBtnText,
                        isActive && styles.startBtnTextActive,
                      ]}
                    >
                      {isActive ? "已启动" : "启动"}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.endpointEditBtn,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      setExpandedEndpointId(isExpanded ? null : ep.id)
                    }
                  >
                    <Text style={styles.editText}>
                      {isExpanded ? "收起" : "编辑"}
                    </Text>
                  </Pressable>
                </View>
              </View>
              {isExpanded && (
                <View style={styles.settingsBody}>
                  <View style={styles.presets}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.preset,
                        pressed && styles.pressed,
                      ]}
                      onPress={() =>
                        updateEndpoint(ep.id, {
                          apiBase: DEFAULT_IMAGE_API_BASE,
                          apiKey: DEFAULT_IMAGE_API_KEY,
                          imageModel: DEFAULT_IMAGE_MODEL_VALUE,
                          protocol: inferImageProtocol(
                            DEFAULT_IMAGE_MODEL_VALUE,
                          ),
                          modelOptions: DEFAULT_IMAGE_MODEL_OPTIONS,
                          fetchedModels: [],
                        })
                      }
                    >
                      <Text style={styles.presetText}>BeeHears</Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.preset,
                        pressed && styles.pressed,
                      ]}
                      onPress={() =>
                        updateEndpoint(ep.id, {
                          apiBase: "https://api.sharehub.club",
                        })
                      }
                    >
                      <Text style={styles.presetText}>ShareHub</Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.preset,
                        pressed && styles.pressed,
                      ]}
                      onPress={() =>
                        updateEndpoint(ep.id, {
                          apiBase: "https://pucoding.com",
                        })
                      }
                    >
                      <Text style={styles.presetText}>PuCoding</Text>
                    </Pressable>
                  </View>
                  <View style={styles.field}>
                    <Text style={styles.fieldLabel}>Base</Text>
                    <TextInput
                      style={styles.fieldInput}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={ep.apiBase}
                      onChangeText={(v) =>
                        updateEndpoint(ep.id, { apiBase: v })
                      }
                    />
                  </View>
                  <View style={styles.field}>
                    <Text style={styles.fieldLabel}>Key</Text>
                    <TextInput
                      style={styles.fieldInput}
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry
                      value={ep.apiKey}
                      onChangeText={(v) => updateEndpoint(ep.id, { apiKey: v })}
                    />
                  </View>
                  <View style={styles.field}>
                    <Text style={styles.fieldLabel}>Model</Text>
                    <TextInput
                      style={styles.fieldInput}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={ep.imageModel}
                      onChangeText={(v) =>
                        updateEndpoint(ep.id, { imageModel: v })
                      }
                    />
                  </View>
                  <View style={styles.presets}>
                    {IMAGE_MODEL_PRESETS.map((m) => {
                      const active = ep.imageModel === m.id;
                      return (
                        <Pressable
                          key={m.id}
                          style={({ pressed }) => [
                            styles.preset,
                            active && styles.presetActive,
                            pressed && styles.pressed,
                          ]}
                          onPress={() =>
                            updateEndpoint(ep.id, {
                              imageModel: m.id,
                              protocol: inferImageProtocol(m.id),
                            })
                          }
                        >
                          <Text
                            style={[
                              styles.presetText,
                              active && styles.presetTextActive,
                            ]}
                          >
                            {m.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.presets}>
                    {(["openai", "gemini"] as ImageProtocol[]).map((p) => {
                      const active = ep.protocol === p;
                      return (
                        <Pressable
                          key={p}
                          style={({ pressed }) => [
                            styles.preset,
                            active && styles.presetActive,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => applyProtocol(ep.id, p)}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              active && styles.presetTextActive,
                            ]}
                          >
                            {p === "openai"
                              ? "OpenAI/Grok 协议"
                              : "Gemini 协议"}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.fetchModelsRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.fetchModelsBtn,
                        isFetching && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => fetchModels(ep.id)}
                      disabled={isFetching}
                    >
                      <Text style={styles.fetchModelsText}>
                        {isFetching ? "拉取中…" : "拉取模型"}
                      </Text>
                    </Pressable>
                    <Text style={styles.fetchModelsHint}>
                      按当前协议从接口获取可用生图模型
                    </Text>
                  </View>
                  {ep.fetchedModels.length > 0 && (
                    <View style={styles.modelPickList}>
                      <Text style={styles.modelPickTitle}>
                        勾选需要出现在创作工具里的模型
                      </Text>
                      <View>
                        {ep.fetchedModels.map((id) => {
                          const checked = ep.modelOptions.some(
                            (m) => m.id === id,
                          );
                          return (
                            <Pressable
                              key={id}
                              style={({ pressed }) => [
                                styles.modelPickItem,
                                pressed && styles.pressed,
                              ]}
                              onPress={() => toggleFetchedModel(ep.id, id)}
                            >
                              <Ionicons
                                name={checked ? "checkbox" : "square-outline"}
                                size={18}
                                color={checked ? t.accent : t.muted}
                              />
                              <Text
                                style={styles.modelPickId}
                                numberOfLines={2}
                              >
                                {id}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator
                    contentContainerStyle={styles.modelPresetRow}
                    style={styles.modelPresetScroll}
                  >
                    {ep.modelOptions.map((m) => {
                      const active = ep.imageModel === m.id;
                      return (
                        <Pressable
                          key={m.id}
                          style={({ pressed }) => [
                            styles.preset,
                            active && styles.presetActive,
                            pressed && styles.pressed,
                          ]}
                          onPress={() =>
                            updateEndpoint(ep.id, {
                              imageModel: m.id,
                              protocol: m.protocol,
                            })
                          }
                        >
                          <Text
                            style={[
                              styles.presetText,
                              active && styles.presetTextActive,
                            ]}
                          >
                            {imageModelChipLabel(m.id)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>
          );
        })}
      </>
    </View>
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
    fetchModelsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 10,
    },
    fetchModelsBtn: {
      height: 36,
      borderRadius: 999,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentStrong,
      borderWidth: 1,
      borderColor: t.festival ? "rgba(246,220,158,.58)" : t.accentStrong,
    },
    fetchModelsText: { color: t.onAccent, fontSize: 12, fontWeight: "900" },
    fetchModelsHint: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "700",
      flex: 1,
    },
    modelPickList: {
      marginTop: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.hairSoft,
      backgroundColor: t.boxBg,
      padding: 10,
    },
    modelPickTitle: {
      color: t.ink,
      fontSize: 12,
      fontWeight: "900",
      marginBottom: 8,
    },
    modelPickItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 7,
    },
    modelPickId: { color: t.ink, fontSize: 12, fontWeight: "700", flex: 1 },
    disabled: { opacity: 0.48 },
    profileStat: {
      flex: 1,
      minHeight: 58,
      borderRadius: 14,
      backgroundColor: t.statBg,
      borderWidth: 1,
      borderColor: t.statBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    profileStatNum: { color: t.ink, fontSize: 15, fontWeight: "900" },
    profileStatLabel: {
      color: t.muted,
      fontSize: 10,
      fontWeight: "700",
      marginTop: 3,
    },
    statusAction: {
      backgroundColor: t.accentSolid,
      height: 36,
      borderRadius: 18,
      paddingHorizontal: 15,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.accentGradientBorder,
      shadowColor: t.festival ? "#B71C1C" : t.shadow,
      shadowOpacity: t.festival ? 0.24 : 0,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: t.festival ? 4 : 0,
    },
    statusActionFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 18,
    },
    statusActionText: { color: t.onAccent, fontSize: 12, fontWeight: "900" },
    settingsCard: {
      backgroundColor: t.cardBg,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 22,
      overflow: "hidden",
      padding: 0,
      shadowColor: t.shadow,
      shadowOpacity: t.festival ? 0.1 : 0,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: t.festival ? 5 : 0,
    },
    configHero: {
      minHeight: 96,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
      overflow: "hidden",
      position: "relative",
    },
    heroAura: {
      position: "absolute",
      width: 150,
      height: 150,
      borderRadius: 75,
      right: -40,
      top: -50,
    },
    configKicker: {
      color: t.accent,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: t.festival ? 1.2 : 0,
      marginBottom: 5,
    },
    configTitle: { color: t.ink, fontSize: 20, fontWeight: "900" },
    configSub: {
      color: t.muted,
      fontSize: 11,
      lineHeight: 17,
      fontWeight: "700",
      marginTop: 5,
      maxWidth: 210,
    },
    configStats: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
    },
    configToolbar: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
    },
    festivalRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
      backgroundColor: t.festival
        ? "rgba(255,246,230,.62)"
        : "rgba(255,255,255,.35)",
    },
    festivalCopy: { flex: 1, minWidth: 0 },
    festivalTitle: { color: t.ink, fontSize: 14, fontWeight: "900" },
    festivalSub: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "700",
      marginTop: 4,
      lineHeight: 16,
    },
    switchTrack: {
      width: 48,
      height: 28,
      borderRadius: 999,
      backgroundColor: t.festival ? "rgba(58,31,22,.18)" : "rgba(15,23,41,.16)",
      borderWidth: 1.5,
      borderColor: "transparent",
      overflow: "hidden",
      flexShrink: 0,
      justifyContent: "center",
    },
    switchFill: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 999,
    },
    switchKnob: {
      position: "absolute",
      width: 21,
      height: 21,
      borderRadius: 11,
      backgroundColor: "#FFF9EC",
      top: 2,
      shadowColor: "#5A1E0A",
      shadowOpacity: 0.25,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 2 },
      elevation: 3,
    },
    switchKnobOn: { right: 2 },
    switchKnobOff: { left: 2, backgroundColor: "#FFFFFF" },
    settingsRow: {
      minHeight: 74,
      paddingHorizontal: 16,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.dividerStrong,
    },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { color: t.ink, fontSize: 14, fontWeight: "900" },
    rowSub: {
      color: t.muted,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 4,
      maxWidth: "100%",
      lineHeight: 16,
    },
    editText: { color: t.accent, fontSize: 12, fontWeight: "900" },
    pressed: { opacity: 0.72 },
    endpointBlock: { backgroundColor: "transparent" },
    endpointBlockActive: { backgroundColor: t.rowActiveBg },
    endpointActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flexShrink: 0,
    },
    startBtn: {
      minWidth: 58,
      height: 32,
      borderRadius: 999,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentSoft,
      borderWidth: 1,
      borderColor: t.accentBorder,
      overflow: "hidden",
    },
    startBtnActive: {
      backgroundColor: t.accentStrong,
      borderColor: t.festival ? "rgba(246,220,158,.58)" : t.accentStrong,
    },
    startBtnText: { color: t.accent, fontSize: 12, fontWeight: "900" },
    startBtnTextActive: { color: t.onAccent },
    endpointEditBtn: {
      paddingHorizontal: 2,
      paddingVertical: 6,
    },
    settingsBody: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: t.dividerStrong,
    },
    presets: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 4 },
    modelPresetScroll: { marginTop: 12, marginBottom: 4, maxWidth: "100%" },
    modelPresetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingRight: 20,
    },
    preset: {
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 7,
      backgroundColor: t.chipBg,
      borderWidth: 1,
      borderColor: t.chipBorder,
    },
    presetActive: {
      backgroundColor: t.chipActiveBg,
      borderColor: t.chipActiveBorder,
    },
    presetText: { color: t.ink, fontSize: 12, fontWeight: "900" },
    presetTextActive: { color: t.accent, fontSize: 12, fontWeight: "900" },
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      marginTop: 10,
    },
    fieldLabel: { width: 44, color: t.muted, fontSize: 12, fontWeight: "900" },
    fieldInput: {
      flex: 1,
      minHeight: 42,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.inputBorder,
      backgroundColor: t.inputBg,
      paddingHorizontal: 11,
      color: t.ink,
      fontSize: 14,
    },
  });
