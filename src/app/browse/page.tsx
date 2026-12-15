"use client";

import { Button, ListBox, Select, SearchField, Spinner } from "@heroui/react";
import { ChevronRight, Folder, ImageOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { FileItem, PublicListResult } from "@/types/api";
import { SiteFooter, SiteHeader } from "@/components/shell";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { Lightbox } from "@/components/browse/lightbox";
import { PublicCard } from "@/components/browse/public-card";
import { useSite } from "@/hooks/use-site";
import { useI18n } from "@/lib/i18n";

const PAGE = 24;
const TYPES = [
  { id: "all", label: "全部类型" },
  { id: "image", label: "图片" },
  { id: "video", label: "视频" },
  { id: "audio", label: "音频" },
  { id: "other", label: "其他" },
];

/** 当前目录：优先路径 /browse/a/b（兼容旧版），其次 ?dir= 查询参数 */
function readLocationDir(): string {
  const path = decodeURIComponent(window.location.pathname.replace(/\/+$/, ""));
  if (path.startsWith("/browse/") && path.length > "/browse/".length) {
    return path.slice("/browse/".length).replace(/^\/+|\/+$/g, "");
  }
  const q = new URLSearchParams(window.location.search).get("dir");
  return q ? decodeURIComponent(q).replace(/^\/+|\/+$/g, "") : "";
}

export default function PublicBrowsePage() {
  const [dir, setDir] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [data, setData] = useState<PublicListResult | null>(null);
  const [items, setItems] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const { t } = useI18n();
  const { config } = useSite();

  useEffect(() => {
    setDir(readLocationDir());
  }, []);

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
      setError(e instanceof ApiError && e.status === 403 ? "该目录未开放公开浏览" : "加载失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, search, type]);

  const segments = (dir || "").split("/").filter(Boolean);
  const total = data?.totalCount ?? 0;
  const hasMore = !!data && items.length < total;
  const atRoot = !dir;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <BackgroundLayer value={config?.uploadBkImg} interval={config?.bkInterval} opacity={config?.bkOpacity} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-separator pb-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight">
              {atRoot ? t("browse.title") : segments[segments.length - 1]}
            </h1>
            <nav className="mt-1.5 flex flex-wrap items-center gap-1 text-sm text-muted" aria-label="目录路径">
              <Link href="/browse" className="hover:text-foreground">
                {t("browse.title")}
              </Link>
              {segments.map((seg, i) => (
                <span key={i} className="flex items-center gap-1">
                  <ChevronRight className="size-3.5" aria-hidden />
                  {i === segments.length - 1 ? (
                    <span className="text-foreground">{seg}</span>
                  ) : (
                    <Link href={`/browse/${segments.slice(0, i + 1).map(encodeURIComponent).join("/")}`} className="hover:text-foreground">
                      {seg}
                    </Link>
                  )}
                </span>
              ))}
              {data ? <span className="ml-2 font-mono text-xs tabular-nums">{t("browse.filesCount", { n: total })}</span> : null}
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchField aria-label="搜索文件名" value={search} onChange={setSearch} className="w-52">
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="搜索文件名" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
            <Select aria-label="文件类型" selectedKey={type} onSelectionChange={(k) => k && setType(String(k))} className="w-32">
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {TYPES.map((item) => (
                    <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                      {item.label}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        </div>

        {data?.directories?.length ? (
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-medium text-muted">{t("browse.dir")}</h2>
            <div className="flex flex-wrap gap-2">
              {data.directories.map((d) => {
                const next = d.replace(/^\/+|\/+$/g, "");
                const label = next.split("/").pop() || next;
                return (
                  <Link
                    key={d}
                    href={`/browse/${next.split("/").map(encodeURIComponent).join("/")}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm hover:border-foreground/30"
                  >
                    <Folder className="size-4 text-accent" strokeWidth={1.75} />
                    {label}
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {error ? (
          <div className="flex flex-col items-center gap-2 py-20 text-center text-muted">
            <ImageOff className="size-7" strokeWidth={1.5} />
            <p className="text-sm">{error}</p>
            <Link href="/" className="text-sm text-accent hover:underline">
              返回上传页
            </Link>
          </div>
        ) : !loading && items.length === 0 && data ? (
          <p className="py-20 text-center text-sm text-muted">{search || type !== "all" ? "没有符合条件的文件" : "这里还没有公开文件"}</p>
        ) : (
          <section className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">
            {items.map((f, i) => (
              <PublicCard key={f.name} item={f} onOpen={() => setViewing(i)} />
            ))}
          </section>
        )}

        {viewing !== null && (
          <Lightbox items={items} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
        )}

        {loading && (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        )}
        <div className="flex flex-col items-center gap-2 py-8">
          {hasMore && !loading && (
            <Button variant="secondary" size="sm" onPress={() => void load(false)}>
              {t("files.loadMore")}（{items.length}/{total}）
            </Button>
          )}
          {!loading && data && items.length > 0 && !hasMore && (
            <p className="font-mono text-xs tabular-nums text-muted">已全部加载 · {items.length} 项</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}