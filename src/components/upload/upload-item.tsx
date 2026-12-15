"use client";

import { Button, Chip, Dropdown, Modal, ProgressBar, Tooltip, useOverlayState, toast } from "@heroui/react";
import { Check, Copy, ExternalLink, Link2, Loader2, Trash2, X, Eye } from "lucide-react";
import { useState } from "react";
import { buildLink, channelLinks, LINK_FORMATS, type LinkFormat, type LinkOptions } from "@/lib/links";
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

const statusColor = (s: UploadStatus) => (s === "done" ? "success" : s === "error" ? "danger" : "default");
const statusLabel = (it: UploadEntry) =>
  it.status === "done" ? "完成" : it.status === "error" ? "失败" : it.status === "uploading" ? `${Math.round(it.progress)}%` : "等待";

/** 单条上传结果：缩略图、进度、多格式复制、预览 */
export function UploadItem({ item, linkOpts, defaultFormat, onRemove }: Props) {
  const [copied, setCopied] = useState(false);
  const preview = useOverlayState();
  const isImage = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(item.name) || item.fileType?.startsWith("image/");

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  const quickCopy = item.fileId ? buildLink(item.fileId, item.name, defaultFormat, linkOpts) : item.url || "";

  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2">
      <button
        type="button"
        className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-secondary"
        onClick={item.status === "done" && isImage ? preview.open : undefined}
        aria-label={item.status === "done" && isImage ? "预览" : undefined}
        disabled={!(item.status === "done" && isImage)}
      >
        {item.status === "done" && isImage && item.fileId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl(item.fileId)} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="text-[10px] font-semibold uppercase text-muted">{item.name.split(".").pop()?.slice(0, 4)}</span>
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
          <div className="mt-0.5">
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
          <p className="truncate font-mono text-xs text-muted" title={item.url}>
            {item.url}
          </p>
        ) : (
          <p className="text-xs text-muted">{formatBytes(item.size)} · 等待上传</p>
        )}
      </div>

      <Chip size="sm" variant="soft" color={statusColor(item.status)}>
        {statusLabel(item)}
      </Chip>

      <div className="flex shrink-0 items-center gap-1">
        {item.status === "done" && item.fileId && (
          <>
            <Tooltip>
              <Tooltip.Trigger>
                <Button isIconOnly size="sm" variant="ghost" aria-label={`复制${defaultFormat}`} onPress={() => void copyText(quickCopy)}>
                  {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
                </Button>
              </Tooltip.Trigger>
              <Tooltip.Content>复制 {LINK_FORMATS.find((f) => f.id === defaultFormat)?.label}</Tooltip.Content>
            </Tooltip>
            <Dropdown>
              <Button isIconOnly size="sm" variant="ghost" aria-label="更多复制格式">
                <Link2 className="size-4" />
              </Button>
              <Dropdown.Popover placement="bottom end">
                <Dropdown.Menu onAction={(k) => void copyText(buildLink(item.fileId!, item.name, k as LinkFormat, linkOpts))}>
                  {LINK_FORMATS.map((f) => (
                    <Dropdown.Item key={f.id} id={f.id} textValue={f.label}>
                      <div className="flex flex-col">
                        <span>{f.label}</span>
                        <span className="text-xs text-muted">{f.hint}</span>
                      </div>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
                <Dropdown.Menu onAction={(k) => void copyText(String(k))}>
                  <Dropdown.Section>
                    {channelLinks({ name: item.fileId, metadata: { FileName: item.name } }, linkOpts)
                      .slice(1)
                      .map((l) => (
                        <Dropdown.Item key={l.value} id={l.value} textValue={l.label}>
                          {l.label}
                        </Dropdown.Item>
                      ))}
                  </Dropdown.Section>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
            {isImage && (
              <Tooltip>
                <Tooltip.Trigger>
                  <Button isIconOnly size="sm" variant="ghost" aria-label="预览" onPress={preview.open}>
                    <Eye className="size-4" />
                  </Button>
                </Tooltip.Trigger>
                <Tooltip.Content>预览</Tooltip.Content>
              </Tooltip>
            )}
            <Tooltip>
              <Tooltip.Trigger>
                <Button isIconOnly size="sm" variant="ghost" aria-label="打开" onPress={() => window.open(item.url, "_blank")}>
                  <ExternalLink className="size-4" />
                </Button>
              </Tooltip.Trigger>
              <Tooltip.Content>在新窗口打开</Tooltip.Content>
            </Tooltip>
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

export function useCopyFeedback() {
  const [copied, setCopied] = useState(false);
  return {
    copied,
    copy: async (text: string) => {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
      toast.success("已复制到剪贴板");
    },
  };
}
