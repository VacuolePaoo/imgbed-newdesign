import { ApiError } from "./api";
import { isAnimatedImage } from "./animated-image";
import type { UploadResultItem } from "@/types/api";

/**
 * 上传核心，对齐旧前端 UploadForm.vue：
 * - Discord 9MB / 其它 16MB 分片
 * - 分片并发 3、每片最多重试 3 次（2s × 次数退避）
 * - 失败清理已上传分片（/upload?cleanup=true）
 * - HuggingFace 分片前预计算 SHA256 并随合并请求提交
 * - 动图（GIF/APNG/动画 WebP）跳过压缩与 WebP 转换
 * - external（外链）渠道不压缩、不转换、不改变命名方式
 */

export interface UploadParams {
  uploadChannel?: string;
  channelName?: string;
  uploadNameType: "default" | "index" | "origin" | "short";
  uploadFolder?: string;
  serverCompress?: boolean;
  autoRetry?: boolean;
  expire?: string;
  /** 外链模式下的原始链接，随表单以 url 字段提交 */
  externalUrl?: string;
}

export interface CompressConfig {
  customerCompress: boolean;
  compressBar: number; // MB，超过则压缩
  compressQuality: number; // 0.5 - 0.92
  convertToWebp: boolean;
}

export const DEFAULT_COMPRESS: CompressConfig = {
  customerCompress: true,
  compressBar: 1,
  compressQuality: 0.8,
  convertToWebp: false,
};

const DISCORD_CHUNK = 9 * 1024 * 1024;
const DEFAULT_CHUNK = 16 * 1024 * 1024;
const TELEGRAM_LIMIT = 1024 * 1024 * 1024;
const CHUNK_CONCURRENCY = 3;
const CHUNK_RETRIES = 3;

export class UploadError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function isCanceled(e: unknown): boolean {
  return e instanceof UploadError ? e.code === "CANCELED" : (e as Error)?.name === "AbortError";
}

function buildQuery(p: UploadParams, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  const set = (k: string, v: string | boolean | undefined) => {
    if (v === undefined) return;
    q.set(k, String(v));
  };
  set("uploadChannel", p.uploadChannel);
  set("channelName", p.channelName);
  set("uploadNameType", p.uploadNameType);
  set("uploadFolder", p.uploadFolder);
  set("serverCompress", p.serverCompress);
  set("autoRetry", p.autoRetry);
  set("expire", p.expire);
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

function xhr(
  url: string,
  body: FormData | XMLHttpRequestBodyInit,
  opts: { signal?: AbortSignal; onProgress?: (pct: number) => void } = {},
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new UploadError(0, "已取消", "CANCELED"));
    const req = new XMLHttpRequest();
    req.open("POST", url);
    req.withCredentials = true;
    const onAbort = () => {
      req.abort();
      reject(new UploadError(0, "已取消", "CANCELED"));
    };
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    req.upload.onprogress = (e) => {
      if (e.lengthComputable && opts.onProgress) opts.onProgress((e.loaded / e.total) * 100);
    };
    req.onload = () => {
      opts.signal?.removeEventListener("abort", onAbort);
      resolve({ status: req.status, text: req.responseText });
    };
    req.onerror = () => {
      opts.signal?.removeEventListener("abort", onAbort);
      reject(new UploadError(0, "网络错误"));
    };
    req.onabort = () => reject(new UploadError(0, "已取消", "CANCELED"));
    req.send(body);
  });
}

function parseResult(status: number, text: string): UploadResultItem[] {
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep text */
  }
  if (status < 200 || status >= 300) {
    const b = body as { error?: string | { message?: string }; code?: string; message?: string; success?: boolean };
    const msg =
      (typeof b?.error === "string" ? b.error : b?.error?.message) || b?.message || text || `HTTP ${status}`;
    throw new UploadError(status, msg, b?.code);
  }
  const arr = Array.isArray(body) ? body : [body as UploadResultItem];
  return arr as UploadResultItem[];
}

/* ---------- 预处理 ---------- */

const STATIC_IMAGE = /^image\/(png|jpe?g|webp|bmp|avif)$/i;

/** 压缩或转 WebP；动图与不支持的格式原样返回 */
export async function processImage(file: File, cfg: CompressConfig): Promise<File> {
  if (!STATIC_IMAGE.test(file.type)) return file;
  const needCompress = cfg.customerCompress && file.size > cfg.compressBar * 1024 * 1024;
  const needWebp = cfg.convertToWebp;
  if (!needCompress && !needWebp) return file;
  if (await isAnimatedImage(file)) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0);
    const type = needWebp ? "image/webp" : file.type;
    const quality = needCompress ? Math.min(0.92, Math.max(0.5, cfg.compressQuality)) : 0.92;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
    bitmap.close();
    if (!blob || blob.size >= file.size) return file;
    const name = needWebp ? file.name.replace(/\.[^.]+$/, "") + ".webp" : file.name;
    return new File([blob], name, { type, lastModified: Date.now() });
  } catch {
    return file;
  }
}

export function needsChunk(file: File, channel?: string): boolean {
  if (channel === "external" || channel === "webdav") return false;
  if (!channel) return file.size > DEFAULT_CHUNK;
  if (channel === "discord") return file.size > DISCORD_CHUNK;
  return file.size > DEFAULT_CHUNK;
}

export function chunkSizeFor(channel?: string): number {
  return channel === "discord" ? DISCORD_CHUNK : DEFAULT_CHUNK;
}

async function computeSha256(file: File): Promise<string | null> {
  try {
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

/** 失败后清理已上传分片，失败静默（不影响主流程报错） */
async function cleanupChunks(uploadId: string, totalChunks: number): Promise<void> {
  try {
    await fetch(`/upload?cleanup=true&uploadId=${encodeURIComponent(uploadId)}&totalChunks=${totalChunks}`, {
      credentials: "include",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    /* ignore */
  }
}

/* ---------- 上传流程 ---------- */

export type UploadPhase = "prepare" | "upload" | "merge" | "done";

export interface UploadHooks {
  signal?: AbortSignal;
  onProgress?: (pct: number, phase: UploadPhase) => void;
}

export async function uploadFile(
  file: File,
  params: UploadParams,
  compress: CompressConfig,
  hooks: UploadHooks = {},
): Promise<UploadResultItem[]> {
  const { signal, onProgress = () => {} } = hooks;

  if ((params.uploadChannel || "").startsWith("telegram") && file.size > TELEGRAM_LIMIT) {
    throw new UploadError(400, "Telegram 渠道单个文件不能超过 1024MB");
  }

  onProgress(0, "prepare");
  const external = params.uploadChannel === "external";
  const processed = external ? file : await processImage(file, compress);
  const query = buildQuery({
    ...params,
    uploadNameType: external ? "default" : params.uploadNameType,
    autoRetry: params.autoRetry && !external,
  });

  if (!needsChunk(processed, params.uploadChannel)) {
    const form = new FormData();
    form.append("file", processed);
    if (external && params.externalUrl) form.append("url", params.externalUrl);
    const res = await xhr(`/upload${query}`, form, { signal, onProgress: (p) => onProgress(p, "upload") });
    const out = parseResult(res.status, res.text);
    onProgress(100, "done");
    return out;
  }

  // ---- 分片上传 ----
  const size = chunkSizeFor(params.uploadChannel);
  const totalChunks = Math.ceil(processed.size / size);
  const sha256 = params.uploadChannel === "huggingface" ? await computeSha256(processed) : null;

  const initForm = new FormData();
  initForm.append("originalFileName", processed.name);
  initForm.append("originalFileType", processed.type || "application/octet-stream");
  initForm.append("totalChunks", String(totalChunks));
  const initRes = await xhr(`/upload${buildQuery({ ...params }, { initChunked: "true" })}`, initForm, { signal });
  const initBody = parseResult(initRes.status, initRes.text)[0] as unknown as { uploadId?: string; success?: boolean; message?: string };
  const uploadId = initBody?.uploadId;
  if (!uploadId) throw new UploadError(500, initBody?.message || "分片上传初始化失败");

  const progress = new Array<number>(totalChunks).fill(0);
  const report = () => onProgress(Math.round(progress.reduce((a, b) => a + b, 0) / totalChunks), "upload");

  let next = 0;
  let failure: Error | null = null;

  const sendChunk = async (index: number) => {
    const start = index * size;
    const end = Math.min(start + size, processed.size);
    for (let attempt = 1; attempt <= CHUNK_RETRIES; attempt++) {
      if (signal?.aborted) throw new UploadError(0, "已取消", "CANCELED");
      const form = new FormData();
      form.append("file", new File([processed.slice(start, end)], `${processed.name}.part${String(index).padStart(3, "0")}`, { type: "application/octet-stream" }));
      form.append("chunkIndex", String(index));
      form.append("totalChunks", String(totalChunks));
      form.append("uploadId", uploadId);
      form.append("originalFileName", processed.name);
      form.append("originalFileType", processed.type || "application/octet-stream");
      try {
        const res = await xhr(`/upload${query}&chunked=true`, form, {
          signal,
          onProgress: (p) => {
            progress[index] = p;
            report();
          },
        });
        parseResult(res.status, res.text);
        progress[index] = 100;
        report();
        return;
      } catch (e) {
        if (isCanceled(e)) throw e;
        if (attempt >= CHUNK_RETRIES) throw e instanceof Error ? e : new UploadError(0, "分片上传失败");
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
  };

  const worker = async () => {
    for (;;) {
      if (failure) return;
      const index = next++;
      if (index >= totalChunks) return;
      try {
        await sendChunk(index);
      } catch (e) {
        if (isCanceled(e)) throw e;
        failure = e as Error;
        return;
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(CHUNK_CONCURRENCY, totalChunks) }, worker));
    if (failure) throw failure;

    onProgress(99, "merge");
    const mergeForm = new FormData();
    mergeForm.append("uploadId", uploadId);
    mergeForm.append("totalChunks", String(totalChunks));
    mergeForm.append("originalFileName", processed.name);
    mergeForm.append("originalFileType", processed.type || "application/octet-stream");
    if (sha256) mergeForm.append("sha256", sha256);
    const mergeRes = await xhr(`/upload${query}&chunked=true&merge=true`, mergeForm, { signal });
    const out = parseResult(mergeRes.status, mergeRes.text);
    onProgress(100, "done");
    return out;
  } catch (e) {
    if (!isCanceled(e)) await cleanupChunks(uploadId, totalChunks);
    throw e;
  }
}

export { ApiError };