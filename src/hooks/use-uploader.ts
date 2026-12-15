"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { getRelativeDirectory, joinUploadFolder, type UploadEntryFile } from "@/lib/directory";
import { isCanceled, uploadFile, type CompressConfig, type UploadParams } from "@/lib/upload";
import type { UploadEntry } from "@/components/upload/upload-item";

export interface UploadOptions extends UploadParams {
  compress: CompressConfig;
  useCustomUrl: boolean;
  customUrlPrefix: string;
  copyFormat: "url" | "md" | "html" | "ubb";
  /** 外链模式：只登记链接，不下载内容 */
  externalMode: boolean;
}

export const DEFAULT_UPLOAD_OPTIONS: UploadOptions = {
  uploadNameType: "default",
  uploadFolder: "",
  serverCompress: false,
  autoRetry: true,
  compress: { customerCompress: true, compressBar: 1, compressQuality: 0.8, convertToWebp: false },
  useCustomUrl: false,
  customUrlPrefix: "",
  copyFormat: "url",
  externalMode: false,
};

const STORAGE_KEY = "uploadSettings";
const HISTORY_KEY = "uploadHistory";
const MAX_CONCURRENT_UPLOADS = 6;
const MAX_AUTO_RETRY = 10;
const RETRY_DELAY = 12_000;

export function loadUploadOptions(): UploadOptions {
  if (typeof window === "undefined") return DEFAULT_UPLOAD_OPTIONS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_UPLOAD_OPTIONS, ...JSON.parse(raw) } : DEFAULT_UPLOAD_OPTIONS;
  } catch {
    return DEFAULT_UPLOAD_OPTIONS;
  }
}

/** 本地是否已有用户调整过的上传设置（没有时才使用后台默认值，对齐旧版 store 优先级） */
export function hasSavedUploadOptions(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !!localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

/** 由后台「上传默认设置」生成初始上传选项（对齐旧版 UploadHome 的默认值逻辑） */
export function defaultOptionsFromConfig(c: Record<string, unknown> | null | undefined): UploadOptions {
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  const flag = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
  const nameType = String(c?.defaultUploadNameType || "");
  return {
    ...DEFAULT_UPLOAD_OPTIONS,
    uploadChannel: c?.defaultUploadChannel ? String(c.defaultUploadChannel) : undefined,
    channelName: c?.defaultChannelName ? String(c.defaultChannelName) : undefined,
    uploadFolder: c?.defaultUploadFolder ? String(c.defaultUploadFolder) : "",
    uploadNameType: (["default", "index", "origin", "short"].includes(nameType) ? nameType : "default") as UploadOptions["uploadNameType"],
    compress: {
      customerCompress: flag(c?.defaultCustomerCompress, DEFAULT_UPLOAD_OPTIONS.compress.customerCompress),
      compressBar: num(c?.defaultCompressBar) ?? DEFAULT_UPLOAD_OPTIONS.compress.compressBar,
      compressQuality: num(c?.defaultCompressQuality) ?? DEFAULT_UPLOAD_OPTIONS.compress.compressQuality,
      convertToWebp: flag(c?.defaultConvertToWebp, DEFAULT_UPLOAD_OPTIONS.compress.convertToWebp),
    },
  };
}

export function saveUploadOptions(o: UploadOptions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

export interface HistoryItem {
  name: string;
  url: string;
  time: number;
  type?: string;
}

export function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

/** 模块级暂存待上传 File，避免把大对象放进 React state */
const fileMap = new Map<string, { file: File; relativePath: string; externalUrl?: string }>();

interface Uploader {
  items: UploadEntry[];
  history: HistoryItem[];
  add: (entries: UploadEntryFile[]) => void;
  addFiles: (files: File[]) => void;
  addExternalUrls: (urls: string[]) => void;
  remove: (key: string) => void;
  clearDone: () => void;
  clearHistory: () => void;
  start: (opts: UploadOptions) => Promise<void>;
  addFromUrl: (urls: string[]) => Promise<void>;
  retry: (key: string, opts: UploadOptions) => Promise<void>;
  retryFailed: (opts: UploadOptions) => Promise<void>;
}

let seq = 0;
const nextKey = () => `${Date.now()}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function useUploader(urlPrefix?: string): Uploader {
  const [items, setItems] = useState<UploadEntry[]>([]);
  // 静态导出时首帧在服务端渲染，不能读 localStorage，否则 hydration 不一致
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const itemsRef = useRef<UploadEntry[]>([]);
  itemsRef.current = items;
  const optsRef = useRef<UploadOptions>(DEFAULT_UPLOAD_OPTIONS);
  const queueRef = useRef<string[]>([]);
  const activeRef = useRef(0);
  const pumpingRef = useRef(false);
  const aborts = useRef(new Map<string, AbortController>());
  const retryTimers = useRef(new Map<string, number>());

  /** 同步更新 ref 与 state：调用方紧接着读取 itemsRef 也能拿到最新列表（add → start 连续调用） */
  const commit = useCallback((updater: (prev: UploadEntry[]) => UploadEntry[]) => {
    const next = updater(itemsRef.current);
    itemsRef.current = next;
    setItems(next);
    return next;
  }, []);

  const patch = useCallback(
    (key: string, p: Partial<UploadEntry>) => {
      commit((prev) => prev.map((it) => (it.key === key ? { ...it, ...p } : it)));
    },
    [commit],
  );

  const pushHistory = useCallback((entry: UploadEntry) => {
    if (!entry.url) return;
    setHistory((prev) => {
      const next = [{ name: entry.name, url: entry.url!, time: Date.now(), type: entry.fileType }, ...prev].slice(0, 100);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const resolveUrl = useCallback(
    (entry: UploadEntry, first: { src?: string; publicUrl?: string }) => {
      if (entry.externalUrl) return entry.externalUrl;
      const opts = optsRef.current;
      const id = (first?.src || "").replace(/^\/file\//, "");
      if (first?.publicUrl) return first.publicUrl;
      const base = opts.useCustomUrl
        ? opts.customUrlPrefix.replace(/\/?$/, "/")
        : urlPrefix || `${location.origin}/file/`;
      return `${base.replace(/\/?$/, "/")}${id}`;
    },
    [urlPrefix],
  );

  const scheduleRetry = useCallback((key: string, attempt: number) => {
    const timer = window.setTimeout(() => {
      retryTimers.current.delete(key);
      const entry = itemsRef.current.find((it) => it.key === key);
      const opts = optsRef.current;
      if (!entry || !opts.autoRetry || entry.status !== "error") return;
      queueRef.current.push(key);
      void pumpRef.current();
    }, RETRY_DELAY);
    retryTimers.current.set(key, timer);
    patch(key, { retryCount: attempt, error: `${itemsRef.current.find((i) => i.key === key)?.error || "上传失败"}（${RETRY_DELAY / 1000}s 后自动重试 ${attempt}/${MAX_AUTO_RETRY}）` });
  }, [patch]);

  const runOne = useCallback(
    async (key: string) => {
      const stored = fileMap.get(key);
      const entry = itemsRef.current.find((it) => it.key === key);
      if (!stored || !entry) return;
      const opts = optsRef.current;
      const controller = new AbortController();
      aborts.current.set(key, controller);

      // 目标目录与渠道在此处即时计算，避免依赖上一轮 setState 的时序
      const targetFolder = stored.externalUrl ? opts.uploadFolder : joinUploadFolder(opts.uploadFolder || "", getRelativeDirectory(stored.relativePath));
      const targetChannel = stored.externalUrl ? "external" : entry.channel || opts.uploadChannel;

      patch(key, { status: "uploading", progress: 0, error: undefined, folder: targetFolder, channel: targetChannel });

      try {
        const result = await uploadFile(
          stored.file,
          {
            ...opts,
            uploadChannel: targetChannel,
            uploadFolder: targetFolder,
            externalUrl: stored.externalUrl,
          },
          opts.compress,
          {
            signal: controller.signal,
            onProgress: (p, phase) =>
              patch(key, { progress: p, ...(phase === "merge" ? { phase: "正在合并分片…" } : { phase: undefined }) }),
          },
        );
        const first = result[0] || {};
        const url = resolveUrl(entry, first);
        const fileId = entry.externalUrl ? undefined : (first.src || "").replace(/^\/file\//, "");
        const done: UploadEntry = { ...entry, status: "done", progress: 100, fileId, url, error: undefined, phase: undefined };
        patch(key, done);
        pushHistory(done);
        fileMap.delete(key);
      } catch (e) {
        if (isCanceled(e)) {
          patch(key, { status: "pending", progress: 0, error: "已取消" });
          return;
        }
        const message = e instanceof ApiError || e instanceof Error ? e.message : "上传失败";
        patch(key, { status: "error", error: message });
        const attempt = (entry.retryCount || 0) + 1;
        if (opts.autoRetry && !entry.externalUrl && attempt <= MAX_AUTO_RETRY) scheduleRetry(key, attempt);
      } finally {
        aborts.current.delete(key);
      }
    },
    [patch, pushHistory, resolveUrl, scheduleRetry],
  );

  const pump = useCallback(async () => {
    if (pumpingRef.current) return;
    pumpingRef.current = true;
    try {
      for (;;) {
        if (activeRef.current >= MAX_CONCURRENT_UPLOADS) break;
        const key = queueRef.current.shift();
        if (!key) break;
        activeRef.current++;
        void runOne(key).finally(() => {
          activeRef.current = Math.max(0, activeRef.current - 1);
          void pump();
        });
      }
    } finally {
      pumpingRef.current = false;
    }
  }, [runOne]);

  const pumpRef = useRef(pump);
  pumpRef.current = pump;

  const enqueue = useCallback(
    (keys: string[]) => {
      queueRef.current.push(...keys);
      void pumpRef.current();
    },
    [],
  );

  const add = useCallback(
    (entries: UploadEntryFile[]) => {
      if (!entries.length) return [];
      const created: UploadEntry[] = entries.map(({ file, relativePath }) => {
        const key = nextKey();
        fileMap.set(key, { file, relativePath });
        return {
          key,
          name: file.name,
          size: file.size,
          status: "pending",
          progress: 0,
          fileType: file.type,
          relativePath,
        };
      });
      commit((prev) => [...prev, ...created]);
      return created;
    },
    [commit],
  );

  const addFiles = useCallback(
    (files: File[]) => add(files.map((file) => ({ file, relativePath: file.name }))),
    [add],
  );

  const addExternalUrls = useCallback(
    (urls: string[]) => {
      const valid = urls.map((u) => u.trim()).filter((u) => /^https?:\/\/[^\s]+$/.test(u));
      if (!valid.length) return [];
      const created: UploadEntry[] = valid.map((url) => {
        const key = nextKey();
        const name = url.split("/").pop()?.split("?")[0] || `external-${key}`;
        fileMap.set(key, { file: new File([], name, { type: "text/plain" }), relativePath: name, externalUrl: url });
        return {
          key,
          name,
          size: 0,
          status: "pending" as const,
          progress: 0,
          fileType: "text/plain",
          channel: "external",
          externalUrl: url,
        };
      });
      commit((prev) => [...prev, ...created]);
      return created;
    },
    [commit],
  );

  const remove = useCallback(
    (key: string) => {
      aborts.current.get(key)?.abort();
      aborts.current.delete(key);
      const timer = retryTimers.current.get(key);
      if (timer) window.clearTimeout(timer);
      retryTimers.current.delete(key);
      fileMap.delete(key);
      queueRef.current = queueRef.current.filter((k) => k !== key);
      commit((prev) => prev.filter((it) => it.key !== key));
    },
    [commit],
  );

  const clearDone = useCallback(() => {
    commit((prev) => prev.filter((it) => it.status !== "done"));
  }, [commit]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  }, []);

  /** 把待上传项按当前设置计算目标目录后入队 */
  const start = useCallback(
    async (opts: UploadOptions) => {
      optsRef.current = opts;
      const targets = itemsRef.current.filter((it) => it.status === "pending" || it.status === "error");
      if (!targets.length) return;
      const targetKeys = new Set(targets.map((t) => t.key));

      // 目录与渠道会在 runOne 中即时计算，这里只重置状态
      commit((prev) =>
        prev.map((it) => {
          if (!targetKeys.has(it.key)) return it;
          const stored = fileMap.get(it.key);
          return {
            ...it,
            status: "pending" as const,
            error: undefined,
            retryCount: 0,
            folder:
              stored && !stored.externalUrl
                ? joinUploadFolder(opts.uploadFolder || "", getRelativeDirectory(stored.relativePath))
                : opts.uploadFolder,
          };
        }),
      );
      enqueue(targets.map((t) => t.key));
    },
    [commit, enqueue],
  );

  const retry = useCallback(
    async (key: string, opts: UploadOptions) => {
      optsRef.current = opts;
      patch(key, { status: "pending", error: undefined, retryCount: 0 });
      enqueue([key]);
    },
    [enqueue, patch],
  );

  const retryFailed = useCallback(
    async (opts: UploadOptions) => {
      optsRef.current = opts;
      const keys = itemsRef.current.filter((it) => it.status === "error").map((it) => it.key);
      if (!keys.length) return;
      commit((prev) => prev.map((it) => (keys.includes(it.key) ? { ...it, status: "pending" as const, error: undefined, retryCount: 0 } : it)));
      enqueue(keys);
    },
    [commit, enqueue],
  );

  const addFromUrl = useCallback(
    async (urls: string[]) => {
      const valid = urls.map((u) => u.trim()).filter((u) => /^https?:\/\/[^\s]+$/.test(u));
      if (!valid.length) return;
      const files: File[] = [];
      for (const url of valid) {
        const { blob, name } = await api.fetchRemote(url);
        files.push(new File([blob], name, { type: blob.type }));
      }
      addFiles(files);
    },
    [addFiles],
  );

  return { items, history, add, addFiles, addExternalUrls, remove, clearDone, clearHistory, start, addFromUrl, retry, retryFailed };
}