"use client";

import { useCallback, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { uploadFile, UploadError, type CompressConfig, type UploadParams } from "@/lib/upload";
import type { UploadEntry } from "@/components/upload/upload-item";

export interface UploadOptions extends UploadParams {
  compress: CompressConfig;
  useCustomUrl: boolean;
  customUrlPrefix: string;
  copyFormat: "url" | "md" | "html" | "ubb";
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
};

const STORAGE_KEY = "uploadSettings";
const HISTORY_KEY = "uploadHistory";

export function loadUploadOptions(): UploadOptions {
  if (typeof window === "undefined") return DEFAULT_UPLOAD_OPTIONS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_UPLOAD_OPTIONS, ...JSON.parse(raw) } : DEFAULT_UPLOAD_OPTIONS;
  } catch {
    return DEFAULT_UPLOAD_OPTIONS;
  }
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
const fileMap = new Map<string, File>();

interface Uploader {
  items: UploadEntry[];
  history: HistoryItem[];
  add: (files: File[], folder?: string) => void;
  remove: (key: string) => void;
  clearDone: () => void;
  clearHistory: () => void;
  start: (opts: UploadOptions) => Promise<void>;
  addFromUrl: (url: string) => Promise<void>;
  retry: (key: string, opts: UploadOptions) => Promise<void>;
}

export function useUploader(urlPrefix?: string): Uploader {
  const [items, setItems] = useState<UploadEntry[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());

  const patch = useCallback((key: string, p: Partial<UploadEntry>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...p } : it)));
  }, []);

  /** 记录所有尚未完成的条目 key，供 start 在 state 更新前就能取到 */
  const pendingKeys = useRef<Set<string>>(new Set());

  const add = useCallback((files: File[]) => {
    const entries = files.map((f) => {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      fileMap.set(key, f);
      pendingKeys.current.add(key);
      return { key, name: f.name, size: f.size, status: "pending" as const, progress: 0, fileType: f.type };
    });
    setItems((prev) => [...prev, ...entries]);
  }, []);

  const remove = useCallback((key: string) => {
    fileMap.delete(key);
    pendingKeys.current.delete(key);
    setItems((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const clearDone = useCallback(() => {
    setItems((prev) => {
      prev.forEach((it) => it.status === "done" && fileMap.delete(it.key));
      return prev.filter((it) => it.status !== "done");
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  }, []);

  const pushHistory = useCallback((e: UploadEntry) => {
    if (!e.url) return;
    setHistory((prev) => {
      const next = [{ name: e.name, url: e.url!, time: Date.now(), type: e.fileType }, ...prev].slice(0, 100);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const upload = useCallback(
    async (entry: UploadEntry, opts: UploadOptions) => {
      const file = fileMap.get(entry.key);
      if (!file) return;
      patch(entry.key, { status: "uploading", progress: 0, error: undefined });
      try {
        const result = await uploadFile(file, opts, opts.compress, (p, phase) =>
          patch(entry.key, { progress: p, ...(phase === "merge" ? { error: "正在合并分片…" } : {}) }),
        );
        const first = result[0];
        const id = (first?.src || "").replace(/^\/file\//, "");
        const root = opts.useCustomUrl ? opts.customUrlPrefix.replace(/\/?$/, "/") : urlPrefix || `${location.origin}/file/`;
        const url = first?.publicUrl || `${root.replace(/\/?$/, "/")}${id}`;
        const done: UploadEntry = { ...entry, status: "done", progress: 100, fileId: id, url, error: undefined };
        patch(entry.key, done);
        fileMap.delete(entry.key);
        pushHistory(done);
      } catch (e) {
        patch(entry.key, {
          status: "error",
          error: e instanceof UploadError || e instanceof ApiError ? e.message : "上传失败",
        });
      }
    },
    [patch, pushHistory, urlPrefix],
  );

  const start = useCallback(
    async (opts: UploadOptions) => {
      // 从 ref 读取待上传 key，避免闭包里的 items 快照过期
      const keys = Array.from(pendingKeys.current);
      for (const key of keys) {
        pendingKeys.current.delete(key);
        const file = fileMap.get(key);
        if (!file) continue;
        await upload({ key, name: file.name, size: file.size, status: "pending", progress: 0, fileType: file.type }, opts);
      }
    },
    [upload],
  );

  const retry = useCallback(
    async (key: string, opts: UploadOptions) => {
      const it = items.find((x) => x.key === key);
      if (it) await upload(it, opts);
    },
    [items, upload],
  );

  const addFromUrl = useCallback(
    async (url: string) => {
      const { blob, name } = await api.fetchRemote(url);
      add([new File([blob], name, { type: blob.type })]);
    },
    [add],
  );

  return { items, history, add, remove, clearDone, clearHistory, start, addFromUrl, retry };
}
