type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function extractGeminiImageUrl(data: JsonRecord): string {
  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const parts = candidates.flatMap((candidate) => {
    const content = asRecord(asRecord(candidate).content);
    return Array.isArray(content.parts) ? content.parts : [];
  });

  for (const part of parts) {
    if (!isRecord(part)) continue;
    const inline = asRecord(part.inlineData || part.inline_data);
    if (typeof inline.data === "string" && inline.data) {
      const mimeRaw = inline.mimeType || inline.mime_type;
      const mime =
        typeof mimeRaw === "string" && mimeRaw ? mimeRaw : "image/png";
      if (mime.startsWith("image/")) {
        return `data:${mime};base64,${inline.data}`;
      }
    }

    const file = asRecord(part.fileData || part.file_data);
    const uri = file.fileUri || file.file_uri;
    const mimeRaw = file.mimeType || file.mime_type;
    const mime = typeof mimeRaw === "string" ? mimeRaw : undefined;
    if (
      typeof uri === "string" &&
      /^https?:\/\//i.test(uri.trim()) &&
      (!mime || mime.startsWith("image/"))
    ) {
      return uri.trim();
    }
  }

  for (const part of parts) {
    if (!isRecord(part) || typeof part.text !== "string") continue;
    const text = part.text.trim();
    const markdown = text.match(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/i);
    if (markdown) return markdown[1];
    if (/^https?:\/\/\S+$/i.test(text)) return text;
  }

  return "";
}
