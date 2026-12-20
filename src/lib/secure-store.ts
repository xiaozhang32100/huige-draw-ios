import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const SECURE_AVAILABLE = Platform.OS !== "web";

/**
 * Keychain 读取结果。
 *
 * 必须区分三态，否则会出现「Key 每次启动都消失」：
 *   - ok=true,  value=null  → 读到了，但确实没存过（首次安装）
 *   - ok=true,  value=xxx   → 读到了凭证
 *   - ok=false, value=null  → 读取异常（Keychain 不可用），此时绝不能回写空值
 *
 * 历史缺陷：getItemAsync 未命中时返回 null，catch 里也返回 null，两者不可区分。
 * 于是首次安装被误判为"读取失败"，secureReadyRef 永久为 false，
 * 后续所有输入都跳过 Keychain 写入，而 AsyncStorage 又按 SECURE_AVAILABLE
 * 排除了 Key —— 结果 Key 从未被持久化，每次启动都要重填。
 */
export type SecureRead = { ok: boolean; value: string | null };

export async function readSecureKey(name: string): Promise<SecureRead> {
  if (!SECURE_AVAILABLE) return { ok: false, value: null };
  try {
    return { ok: true, value: await SecureStore.getItemAsync(name) };
  } catch {
    return { ok: false, value: null };
  }
}

/** 返回是否写入成功：失败时调用方需退回 AsyncStorage，避免凭证丢失 */
export async function writeSecureKey(
  name: string,
  value: string,
): Promise<boolean> {
  if (!SECURE_AVAILABLE) return false;
  try {
    if (value) await SecureStore.setItemAsync(name, value);
    else await SecureStore.deleteItemAsync(name);
    return true;
  } catch {
    // 自签安装缺少 keychain-access-groups 时 SecItemAdd 会返回 -34018，
    // 这里不能静默吞掉，要把失败信号交给上层走明文兜底。
    return false;
  }
}
