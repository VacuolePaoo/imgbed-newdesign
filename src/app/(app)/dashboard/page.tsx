"use client";

import { Spinner, toast } from "@heroui/react";
import type { Selection } from "@heroui/react";
import { FolderX, RefreshCw, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, PageHeader, SiteHeader } from "@/components/shell";
import { BatchBar } from "@/components/files/batch-bar";
import { BatchMoveDialog } from "@/components/files/batch-move-dialog";
import { BrowserToolbar, type ViewMode } from "@/components/files/browser-toolbar";
import { FileCard } from "@/components/files/file-card";
import { FolderCard } from "@/components/files/folder-card";
import { FileDetailDrawer } from "@/components/files/file-detail-drawer";
import { FileTable } from "@/components/files/file-table";
import { useFileBrowser } from "@/hooks/use-file-browser";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { api, fileUrl } from "@/lib/api";
import type { Channels, FileItem } from "@/types/api";

export default function DashboardPage() {
  const { isAdmin, loading: sessionLoading } = useSession();
  const { config } = useSite();
  const browser = useFileBrowser();
  const [view, setView] = useState<ViewMode>("grid");
  const [selected, setSelected] = useState<Selection>(new Set());
  const [detail, setDetail] = useState<FileItem | null>(null);
  const [channels, setChannels] = useState<Channels | null>(null);

  useEffect(() => {
    if (!sessionLoading && !isAdmin) window.location.href = "/login";
  }, [isAdmin, sessionLoading]);

  useEffect(() => {
    const saved = localStorage.getItem("viewMode");
    if (saved === "grid" || saved === "list") setView(saved);
  }, []);

  useEffect(() => {
    void api.channels(true).then(setChannels).catch(() => setChannels(null));
  }, []);

  const changeView = useCallback((v: ViewMode) => {
    setView(v);
    localStorage.setItem("viewMode", v);
  }, []);

  const selectedIds = selected === "all" ? browser.files.map((f) => f.name) : Array.from(selected).map(String);
  const urlPrefix = config?.urlPrefix as string | undefined;

  async function copyLinks(ids: string[]) {
    if (!ids.length) return;
    const urls = ids.map((id) => fileUrl(urlPrefix, id));
    await navigator.clipboard.writeText(urls.join("\n"));
    toast.success(`已复制 ${urls.length} 个链接`);
    setSelected(new Set());
  }

  async function batchDelete() {
    if (!selectedIds.length) return;
    if (!window.confirm(`确定删除 ${selectedIds.length} 个文件？此操作不可撤销。`)) return;
    try {
      await api.deleteBatch(selectedIds);
      toast.success("批量删除成功");
      setSelected(new Set());
      await browser.refresh();
    } catch {
      toast.danger("部分文件删除失败");
      await browser.refresh();
    }
  }

  async function batchSetListType(type: "block" | "white") {
    if (!selectedIds.length) return;
    const verb = type === "block" ? "屏蔽" : "加入白名单";
    if (!window.confirm(`确定${verb} ${selectedIds.length} 个文件？`)) return;
    let ok = 0;
    for (const id of selectedIds) {
      try {
        await api.setListType(id, type);
        ok++;
      } catch { /* 继续 */ }
    }
    if (ok) toast.success(`已${verb} ${ok} 个文件`);
    if (ok < selectedIds.length) toast.warning(`${selectedIds.length - ok} 个文件操作失败`);
    setSelected(new Set());
    await browser.refresh();
  }

  const toggle = (name: string) => () => {
    setSelected((prev) => {
      if (prev === "all") return new Set(browser.files.map((f) => f.name).filter((n) => n !== name));
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  if (sessionLoading) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-[60vh] items-center justify-center">
          <Spinner size="lg" />
        </main>
      </>
    );
  }

  if (!isAdmin) return null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <PageHeader
          title="文件管理"
          description={browser.indexed ? `共 ${browser.total} 个文件` : "索引正在构建，搜索结果可能不准确"}
          actions={
            <button
              type="button"
              onClick={() => void browser.refresh()}
              className="rounded-lg p-2 text-muted hover:bg-surface hover:text-foreground"
              aria-label="刷新"
            >
              <RefreshCw className={`size-4 ${browser.loading ? "animate-spin" : ""}`} />
            </button>
          }
        />

        <div className="mb-4">
          <BrowserToolbar
            dir={browser.dir}
            onDir={browser.setDir}
            search={browser.search}
            onSearch={browser.setSearch}
            recursive={browser.recursive}
            onRecursive={browser.setRecursive}
            view={view}
            onView={changeView}
            filters={browser.filters}
            onFilters={browser.setFilters}
            sort={browser.sort}
            onSort={browser.setSort}
            channels={channels}
          />
        </div>

        {browser.directories.length > 0 && !browser.search && (
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-medium text-muted">文件夹</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {browser.directories.map((d) => (
                <FolderCard
                  key={d}
                  name={d}
                  selected={false}
                  onToggle={() => {}}
                  onOpen={() => browser.setDir(d)}
                  onChanged={() => void browser.refresh()}
                  urlPrefix={urlPrefix}
                />
              ))}
            </div>
          </section>
        )}

        {browser.loading ? (
          <div className="flex justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : browser.files.length === 0 && browser.directories.length === 0 ? (
          <EmptyState
            icon={<FolderX className="size-6" />}
            title={browser.search ? "没有匹配的文件" : "这里还没有文件"}
            description={browser.search ? "换个关键词试试，或用 #标签 搜索" : "上传第一个文件开始使用"}
            action={
              !browser.search && (
                <a href="/" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
                  <Upload className="size-4" /> 去上传
                </a>
              )
            }
          />
        ) : view === "grid" ? (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {browser.files.map((f) => (
              <FileCard
                key={f.name}
                item={f}
                selected={selected === "all" || selected.has(f.name)}
                onToggle={toggle(f.name)}
                onOpen={() => setDetail(f)}
              />
            ))}
          </section>
        ) : (
          <FileTable files={browser.files} selected={selected} onSelectionChange={setSelected} onOpen={setDetail} />
        )}

        <BatchBar
          selected={selected}
          onClear={() => setSelected(new Set())}
          onDelete={() => void batchDelete()}
          onMove={<BatchMoveDialog ids={selectedIds} onDone={() => { setSelected(new Set()); void browser.refresh(); }} />}
          onCopyLinks={() => void copyLinks(selectedIds)}
          onSetListType={(type) => void batchSetListType(type)}
        />

        <FileDetailDrawer
          item={detail}
          urlPrefix={urlPrefix}
          onClose={() => setDetail(null)}
          onChanged={() => void browser.refresh()}
        />
      </main>
    </>
  );
}
