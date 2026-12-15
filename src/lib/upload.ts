import { ApiError } from "./api";
import type { UploadResultItem } from "@/types/api";

/**
 * 上传核心（对齐旧前端 components/upload/UploadForm.vue 与 utils/upload/*）
 * 支持：单文件、分片（Discord >9MB，其它 >20MB）、压缩、WebP 转换
 */

export interface UploadParams {
  uploadChannel?: string;
  channelName?: string;
  uploadNameType: "default" | "index" | "origin" | "short";
  uploadFolder?: string;
  serverCompress?: boolean;
  autoRetry?: boolean;
  expire?: string;
}

export interface CompressConfig {
  customerCompress: boolean;
  compressBar: number; // MB，超过则压缩
  compressQuality: number; // MB，目标大小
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

export class UploadError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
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

function xhrSend(url: string, body: FormData | XMLHttpRequestBodyInit, onProgress?: (p: number) => void): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress((e.loaded / e.total) * 100);
    };
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(new UploadError(0, "网络错误"));
    xhr.send(body);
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
    const b = body as { error?: string; code?: string; message?: string };
    throw new UploadError(status, b?.error || b?.message || text || `HTTP ${status}`, b?.code);
  }
  const arr = Array.isArray(body) ? body : [body as UploadResultItem];
  return arr as UploadResultItem[];
}

/* ---------- 预处理 ---------- */

const STATIC_IMAGE = /^image\/(png|jpe?g|webp|bmp|avif)$/i;

/** 通过 canvas 压缩或转 WebP；失败时原样返回 */
export async function processImage(file: File, cfg: CompressConfig): Promise<File> {
  if (!STATIC_IMAGE.test(file.type)) return file;
  const needCompress = cfg.customerCompress && file.size > cfg.compressBar * 1024 * 1024;
  const needWebp = cfg.convertToWebp;
  if (!needCompress && !needWebp) return file;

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

/** 旧前端以 20MB 作为 HF 直传阈值；HF 直传由后端代理，这里走普通上传即可 */
export function needsChunk(file: File, channel?: string): boolean {
  if (!channel) return file.size > DEFAULT_CHUNK;
  if (channel === "discord") return file.size > DISCORD_CHUNK;
  if (channel === "webdav") return false;
  if (channel === "external") return false;
  return file.size > DEFAULT_CHUNK;
}

export function chunkSizeFor(channel?: string): number {
  return channel === "discord" ? DISCORD_CHUNK : DEFAULT_CHUNK;
}

/* ---------- 上传流程 ---------- */

export interface UploadProgress {
  (pct: number, phase: "prepare" | "upload" | "merge" | "done"): void;
}

export async function uploadFile(
  file: File,
  params: UploadParams,
  compress: CompressConfig,
  onProgress: UploadProgress,
): Promise<UploadResultItem[]> {
  onProgress(0, "prepare");
  if ((params.uploadChannel || "").startsWith("telegram") && file.size > TELEGRAM_LIMIT) {
    throw new UploadError(400, "Telegram 渠道单个文件不能超过 1024MB");
  }
  const processed = await processImage(file, compress);
  const chunked = needsChunk(processed, params.uploadChannel);

  if (!chunked) {
    const form = new FormData();
    form.append("file", processed);
    const { status, text } = await xhrSend(`/upload${buildQuery(params)}`, form, (p) => onProgress(p, "upload"));
    const r = parseResult(status, text);
    onProgress(100, "done");
    return r;
  }

  // ---- 分片上传：init → 逐片上传 → merge ----
  const size = chunkSizeFor(params.uploadChannel);
  const totalChunks = Math.ceil(processed.size / size);
  const init = new FormData();
  init.append("originalFileName", processed.name);
  init.append("originalFileType", processed.type);
  init.append("totalChunks", String(totalChunks));
  const initRes = await xhrSend(`/upload${buildQuery(params, { initChunked: "true" })}`, init);
  const initJson = parseResult(initRes.status, initRes.text)[0] as unknown as { uploadId: string };
  const uploadId = initJson.uploadId;

  for (let i = 0; i < totalChunks; i++) {
    const start = i * size;
    const blob = processed.slice(start, Math.min(start + size, processed.size));
    const part = new File([blob], `${processed.name}.part${String(i).padStart(3, "0")}`, { type: "application/octet-stream" });
    const form = new FormData();
    form.append("file", part);
    form.append("chunkIndex", String(i));
    form.append("totalChunks", String(totalChunks));
    form.append("uploadId", uploadId);
    form.append("originalFileName", processed.name);
    form.append("originalFileType", processed.type);
    const res = await xhrSend(`/upload${buildQuery(params, { chunked: "true" })}`, form, (p) =>
      onProgress(((i + p / 100) / totalChunks) * 100, "upload"),
    );
    parseResult(res.status, res.text);
  }

  onProgress(99, "merge");
  const merge = new FormData();
  merge.append("uploadId", uploadId);
  merge.append("totalChunks", String(totalChunks));
  merge.append("originalFileName", processed.name);
  merge.append("originalFileType", processed.type);
  const mergeRes = await xhrSend(`/upload${buildQuery(params, { chunked: "true", merge: "true" })}`, merge);
  const r = parseResult(mergeRes.status, mergeRes.text);
  onProgress(100, "done");
  return r;
}
