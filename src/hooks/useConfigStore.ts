import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  clampGifFrames,
  clampGifFrameMs,
  DEFAULT_IMAGE_QUALITY,
  DirectApiConfig,
  fetchImageModels,
  health,
  IMAGE_FORMAT_OPTIONS,
  IMAGE_QUALITY_OPTIONS,
  ImageFormat,
  ImageProtocol,
  inferImageProtocol,
} from "../lib/api";
import { friendlyErrorMessage } from "../lib/errors";
import { localizeError } from "../lib/messages";
import {
  readSecureKey,
  SECURE_AVAILABLE,
  writeSecureKey,
} from "../lib/secure-store";
import { nonEmpty, shouldReplaceOldDefaultBase } from "../lib/app-utils";
import {
  CONFIG_KEY,
  createDefaultEndpoint,
  DEFAULT_IMAGE_API_BASE,
  DEFAULT_IMAGE_MODEL_OPTIONS,
  DEFAULT_IMAGE_MODEL_VALUE,
  DEFAULT_TEXT_API_BASE,
  ENDPOINT_IDS,
  endpointLabel,
  isFestivalSeason,
  LEGACY_CONFIG_KEY,
  normalizeModelOptions,
  SECURE_ENDPOINT_KEYS,
  SECURE_TEXT_KEY,
} from "../config";
import type { ImageEndpoint, SavedConfig } from "../types";

/**
 * 3 个生图接口的配置状态、Keychain / AsyncStorage 持久化与水合。
 *
 * 关键约束：
 * - Keychain 读取必须三态区分（见 lib/secure-store.ts），未确认可读前绝不回写；
 * - 旧版「生图接口 + 文本接口」单槽位存档自动迁移到第 1 / 第 2 个生图接口；
 * - 水合完成（hydrated）之前不落盘，避免把空状态覆盖掉已有配置。
 */
export function useConfigStore() {
  const [hydrated, setHydrated] = useState(false);
  const [endpoints, setEndpoints] = useState<ImageEndpoint[]>(() =>
    ENDPOINT_IDS.map((id) => createDefaultEndpoint(id)),
  );
  const [activeEndpointId, setActiveEndpointId] = useState<string>(
    ENDPOINT_IDS[0],
  );
  const [fetchingEndpointId, setFetchingEndpointId] = useState<string | null>(
    null,
  );
  const [imageQuality, setImageQuality] = useState<string>(
    DEFAULT_IMAGE_QUALITY,
  );
  const [imageFormat, setImageFormat] = useState<ImageFormat>("png");
  const [gifFrames, setGifFrames] = useState(9);
  const [gifFrameMs, setGifFrameMs] = useState(200);
  // 新春主题：季节窗口内默认开启，用户手动开关后以存档为准；过完元宵自动关闭。
  const [festivalTheme, setFestivalTheme] = useState<boolean>(() =>
    isFestivalSeason(),
  );
  // 连接状态只对当前启动接口的最新配置有效：换接口或改配置后清空，避免显示过期结果。
  const [connected, setConnected] = useState("");
  // Keychain 是否已成功读取过：未确认前不回写，避免把已有凭证覆盖成空。
  const secureReadyRef = useRef(false);

  // 当前启动的接口是唯一生效的配置源：创作页、测试连接、拉取模型都读这里。
  const activeEndpoint =
    endpoints.find((ep) => ep.id === activeEndpointId) ?? endpoints[0];
  const imageApiBase = activeEndpoint.apiBase;
  const imageApiKey = activeEndpoint.apiKey;
  const imageModel = activeEndpoint.imageModel;
  const imageProtocol = activeEndpoint.protocol;
  const imageModelOptions = activeEndpoint.modelOptions;
  const imageConfig: DirectApiConfig = useMemo(
    () => ({
      apiBase: imageApiBase,
      apiKey: imageApiKey,
      imageModel,
      imageProtocol,
    }),
    [imageApiBase, imageApiKey, imageModel, imageProtocol],
  );
  const imageConfigured =
    !!imageApiBase.trim() && !!imageApiKey.trim() && !!imageModel.trim();
  const configuredCount = endpoints.filter(
    (ep) => !!ep.apiBase.trim() && !!ep.apiKey.trim() && !!ep.imageModel.trim(),
  ).length;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // 先读 Keychain：ok=false 表示读取异常，此时不能回写，否则会误删凭证。
        // 3 个生图接口各占一个 Keychain 键；旧版文本接口的 Key 单独读出来做迁移。
        const secureReads = await Promise.all(
          SECURE_ENDPOINT_KEYS.map((key) => readSecureKey(key)),
        );
        const legacyTextSecure = await readSecureKey(SECURE_TEXT_KEY);
        // 所有槽位都可读才允许后续写回；首次安装时 ok 仍为 true（值只是 null），
        // 这样 Key 才能正常落进 Keychain。
        secureReadyRef.current = secureReads.every((r) => r.ok);
        const secureKeys = secureReads.map((r) => nonEmpty(r.value));
        const legacyTextKeychain = nonEmpty(legacyTextSecure.value);
        const saved =
          (await AsyncStorage.getItem(CONFIG_KEY)) ||
          (await AsyncStorage.getItem(LEGACY_CONFIG_KEY));
        // 配置 JSON 损坏时不能让它抛出去：一旦跳过整段水合，imageApiKey 会保持空串，
        // 随后的持久化会把 Keychain 里的 Key 当成"用户清空"直接删掉。
        // 这里降级为"当作没有配置存档"，凭证仍可从 Keychain 读回。
        let parsedConfig: SavedConfig | null = null;
        if (saved) {
          try {
            parsedConfig = JSON.parse(saved) as SavedConfig;
          } catch {
            parsedConfig = null;
          }
        }
        if (parsedConfig && alive) {
          const c = parsedConfig;
          const legacyBase = nonEmpty(c.apiBase);
          const legacyKey = nonEmpty(c.apiKey);
          const legacyImageBase = nonEmpty(c.imageApiBase) || legacyBase;
          const legacyImageKey =
            secureKeys[0] || nonEmpty(c.imageApiKey) || legacyKey;
          const legacyTextBase = nonEmpty(c.textApiBase) || legacyBase;
          const plainKeys = c.endpointKeys || {};
          const savedEndpoints = Array.isArray(c.endpoints) ? c.endpoints : [];
          const hasEndpointArchive = savedEndpoints.length > 0;
          // 旧版文本接口的 Key 只在「尚无新版接口存档」时参与迁移，
          // 否则用户清空第 2 个接口的 Key 后会被旧 Key 复活。
          const legacyTextKey = hasEndpointArchive
            ? secureKeys[1] || nonEmpty(plainKeys["ep-2"])
            : secureKeys[1] ||
              legacyTextKeychain ||
              nonEmpty(c.textApiKey) ||
              legacyKey;
          // 旧存档默认模型 gpt-image-2 自动迁移到当前默认模型；
          // 用户自定义过的其它模型名保持不动，预设里仍可一键切回旧版。
          const legacyModel =
            c.imageModel && c.imageModel !== "gpt-image-2"
              ? c.imageModel
              : DEFAULT_IMAGE_MODEL_VALUE;
          const nextEndpoints: ImageEndpoint[] = ENDPOINT_IDS.map((id, i) => {
            const raw = savedEndpoints.find((e) => e?.id === id) || null;
            // 旧版「文本接口」迁移到第 2 个生图接口：沿用 Base / Key，模型换成生图默认模型。
            const fallbackBase =
              i === 0
                ? shouldReplaceOldDefaultBase(legacyImageBase, legacyImageKey)
                  ? DEFAULT_IMAGE_API_BASE
                  : legacyImageBase
                : i === 1
                  ? shouldReplaceOldDefaultBase(legacyTextBase, legacyTextKey)
                    ? DEFAULT_TEXT_API_BASE
                    : legacyTextBase
                  : DEFAULT_IMAGE_API_BASE;
            const fallbackKey =
              i === 0 ? legacyImageKey : i === 1 ? legacyTextKey : "";
            const fallbackModel =
              i === 0 ? legacyModel : DEFAULT_IMAGE_MODEL_VALUE;
            if (!raw) {
              return {
                id,
                apiBase: fallbackBase,
                apiKey: fallbackKey,
                imageModel: fallbackModel,
                protocol: inferImageProtocol(fallbackModel),
                modelOptions:
                  i === 0 && Array.isArray(c.imageModels)
                    ? normalizeModelOptions(c.imageModels)
                    : DEFAULT_IMAGE_MODEL_OPTIONS,
                fetchedModels: [],
              };
            }
            const model = nonEmpty(raw.imageModel) || fallbackModel;
            return {
              id,
              apiBase: nonEmpty(raw.apiBase) || fallbackBase,
              apiKey: secureKeys[i] || nonEmpty(plainKeys[id]) || fallbackKey,
              imageModel: model,
              protocol:
                raw.protocol === "gemini" || raw.protocol === "openai"
                  ? raw.protocol
                  : inferImageProtocol(model),
              modelOptions: normalizeModelOptions(raw.modelOptions),
              fetchedModels: [],
            };
          });
          // Keychain 可读但为空（首次安装 / 用户清过数据）时，把存档里的 Key 迁移进去。
          for (let i = 0; i < nextEndpoints.length; i++) {
            if (
              secureReads[i].ok &&
              !secureKeys[i] &&
              nextEndpoints[i].apiKey
            ) {
              await writeSecureKey(
                SECURE_ENDPOINT_KEYS[i],
                nextEndpoints[i].apiKey,
              );
            }
          }
          // 旧文本接口的 Key 已迁移到第 2 个生图接口，清掉旧键避免残留。
          if (
            !hasEndpointArchive &&
            legacyTextSecure.ok &&
            legacyTextKeychain &&
            nextEndpoints[1].apiKey
          ) {
            await writeSecureKey(SECURE_TEXT_KEY, "");
          }
          setEndpoints(nextEndpoints);
          setActiveEndpointId(
            (ENDPOINT_IDS as readonly string[]).includes(
              c.activeEndpointId || "",
            )
              ? (c.activeEndpointId as string)
              : ENDPOINT_IDS[0],
          );
          const savedQuality = (
            IMAGE_QUALITY_OPTIONS as readonly string[]
          ).includes(c.imageQuality || "")
            ? (c.imageQuality as string)
            : DEFAULT_IMAGE_QUALITY;
          setImageQuality(savedQuality);
          const savedFormat = IMAGE_FORMAT_OPTIONS.some(
            (f) => f.key === c.imageFormat,
          )
            ? (c.imageFormat as ImageFormat)
            : "png";
          setImageFormat(savedFormat);
          setGifFrames(clampGifFrames(c.gifFrames));
          setGifFrameMs(clampGifFrameMs(c.gifFrameMs));
          const inSeason = isFestivalSeason();
          setFestivalTheme(
            inSeason &&
              (typeof c.festivalTheme === "boolean" ? c.festivalTheme : true),
          );
        } else if (alive) {
          setFestivalTheme(isFestivalSeason());
          // 没有配置存档但 Keychain 里有凭证（例如用户清过 App 数据）。
          const keys = [
            secureKeys[0],
            secureKeys[1] || legacyTextKeychain,
            secureKeys[2],
          ];
          if (keys.some(Boolean)) {
            setEndpoints((prev) =>
              prev.map((ep, i) => (keys[i] ? { ...ep, apiKey: keys[i] } : ep)),
            );
          }
          if (legacyTextSecure.ok && legacyTextKeychain && keys[1]) {
            await writeSecureKey(SECURE_TEXT_KEY, "");
          }
        }
      } catch (e) {
        console.warn("[hydrate] 恢复本地配置失败", e);
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void (async () => {
      // 凭证优先写 Keychain。secureReadyRef=false 表示挂载时 Keychain 读取异常，
      // 此时不回写：否则会把"读取失败"当成"用户清空了凭证"，反而删掉已有 Key。
      let keychainOk = false;
      if (SECURE_AVAILABLE && secureReadyRef.current) {
        const results = await Promise.all(
          endpoints.map((ep, i) =>
            writeSecureKey(SECURE_ENDPOINT_KEYS[i], ep.apiKey),
          ),
        );
        keychainOk = results.every(Boolean);
      }
      // 兜底：Web，或 Keychain 写入失败（自签安装缺少 keychain 权限时
      // SecItemAdd 返回 -34018）→ 退回 AsyncStorage 明文保存。
      // 没有这条兜底，Keychain 一旦不可用，Key 每次启动都会丢。
      const plainFallback = !SECURE_AVAILABLE || !keychainOk;
      const endpointKeys = endpoints.reduce<Record<string, string>>(
        (acc, ep) => {
          acc[ep.id] = ep.apiKey;
          return acc;
        },
        {},
      );
      await AsyncStorage.setItem(
        CONFIG_KEY,
        JSON.stringify({
          endpoints: endpoints.map((ep) => ({
            id: ep.id,
            apiBase: ep.apiBase,
            imageModel: ep.imageModel,
            protocol: ep.protocol,
            modelOptions: ep.modelOptions,
          })),
          activeEndpointId,
          imageQuality,
          imageFormat,
          gifFrames,
          gifFrameMs,
          festivalTheme,
          ...(plainFallback ? { endpointKeys } : {}),
        }),
      ).catch(() => {});
    })();
  }, [
    hydrated,
    endpoints,
    activeEndpointId,
    imageQuality,
    imageFormat,
    gifFrames,
    gifFrameMs,
    festivalTheme,
  ]);

  const checkHealth = useCallback(async () => {
    if (!imageApiKey.trim()) {
      setConnected("请先填写当前启动接口的生图 API Key");
      return;
    }
    setConnected("测试生图连接中...");
    try {
      const h = await health(imageConfig);
      const label = endpointLabel(activeEndpointId);
      if (h.ok) setConnected(`${label}正常 · ${h.imageModel || imageModel}`);
      else
        setConnected(
          `${label}连接失败: ${localizeError(h.error, "接口无响应")}`,
        );
    } catch (e) {
      setConnected(`生图连接失败: ${friendlyErrorMessage(e)}`);
    }
  }, [imageApiKey, imageConfig, imageModel, activeEndpointId]);

  function updateEndpoint(id: string, patch: Partial<ImageEndpoint>) {
    if (id === activeEndpointId) setConnected("");
    setEndpoints((prev) =>
      prev.map((ep) => (ep.id === id ? { ...ep, ...patch } : ep)),
    );
  }

  function updateActiveEndpoint(patch: Partial<ImageEndpoint>) {
    setConnected("");
    setEndpoints((prev) =>
      prev.map((ep) => (ep.id === activeEndpointId ? { ...ep, ...patch } : ep)),
    );
  }

  // 「启动」按钮：把某个接口设为当前生效接口，生成 / 改图 / 测试连接立即切换过去。
  function activateEndpoint(id: string) {
    if (id === activeEndpointId) return;
    setActiveEndpointId(id);
    setConnected("");
  }

  // 拉取服务端可用生图模型：openai 协议走 /v1/models，gemini 协议走 /v1beta/models。
  // 拉取成功后与内置 GPT 预设合并去重，用户再按需勾选进该接口的 modelOptions。
  async function fetchModels(endpointId: string) {
    const ep = endpoints.find((e) => e.id === endpointId);
    if (!ep) return;
    if (!ep.apiBase.trim() || !ep.apiKey.trim()) {
      return Alert.alert(
        "先配置生图接口",
        "拉取模型需要先填写 Base 地址和 API Key。",
      );
    }
    setFetchingEndpointId(endpointId);
    try {
      const list = await fetchImageModels({
        apiBase: ep.apiBase,
        apiKey: ep.apiKey,
        protocol: ep.protocol,
      });
      updateEndpoint(endpointId, { fetchedModels: list });
      if (!list.length) {
        Alert.alert(
          "未发现生图模型",
          "该接口未返回图像相关模型，可手动切换协议或手动填写模型名。",
        );
      }
    } catch (e) {
      Alert.alert("拉取模型失败", friendlyErrorMessage(e));
    } finally {
      setFetchingEndpointId((cur) => (cur === endpointId ? null : cur));
    }
  }

  function toggleFetchedModel(endpointId: string, id: string) {
    setEndpoints((prev) =>
      prev.map((ep) => {
        if (ep.id !== endpointId) return ep;
        const exists = ep.modelOptions.some((m) => m.id === id);
        if (exists) {
          const next = ep.modelOptions.filter((m) => m.id !== id);
          if (!next.length) return ep;
          return {
            ...ep,
            modelOptions: next,
            ...(ep.imageModel === id
              ? { imageModel: next[0].id, protocol: next[0].protocol }
              : {}),
          };
        }
        // 协议必须按模型名推断。原来直接沿用当前协议，
        // 会导致拉取到的 gemini-*-image 被当成 openai 协议，
        // 编辑请求被发到 /v1/images/edits（多数网关对 Gemini 模型会收图但不看）。
        return {
          ...ep,
          modelOptions: [
            ...ep.modelOptions,
            { id, protocol: inferImageProtocol(id) },
          ],
        };
      }),
    );
  }

  function applyProtocol(endpointId: string, next: ImageProtocol) {
    setEndpoints((prev) =>
      prev.map((ep) =>
        ep.id === endpointId
          ? {
              ...ep,
              protocol: next,
              modelOptions: ep.modelOptions.map((m) =>
                m.id === ep.imageModel ? { ...m, protocol: next } : m,
              ),
              fetchedModels: [],
            }
          : ep,
      ),
    );
  }

  // 选中模型时同步协议状态，保证拉取模型与生成请求走同一协议（作用于当前启动接口）。
  function selectImageModel(id: string) {
    const model = imageModelOptions.find((m) => m.id === id);
    const nextProtocol = model?.protocol ?? inferImageProtocol(id);
    updateActiveEndpoint({ imageModel: id, protocol: nextProtocol });
  }

  return {
    hydrated,
    endpoints,
    activeEndpointId,
    activeEndpoint,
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
    updateActiveEndpoint,
    activateEndpoint,
    fetchModels,
    toggleFetchedModel,
    applyProtocol,
    selectImageModel,
    imageApiBase,
    imageApiKey,
    imageModel,
    imageProtocol,
    imageModelOptions,
    imageConfig,
    imageConfigured,
    configuredCount,
  };
}
