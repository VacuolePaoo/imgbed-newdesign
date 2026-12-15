import type {
  ApiToken,
  AIModel,
  AIProvider,
  AISettings,
  Channels,
  DirectoryTreeResult,
  FileItem,
  FileMetadata,
  IpStat,
  ListResult,
  PageSettings,
  PublicListResult,
  SessionState,
  SettingsGroup,
  SystemInfo,
  TokenPermission,
  UploadResultItem,
  UserConfig,
} from "@/types/api";

/**
 * 后端调用层
 * 后端使用 HttpOnly Cookie 会话，请求需携带 credentials
 * 非空 body 的 GET 请求也走 fetch，保留 Cookie
 */
export class ApiError extends Error {
  status: number;
  body?: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

function qs(params: Query): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  // no-store：接口响应不带 Cache-Control，避免浏览器按启发式规则缓存旧配置（保存个性化设置后立即生效）
  const res = await fetch(path, { credentials: "include", cache: "no-store", ...init });
  if (!res.ok) {
    let body: unknown = undefined;
    const text = await res.text().catch(() => "");
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    const msg =
      (typeof body === "object" && body && "error" in body && String((body as { error: unknown }).error)) ||
      text ||
      res.statusText;
    throw new ApiError(res.status, msg, body);
  }
  // 后端多数接口以 text/plain 返回 JSON 字符串，不能只按 Content-Type 判断
  const text = await res.text();
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("json")) {
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as unknown as T;
    }
  }
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return text as unknown as T;
    }
  }
  return text as unknown as T;
}

function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const enc = encodeURIComponent;

export const api = {
  /* ---------- 配置与会话 ---------- */
  userConfig: () => request<UserConfig>("/api/userConfig"),

  session: () => request<SessionState>("/api/auth/sessionCheck"),

  adminLogin: (username: string, password: string) =>
    json<{ success: boolean }>("POST", "/api/auth/adminLogin", { username, password }),

  userLogin: (authCode: string) => json<string>("POST", "/api/auth/login", { authCode }),

  logout: () => request<string>("/api/auth/logout", { method: "POST" }),

  /* ---------- 渠道与目录 ---------- */
  channels: (includeDisabled = false) =>
    request<Channels>(`/api/channels${qs({ includeDisabled })}`),

  directoryTree: () => request<DirectoryTreeResult>("/api/directoryTree"),

  /* ---------- 上传 ---------- */
  /**
   * 单文件/分片上传。params 为查询参数，body 为 FormData
   * 成功返回 [{ src, publicUrl?, expiresAt? }]
   */
  upload: (form: FormData, params: Query) =>
    request<UploadResultItem[]>(`/upload${qs(params)}`, { method: "POST", body: form }),

  /** 拉取粘贴的 URL，返回 Blob 与推断出的文件名 */
  async fetchRemote(url: string): Promise<{ blob: Blob; name: string }> {
    const res = await fetch("/api/fetchRes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new ApiError(res.status, t || res.statusText, t);
    }
    const cd = res.headers.get("content-disposition") || "";
    let name = "";
    const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
    if (star) name = decodeURIComponent(star[1]);
    else {
      const plain = /filename="?([^";]+)"?/i.exec(cd);
      if (plain) name = plain[1];
    }
    if (!name) {
      try {
        const p = new URL(url).pathname;
        name = decodeURIComponent(p.slice(p.lastIndexOf("/") + 1));
      } catch {
        name = "";
      }
    }
    if (!name) name = `PastedFile${Date.now()}.bin`;
    return { blob: await res.blob(), name };
  },

  /* ---------- 文件管理 ---------- */
  list: (params: Query) => request<ListResult>(`/api/manage/list${qs(params)}`),

  systemInfo: (params: Query = {}) =>
    request<SystemInfo>(`/api/manage/list${qs({ action: "info", ...params })}`),

  deleteOne: (id: string, folder = false) =>
    request<{ success: boolean; deleted?: string[] }>(`/api/manage/delete/${id.split("/").map(enc).join("/")}${qs({ folder })}`),

  deleteBatch: (fileIds: string[]) => json<{ success: boolean }>("POST", "/api/manage/delete/batch", { fileIds }),

  move: (id: string, dist: string, folder = false) =>
    request<{ success: boolean; newFileId?: string }>(
      `/api/manage/move/${id.split("/").map(enc).join("/")}${qs({ folder, dist })}`,
    ),

  rename: (id: string, newFileId: string) =>
    json<{ success: boolean; newFileId: string; metadata?: FileMetadata }>("POST", `/api/manage/rename/${enc(id)}`, { newFileId }),

  updateMetadata: (id: string, patch: Partial<FileMetadata>) =>
    json<{ success: boolean; metadata: FileMetadata }>("PATCH", `/api/manage/metadata/${enc(id)}`, patch),

  setListType: (id: string, type: "block" | "white") =>
    request<{ success: boolean; listType: string }>(`/api/manage/${type}/${id.split("/").map(enc).join("/")}`),

  tags: () => request<{ tags: { name: string; count: number }[] } | { name: string; count: number }[]>("/api/manage/tags"),

  autocompleteTags: (prefix: string, limit = 20) =>
    request<{ tags: string[] }>(`/api/manage/tags/autocomplete${qs({ prefix, limit })}`),

  batchTags: (fileIds: string[], tags: string[], action: "add" | "remove" | "set") =>
    json<unknown>("POST", "/api/manage/tags/batch", { fileIds, tags, action }),

  /* ---------- 设置 ---------- */
  getSettings: <T = unknown>(group: SettingsGroup) => request<T>(`/api/manage/sysConfig/${group}`),
  getPageSettings: () => request<PageSettings>("/api/manage/sysConfig/page"),
  saveSettings: (group: SettingsGroup, payload: unknown) => json<unknown>("POST", `/api/manage/sysConfig/${group}`, payload),

  quota: () =>
    request<{ success: boolean; quotaStats: Record<string, { usedMB: number; fileCount: number }>; totalSizeMB: number; totalCount: number }>("/api/manage/quota"),

  /* ---------- API Token ---------- */
  listTokens: () => request<{ tokens: ApiToken[] }>("/api/manage/apiTokens"),
  createToken: (payload: {
    name: string;
    permissions: TokenPermission[];
    owner?: string;
    expiresAt: string | null;
    autoDelete: boolean;
  }) => json<ApiToken>("POST", "/api/manage/apiTokens", payload),
  updateToken: (payload: { tokenId: string; permissions: TokenPermission[]; expiresAt: string | null; autoDelete: boolean }) =>
    json<{ success: boolean }>("PUT", "/api/manage/apiTokens", payload),
  deleteToken: (id: string) => request<{ success: boolean }>(`/api/manage/apiTokens${qs({ id })}`, { method: "DELETE" }),

  /* ---------- 客户配置 ---------- */
  ipStats: (start = 0, count = 50) => request<IpStat[]>(`/api/manage/cusConfig/list${qs({ start, count })}`),
  blockIp: (ip: string) => request<string>("/api/manage/cusConfig/blockip", { method: "POST", body: ip }),
  whiteIp: (ip: string) => request<string>("/api/manage/cusConfig/whiteip", { method: "POST", body: ip }),
  /** 黑名单以逗号分隔的纯文本返回 */
  blockIpList: async (): Promise<string[]> => {
    const text = await request<string>("/api/manage/cusConfig/blockipList");
    return String(text || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  },
  /** 该接口返回的是索引项 `{ id, metadata }`，统一成 FileItem 的 name 字段 */
  filesByIp: async (ip: string, start = 0, count = 100): Promise<{ data: FileItem[]; total: number }> => {
    const res = await request<{ data: Array<{ id?: string; name?: string; metadata: FileItem["metadata"] }>; total: number }>(
      `/api/manage/cusConfig/files${qs({ ip, start, count })}`,
    );
    return {
      total: res.total ?? 0,
      data: (res.data || []).map((f) => ({ name: String(f.name ?? f.id ?? ""), metadata: f.metadata })),
    };
  },

  /* ---------- 公开浏览 ---------- */
  publicList: (params: Query) => request<PublicListResult>(`/api/public/list${qs(params)}`),

  /* ---------- 标签（单文件） ---------- */
  fileTags: (id: string) => request<{ success: boolean; tags: string[] }>(`/api/manage/tags/${enc(id)}`),
  setFileTags: (id: string, action: "add" | "remove" | "set", tags: string[]) =>
    json<{ success: boolean; tags: string[] }>("POST", `/api/manage/tags/${enc(id)}`, { action, tags }),

  /* ---------- 系统信息 / 维护 ---------- */
  expiryStatus: () =>
    request<{ success: boolean; pending: number; pendingCapped: number }>(
      "/api/manage/expiry",
    ),
  runExpiryCleanup: () =>
    json<{ success: boolean; cleanup?: { deleted: number; failed: number } }>("POST", "/api/manage/expiry"),

  quotaStats: () =>
    request<{ success: boolean; quotaStats: Record<string, { usedMB: number; fileCount: number }>; totalSizeMB: number; totalCount: number }>("/api/manage/quota"),
  rebuildQuota: () =>
    json<{ success: boolean; message: string }>("POST", "/api/manage/quota"),

  indexConfig: () => request<{ success: boolean; chunkSize: number; databaseType: string }>("/api/manage/batch/index/config"),
  batchList: (cursor?: string, limit = 1000, includeValue = false) =>
    request<{
      success: boolean;
      records: { id: string; metadata: FileMetadata; value?: string | null }[];
      nextCursor: string | null;
      totalProcessed: number;
    }>(`/api/manage/batch/list${qs({ cursor, limit, includeValue })}`),
  indexChunk: (payload: { chunkId: string; sessionId: string; data: { id: string; metadata: FileMetadata }[]; checksum: string }) =>
    json<{ success: boolean; chunkId: string; storedCount: number }>("POST", "/api/manage/batch/index/chunk", payload),
  indexFinalize: (payload: { sessionId: string; totalChunks: number; totalFiles: number }) =>
    json<{ success: boolean; indexedCount: number }>("POST", "/api/manage/batch/index/finalize", payload),
  indexStorageStats: (id: string) =>
    request<{ success: boolean; totalChunks: number; existingChunks: number; totalSize: number; chunks: { chunkId: string; exists: boolean; size: number }[] }>(
      `/api/manage/list${qs({ action: "index-storage-stats", id })}`,
    ),
  rebuildIndex: () => request<string>(`/api/manage/list${qs({ action: "rebuild" })}`),

  /* ---------- 备份与恢复 ---------- */
  batchSettings: () =>
    request<{ success: boolean; settings: Record<string, unknown> }>("/api/manage/batch/settings"),
  restoreChunk: (type: "files" | "settings", data: Record<string, unknown>) =>
    json<{ success: boolean; restoredCount: number; failedCount: number }>("POST", "/api/manage/batch/restore/chunk", { type, data }),

  /* ---------- 去重扫描 ---------- */
  dedupSupported: () => request<{ supported: boolean }>("/api/manage/dedup/scan"),
  dedupScan: (params: Query = {}) =>
    request<{
      complete: boolean;
      supported?: boolean;
      scanned: number;
      totalGroups: number;
      redundantCopies: number;
      duplicateGroups: { sha256: string; count: number; keep: { id: string; name: string; size: number }; duplicates: { id: string; name: string; size: number }[] }[];
    }>(`/api/manage/dedup/scan${qs({ ...params })}`, { method: "POST" }),

  /* ---------- AI 标签 ---------- */
  aiTagConfig: () => request<{ enabled: boolean; maxBatchSize: number; maxImageBytes: number }>("/api/manage/ai/tags"),
  aiSettings: () => request<AISettings>("/api/manage/sysConfig/ai"),
  saveAISettings: (payload: AISettings) => json<AISettings>("POST", "/api/manage/sysConfig/ai", payload),
  aiTest: (config: unknown, modelId: string) =>
    json<unknown>("POST", "/api/manage/ai/test", { config, modelId }),
};

/* ---------- 工具函数 ---------- */

/** 字节数转可读大小 */
export function formatBytes(bytes?: number | string): string {
  const n = typeof bytes === "string" ? Number(bytes) : bytes;
  if (!n || Number.isNaN(n) || n <= 0) return "-";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

export function formatDate(ts?: number | string): string {
  if (!ts) return "-";
  const d = typeof ts === "number" ? new Date(ts) : new Date(String(ts).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isImage(meta: FileMetadata | undefined): boolean {
  return !!meta?.FileType?.toLowerCase().startsWith("image/");
}
export function isVideo(meta: FileMetadata | undefined): boolean {
  return !!meta?.FileType?.toLowerCase().startsWith("video/");
}
export function isAudio(meta: FileMetadata | undefined): boolean {
  return !!meta?.FileType?.toLowerCase().startsWith("audio/");
}

/** 缩略图/预览地址 */
export function previewUrl(id: string): string {
  return `/file/${id.split("/").map(enc).join("/")}?from=admin`;
}

/** 文件直链：优先 urlPrefix，否则 origin + /file/ */
export function fileUrl(urlPrefix: string | undefined, id: string): string {
  const base = (urlPrefix || `${typeof window !== "undefined" ? window.location.origin : ""}/file/`).replace(/\/?$/, "/");
  return `${base}${id.split("/").map(enc).join("/")}`;
}

/** 根据扩展名判断可否浏览器内预览 */
export function previewKind(meta: FileMetadata | undefined): "image" | "video" | "audio" | "none" {
  const t = meta?.FileType?.toLowerCase() || "";
  if (t.startsWith("image/")) return "image";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  return "none";
}

/** 预览类型：FileType 缺失时用扩展名兜底（公开列表只回传部分元数据） */
export function fileKind(meta: FileMetadata | undefined, id: string): "image" | "video" | "audio" | "none" {
  const k = previewKind(meta);
  if (k !== "none") return k;
  const ext = (id.split(".").pop() || "").toLowerCase();
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "avif"].includes(ext)) return "image";
  if (["mp4", "webm", "mov", "m4v", "mkv", "ogv"].includes(ext)) return "video";
  if (["mp3", "wav", "flac", "aac", "m4a", "opus", "oga"].includes(ext)) return "audio";
  return "none";
}

/** 展示用文件名：优先后端 FileName；公开列表的 id 可能带 `时间戳_` 前缀，展示时剥离 */
export function displayFileName(id: string, meta?: FileMetadata): string {
  if (meta?.FileName) return meta.FileName;
  const base = id.split("/").pop() || id;
  return base.replace(/^\d{10,16}[_-]/, "") || base;
}

/** 旧数据 FileSize 以 MB 存储，换算成字节再格式化 */
export function formatSizeMB(v?: number | string): string {
  const mb = Number(v);
  if (!Number.isFinite(mb) || mb <= 0) return "-";
  return formatBytes(mb * 1024 * 1024);
}
