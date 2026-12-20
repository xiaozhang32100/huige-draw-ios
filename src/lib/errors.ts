import { localizeError } from "./messages";

// 所有面向用户的报错都从这里出：统一翻成中文，不再把接口英文原文抛给用户。
export function friendlyErrorMessage(error: unknown): string {
  const message = localizeError(error);
  if (/请求超时/.test(message)) {
    return `${message}（生图较慢属正常，可保持前台等待或重试）`;
  }
  if (/HTTP 504|响应超时/.test(message)) {
    return "服务商超时，不是 App 卡住。请稍后重试，或切换中转站 / 模型。";
  }
  return message;
}
