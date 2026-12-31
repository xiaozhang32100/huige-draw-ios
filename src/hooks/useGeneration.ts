import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  DirectApiConfig,
  editImage,
  formatExtension,
  formatLabel,
  generateImage,
  GenerateResult,
  ImageFormat,
  nearestAspectRatio,
  RefImage,
} from "../lib/api";
import { deleteResultFiles, makeId, makeUploadableRef } from "../lib/app-utils";
import { friendlyErrorMessage } from "../lib/errors";
import { persistImage } from "../lib/image-store";
import type { Mode } from "../types";

type UseGenerationParams = {
  imageConfig: DirectApiConfig;
  imageApiKey: string;
  /** 当前模型实际支持的输出格式（不支持的已收敛为 png） */
  effectiveFormat: ImageFormat;
  /** 模型是否支持多种输出格式：仅多格式模型才提示"实际格式与所选不一致" */
  formatSelectable: boolean;
  mode: Mode;
  setMode: (mode: Mode) => void;
  /** 已 trim 的用户提示词 */
  prompt: string;
  size: string;
  resolution: string;
  imageQuality: string;
  gifFrames: number;
  gifFrameMs: number;
  addResult: (item: GenerateResult) => void;
  /** 生成并落盘成功后的回调（用于打开预览弹窗） */
  onSaved: (item: GenerateResult) => void;
  /** 生成开始时回调（用于把标签页切回创作页） */
  onStart?: () => void;
};

/**
 * 生图 / 改图任务：参考图选择、请求、进度条、取消、落盘与结果入库。
 * 组件卸载时会中止进行中的请求并清理进度定时器。
 */
export function useGeneration(params: UseGenerationParams) {
  const {
    imageConfig,
    imageApiKey,
    effectiveFormat,
    formatSelectable,
    mode,
    setMode,
    prompt,
    size,
    resolution,
    imageQuality,
    gifFrames,
    gifFrameMs,
    addResult,
    onSaved,
    onStart,
  } = params;

  const [refs, setRefs] = useState<RefImage[]>([]);
  // 「原图」尺寸：按第一张参考图的宽高匹配到接口支持的最接近比例；
  // 文生图没有参考图时回退 1:1。像素仍由清晰度档位决定。
  const firstRef = refs[0];
  const resolvedSize = useMemo(() => {
    if (size !== "auto") return size;
    if (mode === "edit" && firstRef?.width && firstRef?.height) {
      return nearestAspectRatio(firstRef.width, firstRef.height);
    }
    return "1:1";
  }, [size, mode, firstRef]);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showGenerationPage, setShowGenerationPage] = useState(false);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const generateAbortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      if (progressTimer.current) clearInterval(progressTimer.current);
      generateAbortRef.current?.abort();
    },
    [],
  );

  function startProgress(label: string) {
    startedAtRef.current = Date.now();
    setElapsedSeconds(0);
    setProgress(0.08);
    setProgressText(label);
    if (progressTimer.current) clearInterval(progressTimer.current);
    progressTimer.current = setInterval(() => {
      setProgress((p) =>
        Math.min(0.92, p + (p < 0.45 ? 0.06 : p < 0.75 ? 0.025 : 0.01)),
      );
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 900);
  }

  function stopProgress(label = "") {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
    setProgress(0);
    setProgressText(label);
    setElapsedSeconds(0);
  }

  function finishProgress(label: string) {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
    setProgressText(label);
    setProgress(1);
  }

  async function pickImages() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted)
        return Alert.alert("需要相册权限", "请选择参考图用于图像编辑。");
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.92,
      });
      if (r.canceled) return;
      const next = [...refs];
      for (const asset of r.assets) {
        if (next.length >= 4) break;
        if (asset.uri) next.push(await makeUploadableRef(asset, next.length));
      }
      setRefs(next);
      if (next.length) {
        setMode("edit");
      }
    } catch (e) {
      // 相册读取/图片压缩失败时给出中文提示，避免抛出系统英文错误。
      Alert.alert("读取参考图失败", friendlyErrorMessage(e));
    }
  }

  function cancelGenerate() {
    if (!generating) return;
    // 先立即退出生成页并恢复可操作状态，给用户明确反馈；
    // 后台请求同时 abort，返回后由 runGenerate 的取消检查丢弃结果。
    generateAbortRef.current?.abort();
    stopProgress("");
    setShowGenerationPage(false);
    setGenerating(false);
  }

  async function runGenerate() {
    if (!imageApiKey.trim())
      return Alert.alert("缺少生图 API Key", "请先在设置里填写生图 API Key。");
    if (!prompt.trim()) return Alert.alert("先输入提示词");
    if (mode === "edit" && !refs.length)
      return Alert.alert(
        "缺少参考图",
        '以图改图必须先上传参考图。请先点"上传参考图"，或切回"文生图"。',
      );
    if (effectiveFormat === "svg" && mode === "edit")
      return Alert.alert(
        "SVG 仅支持文生图",
        "以图改图不能输出 SVG 矢量图。请切回「文生图」，或把格式改为 PNG / GIF。",
      );
    // 上一次任务若仍挂着（异常退出等），先 abort 释放连接，避免多条悬挂请求占满连接池。
    if (generateAbortRef.current && !generateAbortRef.current.signal.aborted) {
      generateAbortRef.current.abort();
    }
    const controller = new AbortController();
    generateAbortRef.current = controller;
    const cancelled = () => controller.signal.aborted;
    const abortTask = () => {
      stopProgress("");
      setShowGenerationPage(false);
    };
    setShowGenerationPage(true);
    onStart?.();
    setGenerating(true);
    startProgress(mode === "edit" ? "正在以图改图" : "正在生成图片");
    try {
      const started = Date.now();
      // 格式与 GIF 参数随请求一起下发；非 2.6 模型会在 api 层自动忽略。
      const formatPayload = {
        format: effectiveFormat,
        frameCount: gifFrames,
        frameDurationMs: gifFrameMs,
      };
      const raw =
        mode === "edit"
          ? await editImage(imageConfig, {
              prompt,
              size: resolvedSize,
              resolution,
              quality: imageQuality,
              images: refs,
              signal: controller.signal,
              ...formatPayload,
            })
          : await generateImage(imageConfig, {
              prompt,
              size: resolvedSize,
              resolution,
              quality: imageQuality,
              signal: controller.signal,
              ...formatPayload,
            });
      // 取消可能发生在请求返回的瞬间：已取消就丢弃结果，不落盘、不入库、不弹窗。
      if (cancelled()) {
        abortTask();
        return;
      }
      const item: GenerateResult = {
        ...raw,
        id: makeId(),
        prompt,
        elapsed: Math.round((Date.now() - started) / 1000),
        createdAt: Date.now(),
      };
      let saved: GenerateResult = item;
      try {
        saved = await persistImage(item);
      } catch (saveError) {
        if (cancelled()) {
          abortTask();
          return;
        }
        Alert.alert(
          "生成成功，但本地保存失败",
          friendlyErrorMessage(saveError),
        );
      }
      if (cancelled()) {
        // 落盘期间被取消：删除刚写入的本地文件，避免留下无主文件。
        await deleteResultFiles([saved]);
        abortTask();
        return;
      }
      addResult(saved);
      finishProgress("生成完成");
      stopProgress("");
      setShowGenerationPage(false);
      onSaved(saved);
      // 接口可能静默忽略 output_format（请求 GIF/SVG 却返回 PNG），
      // 保存时已按真实内容校正扩展名，这里明确告知用户，避免"以为拿到了动图"。
      // 只有支持多格式的模型才提示：单格式模型（如香蕉）返回 PNG/JPG 都属正常，
      // 否则每次生图都会误报"格式已校正"。
      const actualFormat = saved.format || effectiveFormat;
      if (formatSelectable && actualFormat !== effectiveFormat) {
        Alert.alert(
          "实际输出格式已校正",
          `接口实际返回的是 ${formatLabel(actualFormat)}，不是所选的 ${formatLabel(effectiveFormat)}（可能是当前接口未开通该格式）。已按 ${formatLabel(actualFormat)} 保存为 .${formatExtension(actualFormat)} 文件。`,
        );
      }
      const notice = saved.notice;
      if (notice) {
        // 多图降级为单图时提示用户；延迟一点避开预览弹窗的过渡动画。
        setTimeout(() => Alert.alert("参考图已降级", notice), 500);
      }
    } catch (e) {
      stopProgress();
      setShowGenerationPage(false);
      if (
        /已取消生成/.test(String((e as { message?: unknown })?.message || e))
      ) {
        setProgressText("");
      } else if (!cancelled()) {
        // 慢失败 / 超时不自动重试（避免重复扣额度），由用户决定是否重试。
        Alert.alert("生成失败", friendlyErrorMessage(e), [
          { text: "关闭", style: "cancel" },
          { text: "重试", onPress: () => void runGenerate() },
        ]);
      }
    } finally {
      if (generateAbortRef.current === controller) {
        generateAbortRef.current = null;
        setGenerating(false);
      }
    }
  }

  return {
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
  };
}
