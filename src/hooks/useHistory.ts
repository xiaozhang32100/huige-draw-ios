import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GenerateResult } from "../lib/api";
import {
  deleteResultFiles,
  filterExistingResults,
  migrateCachedResults,
} from "../lib/app-utils";
import { HISTORY_KEY, MAX_HISTORY } from "../config";

/**
 * 作品流（历史记录）：本地列表 + AsyncStorage 持久化 + 对应图片文件生命周期。
 *
 * - 水合完成（historyHydrated）之前不落盘，避免空列表覆盖已有历史；
 * - 超出 MAX_HISTORY 被挤掉的作品、以及清空历史时，同步删除 Documents 下的本地文件。
 */
export function useHistory() {
  const [results, setResults] = useState<GenerateResult[]>([]);
  const [historyHydrated, setHistoryHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const h = await AsyncStorage.getItem(HISTORY_KEY);
        if (h && alive) {
          try {
            const parsed = JSON.parse(h) as unknown;
            if (Array.isArray(parsed)) {
              // 先迁移历史遗留的 cache 路径，再做过期文件过滤。
              const migrated = await migrateCachedResults(
                parsed as GenerateResult[],
              );
              const existing = await filterExistingResults(migrated);
              if (alive) setResults(existing);
            } else {
              console.warn("[hydrate] 历史记录格式异常，已忽略");
            }
          } catch (historyError) {
            // 历史 JSON 损坏不阻断启动，但要留日志便于排查。
            console.warn("[hydrate] 历史记录解析失败，已忽略", historyError);
          }
        }
      } catch (e) {
        console.warn("[hydrate] 读取历史记录失败", e);
      } finally {
        if (alive) setHistoryHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!historyHydrated) return;
    AsyncStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(results.slice(0, MAX_HISTORY)),
    ).catch(() => {});
  }, [historyHydrated, results]);

  const addResult = useCallback((saved: GenerateResult) => {
    setResults((prev) => {
      const next = [saved, ...prev].slice(0, MAX_HISTORY);
      // 超出上限被挤掉的作品同步删除本地文件，避免孤儿文件占空间。
      const kept = new Set(next.map((r) => r.id));
      const dropped = prev.filter((r) => !kept.has(r.id));
      if (dropped.length) void deleteResultFiles(dropped);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    Alert.alert(
      "清空历史",
      "会清空 App 内作品流记录，并删除 App 内保存的图片文件（不影响系统相册里已保存的图片）。",
      [
        { text: "取消", style: "cancel" },
        {
          text: "清空",
          style: "destructive",
          onPress: () => {
            const snapshot = results;
            setResults([]);
            void deleteResultFiles(snapshot);
          },
        },
      ],
    );
  }, [results]);

  return { results, addResult, clearHistory, historyHydrated };
}
