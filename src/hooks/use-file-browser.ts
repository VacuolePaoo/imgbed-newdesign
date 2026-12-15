"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  loading: boolean;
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
}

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

export function useFileBrowser(): FileBrowser {
  const [raw, setRaw] = useState<FileItem[]>([]);
  const [directories, setDirectories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [indexed, setIndexed] = useState(true);
  const [dir, setDir] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<{ field: SortField; order: SortOrder }>({ field: "time", order: "desc" });
  const [recursive, setRecursive] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { keyword, include, exclude } = parseSearch(search);
      const res = await api.list({
        dir,
        count: -1,
        search: keyword || undefined,
        recursive: recursive || undefined,
        includeTags: include.join(",") || undefined,
        excludeTags: exclude.join(",") || undefined,
        channel: filters.channel,
        channelName: filters.channelName,
        listType: filters.listType,
        fileType: filters.fileType,
      });
      setRaw(res.files || []);
      setDirectories(res.directories || []);
      setTotal(res.totalCount ?? res.files?.length ?? 0);
      setIndexed(res.isIndexedResponse !== false);
    } finally {
      setLoading(false);
    }
  }, [dir, search, filters, recursive]);

  useEffect(() => {
    void refresh();
  }, [refresh, tick]);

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
    loading,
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
  };
}
