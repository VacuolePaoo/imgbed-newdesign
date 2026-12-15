"use client";

import { Chip, toast } from "@heroui/react";
import { Check } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader, SiteHeader } from "@/components/shell";
import { AnnouncementModal } from "@/components/upload/announcement-modal";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { DropZone } from "@/components/upload/drop-zone";
import { ExternalLinks } from "@/components/upload/external-links";
import { UploadHistory } from "@/components/upload/upload-history";
import { UploadQueue } from "@/components/upload/upload-queue";
import { UploadSettingsDrawer } from "@/components/upload/upload-settings-drawer";
import { UrlFetchBar } from "@/components/upload/url-fetch-bar";
import { loadUploadOptions, saveUploadOptions, useUploader, type UploadOptions } from "@/hooks/use-uploader";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api";
import { filesToUploadEntries, type UploadEntryFile } from "@/lib/directory";
import type { Channels } from "@/types/api";

export default function UploadPage() {
  const { state, loading: sessionLoading } = useSession();
  const { config } = useSite();
  const { t } = useI18n();
  const [channels, setChannels] = useState<Channels | null>(null);
  const [dirSuggestions, setDirSuggestions] = useState<string[]>([]);
  const [opts, setOpts] = useState<UploadOptions>(loadUploadOptions);
  const [dragOver, setDragOver] = useState(false);
  const uploader = useUploader(config?.urlPrefix as string | undefined);

  // 持久化设置
  useEffect(() => saveUploadOptions(opts), [opts]);

  // 用户鉴权：userRequired 且未登录 → /login
  useEffect(() => {
    if (sessionLoading) return;
    if (state?.userRequired && !state.valid) window.location.href = "/login";
  }, [sessionLoading, state]);

  // 渠道与目录建议
  useEffect(() => {
    if (!state?.valid && state?.userRequired) return;
    void api.channels().then(setChannels).catch(() => setChannels(null));
    void api
      .directoryTree()
      .then((r) => setDirSuggestions(flatten(r.tree)))
      .catch(() => setDirSuggestions([]));
  }, [state?.valid, state?.userRequired]);

  const expiryOptions = useMemo(() => {
    const fe = config?.fileExpiry;
    return fe?.enabled ? fe.options || [] : [];
  }, [config]);

  const linkOpts = useMemo(
    () => ({ urlPrefix: config?.urlPrefix as string | undefined, useCustomUrl: opts.useCustomUrl, customUrlPrefix: opts.customUrlPrefix }),
    [config?.urlPrefix, opts.useCustomUrl, opts.customUrlPrefix],
  );

  const addFiles = useCallback(
    (entries: UploadEntryFile[]) => {
      if (!entries.length) return;
      uploader.add(entries);
      void uploader.start(opts);
    },
    [uploader, opts],
  );

  // 粘贴板：文件直接入队，纯链接自动抓取后入队
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      if (e.clipboardData?.files?.length) {
        e.preventDefault();
        addFiles(filesToUploadEntries(e.clipboardData.files));
        return;
      }
      const text = e.clipboardData?.getData("text")?.trim();
      if (!text || !/^https?:\/\/\S+$/i.test(text)) return;
      e.preventDefault();
      void uploader
        .addFromUrl([text])
        .then(() => uploader.start(opts))
        .then(() => toast.success("链接内容已加入上传队列"))
        .catch(() => toast.danger("无法获取该链接的内容"));
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles, uploader, opts]);

  // 全窗口拖放高亮
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) setDragOver(true);
    };
    const leave = () => setDragOver(false);
    window.addEventListener("dragenter", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", leave);
    return () => {
      window.removeEventListener("dragenter", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", leave);
    };
  }, []);

  return (
    <>
      <SiteHeader />
      <BackgroundLayer value={config?.uploadBkImg} interval={config?.bkInterval} opacity={config?.bkOpacity} />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <PageHeader
          title={t("upload.title")}
          description={t("upload.desc")}
          actions={
            <>
              {config?.fileExpiry?.enabled && <Chip size="sm" variant="soft" color="accent">支持有效期</Chip>}
              <UploadSettingsDrawer
                value={opts}
                onChange={(p) => setOpts((o) => ({ ...o, ...p }))}
                channels={channels}
                expiryOptions={expiryOptions}
                dirSuggestions={dirSuggestions}
              />
            </>
          }
        />

        <div className="flex flex-col gap-5">
          {!opts.externalMode && <DropZone onFiles={addFiles} className={dragOver ? "ring-2 ring-accent" : ""} />}
          {opts.externalMode && (
            <ExternalLinks
              onAdd={(urls) => {
                uploader.addExternalUrls(urls);
                void uploader.start(opts);
              }}
            />
          )}
          <UrlFetchBar
            onSubmit={async (url) => {
              try {
                await uploader.addFromUrl([url]);
                toast.success("已加入上传队列");
                void uploader.start(opts);
              } catch {
                toast.danger("无法获取该链接的内容");
              }
            }}
          />
          <UploadQueue
            items={uploader.items}
            linkOpts={linkOpts}
            defaultFormat={opts.copyFormat}
            onRemove={uploader.remove}
            onRetry={(k) => void uploader.retry(k, opts)}
            onClearDone={uploader.clearDone}
            onCopied={() => toast.success("已复制全部链接")}
          />
          <UploadHistory history={uploader.history} onClear={uploader.clearHistory} onCopy={(t) => void navigator.clipboard.writeText(t)} />
        </div>
        <AnnouncementModal />
      </main>
    </>
  );
}

function flatten(node: { path: string; children?: { path: string }[] }, acc: string[] = []): string[] {
  if (node.path) acc.push(node.path);
  node.children?.forEach((c) => flatten(c as never, acc));
  return acc;
}
