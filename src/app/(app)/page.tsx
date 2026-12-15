"use client";

import { Card, Tabs, toast } from "@heroui/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader, SiteFooter, SiteHeader } from "@/components/shell";
import { AnnouncementModal } from "@/components/upload/announcement-modal";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { DropZone } from "@/components/upload/drop-zone";
import { ExternalLinks } from "@/components/upload/external-links";
import { UploadHistory } from "@/components/upload/upload-history";
import { UploadQueue } from "@/components/upload/upload-queue";
import { UploadSettingsDrawer } from "@/components/upload/upload-settings-drawer";
import { UrlFetchBar } from "@/components/upload/url-fetch-bar";
import {
  defaultOptionsFromConfig,
  hasSavedUploadOptions,
  loadUploadOptions,
  saveUploadOptions,
  useUploader,
  type UploadOptions,
} from "@/hooks/use-uploader";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api";
import { filesToUploadEntries, type UploadEntryFile } from "@/lib/directory";
import type { Channels } from "@/types/api";

type Mode = "files" | "fetch" | "external";

export default function UploadPage() {
  const { state, loading: sessionLoading } = useSession();
  const { config, ownerName } = useSite();
  const { t } = useI18n();
  const [channels, setChannels] = useState<Channels | null>(null);
  const [dirSuggestions, setDirSuggestions] = useState<string[]>([]);
  const [opts, setOpts] = useState<UploadOptions>(loadUploadOptions);
  const [mode, setMode] = useState<Mode>("files");
  const [dragOver, setDragOver] = useState(false);
  const uploader = useUploader(config?.urlPrefix as string | undefined);
  const hydrated = useRef(false);
  const touched = useRef(false);

  // 后台默认上传设置：本地没保存过用户设置时，以站点配置为准（对齐旧版优先级）
  useEffect(() => {
    if (hydrated.current || !config) return;
    hydrated.current = true;
    if (!hasSavedUploadOptions()) setOpts((o) => ({ ...defaultOptionsFromConfig(config), ...{ copyFormat: o.copyFormat, useCustomUrl: o.useCustomUrl, customUrlPrefix: o.customUrlPrefix } }));
  }, [config]);

  // 仅用户改动后才写回本地，避免首次加载把站点默认值固化成个人设置
  useEffect(() => {
    if (!touched.current) return;
    saveUploadOptions(opts);
  }, [opts]);

  const updateOpts = useCallback((patch: Partial<UploadOptions>) => {
    touched.current = true;
    setOpts((o) => ({ ...o, ...patch }));
  }, []);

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

  // 粘贴板：文件直接入队，纯链接在「链接转存」模式下自动抓取
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      if (e.clipboardData?.files?.length) {
        e.preventDefault();
        addFiles(filesToUploadEntries(e.clipboardData.files));
        return;
      }
      if (mode !== "fetch") return;
      const text = e.clipboardData?.getData("text")?.trim();
      if (!text || !/^https?:\/\/\S+$/i.test(text)) return;
      e.preventDefault();
      void uploader
        .addFromUrl([text])
        .then(() => uploader.start(opts))
        .then(() => toast.success(t("upload.fetchSuccess")))
        .catch(() => toast.danger(t("upload.fetchFailed")));
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles, uploader, opts, mode, t]);

  // 全窗口拖放监听（拖入文件时切回本地文件模式并高亮）
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) {
        setDragOver(true);
        setMode("files");
      }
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

  const MODES: { id: Mode; label: string }[] = [
    { id: "files", label: t("upload.modeFiles") },
    { id: "fetch", label: t("upload.modeFetch") },
    { id: "external", label: t("upload.modeExternal") },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <BackgroundLayer value={config?.uploadBkImg} interval={config?.bkInterval} opacity={config?.bkOpacity} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-10 pt-14 sm:pt-20">
        <PageHeader
          title={ownerName}
          description={t("upload.desc")}
          actions={
            <>
              {config?.fileExpiry?.enabled && <span className="text-xs text-muted">{t("upload.expirySupported")}</span>}
              <UploadSettingsDrawer
                value={opts}
                onChange={updateOpts}
                channels={channels}
                expiryOptions={expiryOptions}
                dirSuggestions={config?.showDirectorySuggestions === false ? [] : dirSuggestions}
              />
            </>
          }
        />

        <div className="flex flex-col gap-5">
          <Tabs selectedKey={mode} onSelectionChange={(k) => setMode(String(k) as Mode)}>
            <Tabs.ListContainer>
              <Tabs.List aria-label={t("upload.modeLabel")}>
                {MODES.map((m) => (
                  <Tabs.Tab key={m.id} id={m.id}>
                    {m.label}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.ListContainer>

            <Tabs.Panel id="files" className="pt-4">
              <DropZone onFiles={addFiles} className={dragOver ? "py-14 ring-2 ring-accent" : "py-14"} />
            </Tabs.Panel>

            <Tabs.Panel id="fetch" className="pt-4">
              <Card>
                <Card.Header className="text-left">
                  <Card.Title className="text-sm font-medium">{t("upload.modeFetch")}</Card.Title>
                  <Card.Description className="text-xs">{t("upload.fetchDesc")}</Card.Description>
                </Card.Header>
                <Card.Content>
                  <UrlFetchBar
                    onSubmit={async (url) => {
                      try {
                        await uploader.addFromUrl([url]);
                        toast.success(t("upload.fetchSuccess"));
                        void uploader.start(opts);
                      } catch {
                        toast.danger(t("upload.fetchFailed"));
                      }
                    }}
                  />
                </Card.Content>
              </Card>
            </Tabs.Panel>

            <Tabs.Panel id="external" className="pt-4">
              <ExternalLinks
                onAdd={(urls) => {
                  uploader.addExternalUrls(urls);
                  void uploader.start(opts);
                }}
              />
            </Tabs.Panel>
          </Tabs>

          <UploadQueue
            items={uploader.items}
            linkOpts={linkOpts}
            defaultFormat={opts.copyFormat}
            onRemove={uploader.remove}
            onRetry={(k) => void uploader.retry(k, opts)}
            onClearDone={uploader.clearDone}
            onCopied={() => toast.success(t("upload.copiedAll"))}
          />
          <UploadHistory history={uploader.history} onClear={uploader.clearHistory} onCopy={(text) => void navigator.clipboard.writeText(text)} />
        </div>
        <AnnouncementModal />
      </main>
      <SiteFooter />
    </div>
  );
}

function flatten(node: { path: string; children?: { path: string }[] }, acc: string[] = []): string[] {
  if (node.path) acc.push(node.path);
  node.children?.forEach((c) => flatten(c as never, acc));
  return acc;
}