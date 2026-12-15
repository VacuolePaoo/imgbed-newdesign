"use client";

import { Button, Dropdown, Modal, ProgressBar, useOverlayState, toast } from "@heroui/react";
import { Check, Copy, ExternalLink, Eye, Loader2, X } from "lucide-react";
import { useState } from "react";
import { buildLink, LINK_FORMATS, type LinkFormat, type LinkOptions } from "@/lib/links";
import { formatBytes, previewUrl } from "@/lib/api";

export type UploadStatus = "pending" | "uploading" | "done" | "error";

export interface UploadEntry {
  key: string;
  name: string;
  size: number;
  status: UploadStatus;
  progress: number;
  /** 后端返回的文件 id（src 去掉 /file/） */
  fileId?: string;
  url?: string;
  error?: string;
  fileType?: string;
  /** 文件夹上传时的相对路径 */
  relativePath?: string;
  /** 实际写入的目标目录（基础目录 + 相对目录） */
  folder?: string;
  /** 本条使用的上传渠道（外链模式为 external） */
  channel?: string;
  retryCount?: number;
  phase?: string;
  externalUrl?: string;
}

interface Props {
  item: UploadEntry;
  linkOpts: LinkOptions;
  defaultFormat: LinkFormat;
  onRemove: () => void;
}

const statusLabel = (it: UploadEntry) =>
  it.status === "done" ? "完成" : it.status === "error" ? "失败" : it.status === "uploading" ? `${Math.round(it.progress)}%` : "等待";
const statusClass = (s: UploadStatus) =>
  s === "done" ? "text-success" : s === "error" ? "text-danger" : "text-muted";

/** 单条上传结果：缩略图、进度、复制链接（主操作带文字）与更多格式、预览 */
export function UploadItem({ item, linkOpts, defaultFormat, onRemove }: Props) {
  const [copied, setCopied] = useState(false);
  const preview = useOverlayState();
  const isImage = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(item.name) || item.fileType?.startsWith("image/");

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    toast.success("已复制到剪贴板");
  }

  const quickCopy = item.fileId ? buildLink(item.fileId, item.name, defaultFormat, linkOpts) : item.url || "";

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <button
        type="button"
        className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-secondary outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default"
        onClick={item.status === "done" && isImage ? preview.open : undefined}
        aria-label={item.status === "done" && isImage ? "预览" : undefined}
        disabled={!(item.status === "done" && isImage)}
      >
        {item.status === "done" && isImage && item.fileId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl(item.fileId)} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="font-mono text-xs font-semibold uppercase tabular-nums text-muted">{item.name.split(".").pop()?.slice(0, 4)}</span>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={item.name}>
          {item.name}
        </p>
        {item.folder && (
          <p className="truncate text-[11px] text-muted" title={`目标目录：${item.folder}`}>
            /{item.folder}
          </p>
        )}
        {item.status === "uploading" ? (
          <div className="mt-1">
            <ProgressBar aria-label="上传进度" value={item.progress} size="sm" className="w-full max-w-xs">
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
            {item.phase && <p className="mt-0.5 text-[11px] text-muted">{item.phase}</p>}
          </div>
        ) : item.status === "error" ? (
          <p className="truncate text-xs text-danger" title={item.error}>
            {item.error}
          </p>
        ) : item.status === "done" && item.url ? (
          <p className="truncate font-mono text-[11px] tabular-nums text-muted" title={item.url}>
            {item.url}
          </p>
        ) : (
          <p className="font-mono text-[11px] tabular-nums text-muted">{formatBytes(item.size)} · 等待上传</p>
        )}
      </div>

      <span className={`shrink-0 font-mono text-xs tabular-nums ${statusClass(item.status)}`}>{statusLabel(item)}</span>

      <div className="flex shrink-0 items-center gap-1">
        {item.status === "done" && item.fileId && (
          <>
            <Button size="sm" variant="secondary" onPress={() => void copyText(quickCopy)}>
              {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              <span className="hidden sm:inline">{copied ? "已复制" : `复制 ${LINK_FORMATS.find((f) => f.id === defaultFormat)?.label ?? ""}`}</span>
            </Button>
            <Dropdown>
              <Button size="sm" variant="ghost" aria-label="更多复制格式">
                <span className="text-xs">其它格式</span>
              </Button>
              <Dropdown.Popover placement="bottom end">
                <Dropdown.Menu onAction={(k) => void copyText(buildLink(item.fileId!, item.name, String(k) as LinkFormat, linkOpts))}>
                  {LINK_FORMATS.map((f) => (
                    <Dropdown.Item key={f.id} id={f.id} textValue={f.label}>
                      <div className="flex flex-col">
                        <span>{f.label}</span>
                        <span className="font-mono text-xs text-muted">{f.hint}</span>
                      </div>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
            {isImage && (
              <Button isIconOnly size="sm" variant="ghost" aria-label="预览" onPress={preview.open}>
                <Eye className="size-4" />
              </Button>
            )}
            <Button isIconOnly size="sm" variant="ghost" aria-label="在新窗口打开" onPress={() => window.open(item.url, "_blank")}>
              <ExternalLink className="size-4" />
            </Button>
          </>
        )}
        {item.status === "uploading" ? (
          <Loader2 className="size-4 animate-spin text-muted" />
        ) : (
          <Button isIconOnly size="sm" variant="ghost" aria-label="移除" onPress={onRemove}>
            <X className="size-4" />
          </Button>
        )}
        {item.status === "done" && item.fileId && (
          <Modal state={preview}>
            <Modal.Backdrop>
              <Modal.Container size="lg">
                <Modal.Dialog>
                  <Modal.CloseTrigger />
                  <Modal.Body className="flex items-center justify-center p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl(item.fileId!)} alt={item.name} className="max-h-[80vh] w-auto rounded-lg" />
                  </Modal.Body>
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal>
        )}
      </div>
    </li>
  );
}