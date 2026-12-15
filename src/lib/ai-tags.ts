import type { FileItem } from "@/types/api";

/**
 * AI 打标前端流程，对齐旧前端 utils/aiTags.js：
 * 1. 取原图 → 缩放到 768px 内 → 压到 256KB 以内（JPEG）
 * 2. 按 maxBatchSize 分批 POST /api/manage/ai/tags（multipart）
 * 3. 用户确认后 POST /api/manage/tags/apply（sourceIdentity 必须 64 位 hex）
 */

export const MAX_PREVIEW_BYTES = 256 * 1024;
const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

export interface AIError {
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
}

export interface TagSuggestion {
  fileId: string;
  tags?: string[];
  sourceIdentity?: string;
  error?: AIError;
}

export interface ApplyResult {
  fileId: string;
  saved: boolean;
  tags?: string[];
  indexPending?: boolean;
  error?: AIError;
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Canceled", "AbortError");
}

async function readJSON(res: Response) {
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw Object.assign(new Error(`HTTP ${res.status}`), { code: res.status === 401 ? "AUTH_REQUIRED" : "INVALID_RESPONSE" });
  }
  if (!res.ok) {
    const body = data as { error?: { code?: string; message?: string; details?: Record<string, unknown> }; message?: string };
    throw Object.assign(new Error(body?.error?.message || body?.message || `HTTP ${res.status}`), {
      code: body?.error?.code || `HTTP_${res.status}`,
      details: body?.error?.details,
    });
  }
  return data;
}

export function aiErrorText(error: unknown): string {
  const e = error as AIError & { message?: string };
  const map: Record<string, string> = {
    AUTH_REQUIRED: "登录状态已失效，请重新登录",
    AI_DISABLED: "AI 功能未启用",
    CONFIG_INVALID: "AI 配置不完整，请检查设置",
    PROVIDER_TIMEOUT: "模型响应超时，请稍后重试",
    RATE_LIMITED: "模型调用过于频繁，请稍后重试",
    IMAGE_TOO_LARGE: "图片超过 20MB，无法处理",
    PREVIEW_TOO_LARGE: "图片压缩后仍超过 256KB",
    UNSUPPORTED_IMAGE: "不支持的图片格式",
    IMAGE_FETCH_FAILED: "读取图片失败",
    INVALID_RESPONSE: "服务返回了无法识别的结果",
    NETWORK_ERROR: "网络异常，请重试",
    CANCELLED: "已取消",
  };
  const code = e?.code || e?.message || "";
  return map[code] || e?.message || "处理失败";
}

/** 生成 ≤256KB 的 JPEG 预览 */
export async function makeImagePreview(file: FileItem, signal?: AbortSignal): Promise<Blob> {
  checkAbort(signal);
  const size = Number(file.metadata.FileSizeBytes ?? file.metadata.FileSize ?? 0);
  if (size > MAX_ORIGINAL_BYTES) throw Object.assign(new Error("IMAGE_TOO_LARGE"), { code: "IMAGE_TOO_LARGE" });
  const path = `/file/${file.name.split("/").map(encodeURIComponent).join("/")}?from=admin`;
  const res = await fetch(path, { credentials: "include", signal });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { code: "IMAGE_FETCH_FAILED" });

  const blob = await res.blob();
  let image: ImageBitmap | HTMLImageElement;
  let objectUrl = "";
  try {
    if (typeof createImageBitmap === "function") image = await createImageBitmap(blob);
    else {
      objectUrl = URL.createObjectURL(blob);
      image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(Object.assign(new Error("UNSUPPORTED_IMAGE"), { code: "UNSUPPORTED_IMAGE" }));
        el.src = objectUrl;
      });
    }
    checkAbort(signal);
    const width = "width" in image ? image.width : 0;
    const height = "height" in image ? image.height : 0;
    if (!width || !height) throw Object.assign(new Error("UNSUPPORTED_IMAGE"), { code: "UNSUPPORTED_IMAGE" });

    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 768 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Object.assign(new Error("UNSUPPORTED_IMAGE"), { code: "UNSUPPORTED_IMAGE" });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.8, 0.6, 0.4]) {
      checkAbort(signal);
      const preview = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (preview && preview.size <= MAX_PREVIEW_BYTES && (preview.size <= 128 * 1024 || quality === 0.4)) return preview;
    }
    throw Object.assign(new Error("PREVIEW_TOO_LARGE"), { code: "PREVIEW_TOO_LARGE" });
  } finally {
    if ("close" in image! && typeof image!.close === "function") image!.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/** 分批请求打标建议 */
export async function generateTagSuggestions(
  files: FileItem[],
  opts: { signal?: AbortSignal; batchSize?: number; onResult?: (r: TagSuggestion) => void } = {},
): Promise<TagSuggestion[]> {
  const batchSize = Math.max(1, Math.min(3, opts.batchSize ?? 3));
  const all: TagSuggestion[] = [];
  for (let start = 0; start < files.length; start += batchSize) {
    checkAbort(opts.signal);
    const prepared: { file: FileItem; image: Blob }[] = [];
    for (const file of files.slice(start, start + batchSize)) {
      try {
        prepared.push({ file, image: await makeImagePreview(file, opts.signal) });
      } catch (e) {
        if ((e as Error).name === "AbortError") throw e;
        const failed = { fileId: file.name, error: { code: (e as AIError).code, message: (e as Error).message } };
        all.push(failed);
        opts.onResult?.(failed);
      }
    }
    checkAbort(opts.signal);
    if (!prepared.length) continue;

    const form = new FormData();
    form.append("items", JSON.stringify(prepared.map((p) => ({ fileId: p.file.name }))));
    prepared.forEach((p, i) => form.append(`image${i}`, p.image, "preview.jpg"));
    try {
      const res = await fetch("/api/manage/ai/tags", { method: "POST", body: form, credentials: "include", signal: opts.signal });
      const data = (await readJSON(res)) as { results?: TagSuggestion[] };
      if (!Array.isArray(data.results) || data.results.length !== prepared.length) throw new Error("INVALID_RESPONSE");
      for (const r of data.results) {
        all.push(r);
        opts.onResult?.(r);
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      for (const p of prepared) {
        const failed = { fileId: p.file.name, error: { code: (e as AIError).code, message: (e as Error).message } };
        all.push(failed);
        opts.onResult?.(failed);
      }
    }
  }
  return all;
}

/** 应用选中标签，每批 50 个 */
export async function applyTagSuggestions(
  items: { fileId: string; tags: string[]; sourceIdentity?: string; repairIndex?: boolean }[],
  onResult?: (r: ApplyResult) => void,
): Promise<ApplyResult[]> {
  const all: ApplyResult[] = [];
  for (let start = 0; start < items.length; start += 50) {
    const batch = items.slice(start, start + 50);
    try {
      const res = await fetch("/api/manage/tags/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ items: batch }),
      });
      const data = (await readJSON(res)) as { results?: ApplyResult[] };
      if (!Array.isArray(data.results) || data.results.length !== batch.length) throw new Error("INVALID_RESPONSE");
      for (const r of data.results) {
        all.push(r);
        onResult?.(r);
      }
    } catch (e) {
      for (const item of batch) {
        const failed = { fileId: item.fileId, saved: false, error: { code: (e as AIError).code, message: (e as Error).message } };
        all.push(failed);
        onResult?.(failed);
      }
    }
  }
  return all;
}