"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { FileItem } from "@/types/api";

export type SortField = "time" | "size" | "name";
export type SortOrder = "asc" | "desc";

export interface Filters {
  channel?: string;
  channelName?: string;
  listType?: string;
  fileType?: string;
}

interface FileBrowser {
  files: FileItem[];
  directories: string[];
  total: number;
  loaded: number;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  indexed: boolean;
  dir: string;
  search: string;
  filters: Filters;
  sort: { field: SortField; order: SortOrder };
  /** 搜索时是否递归子目录 */
  recursive: boolean;
  setDir: (d: string) => void;
  setSearch: (s: string) => void;
  setFilters: (f: Filters) => void;
  setSort: (s: { field: SortField; order: SortOrder }) => void;
  setRecursive: (v: boolean) => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

const PAGE_SIZE = 60;
const STATE_KEY = "fileBrowserState";

function sizeOf(f: FileItem): number {
  return Number(f.metadata.FileSizeBytes ?? f.metadata.FileSize ?? 0) || 0;
}

/** 解析搜索语法：#tag / -#tag / 关键词 */
function parseSearch(raw: string): { keyword: string; include: string[]; exclude: string[] } {
  const include: string[] = [];
  const exclude: string[] = [];
  const words: string[] = [];
  for (const w of raw.split(/\s+/).filter(Boolean)) {
    if (w.startsWith("-#")) exclude.push(w.slice(2));
    else if (w.startsWith("#")) include.push(w.slice(1));
    else words.push(w);
  }
  return { keyword: words.join(" "), include, exclude };
}

interface Persisted {
  dir?: string;
  search?: string;
  filters?: Filters;
  sort?: { field: SortField; order: SortOrder };
  recursive?: boolean;
}

export function useFileBrowser(): FileBrowser {
  const [raw, setRaw] = useState<FileItem[]>([]);
  const [directories, setDirectories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [indexed, setIndexed] = useState(true);
  const [dir, setDir] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<{ field: SortField; order: SortOrder }>({ field: "time", order: "desc" });
  const [recursive, setRecursive] = useState(false);
  const [restored, setRestored] = useState(false);
  const [tick, setTick] = useState(0);
  const version = useRef(0);

  // 恢复上次浏览状态
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STATE_KEY) || "{}") as Persisted;
      if (saved.dir) setDir(saved.dir);
      if (saved.search) setSearch(saved.search);
      if (saved.filters) setFilters(saved.filters);
      if (saved.sort?.field) setSort(saved.sort);
      if (typeof saved.recursive === "boolean") setRecursive(saved.recursive);
    } catch {
      /* ignore */
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const payload: Persisted = { dir, search, filters, sort, recursive };
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, [restored, dir, search, filters, sort, recursive]);

  const fetchPage = useCallback(
    async (start: number, replace: boolean) => {
      const myVersion = ++version.current;
      if (replace) setLoading(true);
      else setLoadingMore(true);
      try {
        const { keyword, include, exclude } = parseSearch(search);
        const res = await api.list({
          dir,
          start,
          count: PAGE_SIZE,
          search: keyword || undefined,
          recursive: recursive || undefined,
          includeTags: include.join(",") || undefined,
          excludeTags: exclude.join(",") || undefined,
          channel: filters.channel,
          channelName: filters.channelName,
          listType: filters.listType,
          fileType: filters.fileType,
        });
        if (myVersion !== version.current) return;
        const page = res.files || [];
        setRaw((prev) => {
          if (replace) return page;
          const seen = new Set(prev.map((f) => f.name));
          return [...prev, ...page.filter((f) => !seen.has(f.name))];
        });
        setDirectories(res.directories || []);
        const totalCount = res.totalCount ?? page.length;
        setTotal(totalCount);
        const returned = res.returnedCount ?? page.length;
        setIndexed(res.isIndexedResponse !== false);
        setHasMore(returned >= PAGE_SIZE && start + returned < totalCount);
      } finally {
        if (myVersion === version.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [dir, search, filters, recursive],
  );

  const refresh = useCallback(async () => {
    await fetchPage(0, true);
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    await fetchPage(raw.length, false);
  }, [fetchPage, loading, loadingMore, hasMore, raw.length]);

  useEffect(() => {
    if (!restored) return;
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, tick, restored]);

  const files = useMemo(() => {
    const arr = [...raw];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sort.field === "time") cmp = (a.metadata.TimeStamp ?? 0) - (b.metadata.TimeStamp ?? 0);
      else if (sort.field === "size") cmp = sizeOf(a) - sizeOf(b);
      else cmp = (a.metadata.FileName ?? a.name).localeCompare(b.metadata.FileName ?? b.name);
      return sort.order === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [raw, sort]);

  return {
    files,
    directories,
    total,
    loaded: raw.length,
    hasMore,
    loading,
    loadingMore,
    indexed,
    dir,
    search,
    filters,
    sort,
    recursive,
    setDir,
    setSearch,
    setFilters,
    setSort,
    setRecursive,
    refresh,
    loadMore,
  };
}