"use client";

import { Chip, ListBox, Select, SearchField, Spinner } from "@heroui/react";
import { ImageOff } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, formatDate, formatBytes } from "@/lib/api";
import type { FileItem, PublicListResult } from "@/types/api";
import { SiteHeader } from "@/components/shell";
import { FileThumb } from "@/components/files/file-thumb";

const PAGE = 24;
const TYPES = [
  { id: "all", label: "全部" },
  { id: "image", label: "图片" },
  { id: "video", label: "视频" },
  { id: "audio", label: "音频" },
  { id: "other", label: "其他" },
];

export default function PublicBrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ dir?: string }>;
}) {
  const [dir, setDir] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [data, setData] = useState<PublicListResult | null>(null);
  const [items, setItems] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void searchParams.then((p) => setDir(p.dir ?? ""));
  }, [searchParams]);

  async function load(reset: boolean) {
    if (dir === null) return;
    setLoading(true);
    if (reset) {
      setItems([]);
      setError(null);
    }
    try {
      const start = reset ? 0 : items.length;
      const res = await api.publicList({ dir, start, count: PAGE, search: search || undefined, type: type === "all" ? undefined : type });
      setData(res);
      setItems((prev) => (reset ? res.files : [...prev, ...res.files]));
    } catch (e) {
      setError(e instanceof ApiError && e.status === 403 ? "该目录未开放公开浏览" : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, search, type]);

  useEffect(() => {
    function onScroll() {
      if (loading || !data) return;
      if (items.length >= data.totalCount) return;
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 400) void load(false);
    }
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, data, items.length]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{dir ? decodeURIComponent(dir) : "公开文件"}</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchField aria-label="搜索" value={search} onChange={setSearch} className="w-56">
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="搜索" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
            <Select aria-label="类型" selectedKey={type} onSelectionChange={(k) => k && setType(String(k))}>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {TYPES.map((t) => (
                    <ListBox.Item key={t.id} id={t.id}>
                      {t.label}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        </div>

        {error && (
          <div className="flex flex-col items-center gap-2 py-20 text-center text-muted">
            <ImageOff className="size-8" />
            {error}
          </div>
        )}

        {data?.directories?.length ? (
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-medium text-muted">文件夹</h2>
            <div className="flex flex-wrap gap-2">
              {data.directories.map((d) => (
                <a key={d} href={`/browse?dir=${encodeURIComponent(d.replace(/^\/+|\/+$/g, ""))}`} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-surface">
                  📁 {d.split("/").pop()}
                </a>
              ))}
            </div>
          </section>
        ) : null}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((f) => (
            <FileCardPublic key={f.name} item={f} />
          ))}
        </section>

        {loading && (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        )}
        {!loading && data && items.length >= data.totalCount && items.length > 0 && (
          <p className="py-8 text-center text-sm text-muted">已全部加载（{items.length} 项）</p>
        )}
      </main>
    </>
  );
}

function FileCardPublic({ item }: { item: FileItem }) {
  const name = item.metadata.FileName ?? item.name;
  return (
    <a href={`/file/${item.name.split("/").map(encodeURIComponent).join("/")}`} target="_blank" className="group overflow-hidden rounded-xl border border-border bg-surface">
      <div className="aspect-square overflow-hidden">
        <FileThumb id={item.name} meta={item.metadata} className="size-full object-cover transition-transform group-hover:scale-105" />
      </div>
      <div className="p-2.5">
        <p className="truncate text-sm" title={name}>
          {name}
        </p>
        <p className="text-xs text-muted">
          {formatBytes(item.metadata.FileSizeBytes ?? Number(item.metadata.FileSize))} · {formatDate(item.metadata.TimeStamp)}
        </p>
      </div>
    </a>
  );
}
