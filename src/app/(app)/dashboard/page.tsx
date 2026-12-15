"use client";

import { Button, Spinner, toast } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Selection } from "@heroui/react";
import { FolderX, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, PageHeader, SiteFooter, SiteHeader } from "@/components/shell";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { BatchBar } from "@/components/files/batch-bar";
import { BatchMoveDialog } from "@/components/files/batch-move-dialog";
import { BatchTagDialog } from "@/components/files/batch-tag-dialog";
import { AITagPanel } from "@/components/files/ai-tag-panel";
import { MobileActionSheet, type SheetAction } from "@/components/files/mobile-action-sheet";
import { MobileDirectoryDrawer } from "@/components/files/mobile-directory-drawer";
import { BrowserToolbar, type ViewMode } from "@/components/files/browser-toolbar";
import { DragSelectArea } from "@/components/files/drag-select-area";
import { FileCard } from "@/components/files/file-card";
import { FolderCard } from "@/components/files/folder-card";
import { FileDetailDrawer } from "@/components/files/file-detail-drawer";
import { FileTable } from "@/components/files/file-table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useFileBrowser } from "@/hooks/use-file-browser";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { api, fileUrl, previewUrl } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { downloadZip } from "@/lib/zip";
import type { Channels, FileItem } from "@/types/api";

export default function DashboardPage() {
  const { isAdmin, loading: sessionLoading } = useSession();
  const { config } = useSite();
  const { t } = useI18n();
  const browser = useFileBrowser();
  const [view, setView] = useState<ViewMode>("grid");
  const [selected, setSelected] = useState<Selection>(new Set());
  const [detail, setDetail] = useState<FileItem | null>(null);
  const [channels, setChannels] = useState<Channels | null>(null);
  const [pending, setPending] = useState<null | { kind: "delete" } | { kind: "list"; type: "block" | "white" }>(null);
  const [tagOpen, setTagOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [dirsOpen, setDirsOpen] = useState(false);
  const [sheetItem, setSheetItem] = useState<FileItem | null>(null);
  const [singleDelete, setSingleDelete] = useState<FileItem | null>(null);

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
    setPending(null);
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
    setPending(null);
    const verb = type === "block" ? "屏蔽" : "加入白名单";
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

  async function zipSelected() {
    if (!selectedIds.length) return;
    setZipping(true);
    try {
      const entries = selectedIds.map((id) => ({ name: id.split("/").pop() || id, url: fileUrl(urlPrefix, id) }));
      await downloadZip(entries, `files-${Date.now()}`);
      toast.success(`已打包 ${entries.length} 个文件`);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "打包失败");
    } finally {
      setZipping(false);
    }
  }

  const handleSheetAction = (id: string) => {
    const item = sheetItem;
    if (!item) return;
    if (id === "preview") setDetail(item);
    if (id === "copy") void copyLinks([item.name]);
    if (id === "tag") {
      setSelected(new Set([item.name]));
      setTagOpen(true);
    }
    if (id === "download") window.open(previewUrl(item.name), "_blank");
    if (id === "delete") setSingleDelete(item);
  };

  async function deleteSingle() {
    const item = singleDelete;
    setSingleDelete(null);
    if (!item) return;
    try {
      await api.deleteOne(item.name);
      toast.success("已删除");
      await browser.refresh();
    } catch {
      toast.danger("删除失败");
    }
  }

  const sheetActions: SheetAction[] = [
    { id: "preview", label: "查看详情", icon: "preview" },
    { id: "copy", label: "复制链接", icon: "copy" },
    { id: "tag", label: "编辑标签", icon: "tag" },
    { id: "download", label: "下载文件", icon: "download" },
    { id: "delete", label: "删除文件", icon: "delete", danger: true },
  ];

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
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex min-h-[60vh] flex-1 items-center justify-center">
          <Spinner size="lg" />
        </main>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <BackgroundLayer value={config?.adminBkImg} interval={config?.bkInterval} opacity={config?.bkOpacity} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <PageHeader
          title={t("files.title")}
          description={browser.indexed ? t("files.total", { n: browser.total }) : "索引正在构建，搜索结果可能不准确"}
          actions={
            <Button size="sm" variant="secondary" isPending={browser.loading} onPress={() => void browser.refresh()}>
              <RefreshCw className="size-3.5" />
              刷新
            </Button>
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
            onOpenDirs={() => setDirsOpen(true)}
          />
        </div>

        {browser.directories.length > 0 && !browser.search && (
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-medium text-muted">文件夹</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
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
                <Link href="/" className={buttonVariants({ variant: "primary" })}>
                  <Upload className="size-4" /> 去上传
                </Link>
              )
            }
          />
        ) : view === "grid" ? (
          <section className="relative">
            <DragSelectArea
              className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
              onSelect={(ids, additive) =>
                setSelected((prev) => {
                  const base = additive && prev !== "all" ? new Set(prev) : new Set<string>();
                  ids.forEach((id) => base.add(id));
                  return base;
                })
              }
            >
              {browser.files.map((f) => (
                <FileCard
                  key={f.name}
                  item={f}
                  selected={selected === "all" || selected.has(f.name)}
                  onToggle={toggle(f.name)}
                  onOpen={() => setDetail(f)}
                  onLongPress={() => setSheetItem(f)}
                />
              ))}
            </DragSelectArea>
          </section>
        ) : (
          <FileTable files={browser.files} selected={selected} onSelectionChange={setSelected} onOpen={setDetail} />
        )}

        {browser.hasMore && (
          <div className="mt-6 flex flex-col items-center gap-2">
            <Button variant="secondary" isPending={browser.loadingMore} onPress={() => void browser.loadMore()}>
              {t("files.loadMore")}
            </Button>
            <p className="text-xs text-muted">
              已显示 {browser.loaded} / 共 {browser.total} 个文件
            </p>
          </div>
        )}

        <BatchBar
          selected={selected}
          onClear={() => setSelected(new Set())}
          onDelete={() => setPending({ kind: "delete" })}
          onMove={<BatchMoveDialog ids={selectedIds} onDone={() => { setSelected(new Set()); void browser.refresh(); }} />}
          onCopyLinks={() => void copyLinks(selectedIds)}
          onSetListType={(type) => setPending({ kind: "list", type })}
          onTag={() => setTagOpen(true)}
          onAI={() => setAiOpen(true)}
          onZip={() => void zipSelected()}
          zipping={zipping}
        />

        <BatchTagDialog
          isOpen={tagOpen}
          onOpenChange={setTagOpen}
          ids={selectedIds}
          onDone={() => {
            setSelected(new Set());
            void browser.refresh();
          }}
        />
        <AITagPanel
          isOpen={aiOpen}
          onOpenChange={setAiOpen}
          files={browser.files.filter((f) => selectedIds.includes(f.name))}
          onApplied={() => void browser.refresh()}
        />

        <ConfirmDialog
          isOpen={pending !== null}
          onOpenChange={(open) => !open && setPending(null)}
          title={pending?.kind === "list" ? `确定${pending.type === "block" ? "屏蔽" : "加入白名单"}这些文件？` : `删除 ${selectedIds.length} 个文件？`}
          description={
            pending?.kind === "list"
              ? `${selectedIds.length} 个文件将更新访问状态，可在文件详情中单独调整。`
              : "删除后文件会从存储与索引中移除，链接立即失效，操作不可撤销。"
          }
          confirmLabel={pending?.kind === "list" ? "确认操作" : "删除文件"}
          onConfirm={() => (pending?.kind === "list" ? void batchSetListType(pending.type) : void batchDelete())}
        />

        <FileDetailDrawer
          item={detail}
          urlPrefix={urlPrefix}
          onClose={() => setDetail(null)}
          onChanged={() => void browser.refresh()}
        />

        <MobileActionSheet
          isOpen={sheetItem !== null}
          onOpenChange={(open) => !open && setSheetItem(null)}
          title={sheetItem?.metadata.FileName ?? sheetItem?.name ?? ""}
          actions={sheetActions}
          onAction={handleSheetAction}
        />

        <MobileDirectoryDrawer
          isOpen={dirsOpen}
          onOpenChange={setDirsOpen}
          current={browser.dir}
          onSelect={browser.setDir}
        />

        <ConfirmDialog
          isOpen={singleDelete !== null}
          onOpenChange={(open) => !open && setSingleDelete(null)}
          title="删除这个文件？"
          description={`将删除 ${singleDelete?.metadata.FileName ?? singleDelete?.name ?? ""}，链接会立即失效。`}
          confirmLabel="删除文件"
          onConfirm={() => void deleteSingle()}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
