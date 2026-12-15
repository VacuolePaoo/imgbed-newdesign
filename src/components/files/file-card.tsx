"use client";

import { Button, Checkbox, Chip, toast } from "@heroui/react";
import { Copy, ExternalLink } from "lucide-react";
import { useRef } from "react";
import type { FileItem } from "@/types/api";
import { fileUrl, formatBytes, formatDate, formatSizeMB, previewKind, previewUrl } from "@/lib/api";
import { useLongPress } from "@/hooks/use-long-press";
import { useSite } from "@/hooks/use-site";
import { FileThumb } from "./file-thumb";

interface Props {
  item: FileItem;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  /** 移动端长按，用于弹出操作表 */
  onLongPress?: () => void;
}

/** 文件卡片：网格视图使用；视频悬停播放，移动端长按弹操作表 */
export function FileCard({ item, selected, onToggle, onOpen, onLongPress }: Props) {
  const m = item.metadata;
  const name = m.FileName ?? item.name;
  const isBlocked = m.ListType === "Block";
  const isVideo = previewKind(m) === "video";
  const suppressClick = useRef(false);
  const { config } = useSite();
  const press = useLongPress(() => {
    suppressClick.current = true;
    onLongPress?.();
    setTimeout(() => (suppressClick.current = false), 600);
  });
  const size = m.FileSizeBytes != null ? formatBytes(m.FileSizeBytes) : formatSizeMB(m.FileSize);
  const tags = m.Tags || [];

  async function copyLink() {
    await navigator.clipboard.writeText(fileUrl(config?.urlPrefix as string | undefined, item.name));
    toast.success("已复制链接");
  }

  return (
    <div
      data-file-id={item.name}
      {...press}
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-surface transition-colors ${
        selected ? "border-accent" : "border-border hover:border-border-secondary"
      }`}
    >
      <button
        type="button"
        className="relative aspect-[4/3] w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        onClick={() => {
          if (suppressClick.current) return;
          onOpen();
        }}
        aria-label={`预览 ${name}`}
      >
        {isVideo ? (
          <video
            src={previewUrl(item.name)}
            muted
            loop
            playsInline
            preload="metadata"
            className="size-full object-cover"
            onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
            onMouseLeave={(e) => {
              e.currentTarget.pause();
              e.currentTarget.currentTime = 0;
            }}
          />
        ) : (
          <FileThumb id={item.name} meta={m} className="size-full" />
        )}
        {isBlocked && (
          <span className="absolute left-2 top-2">
            <Chip size="sm" color="danger" variant="soft">已屏蔽</Chip>
          </span>
        )}
        {m.ExpiresAt && (
          <span className="absolute right-2 top-2">
            <Chip size="sm" color="warning" variant="soft">限时</Chip>
          </span>
        )}
      </button>

      <div className="flex items-start gap-2 p-3 pb-1.5">
        <Checkbox
          isSelected={selected}
          onChange={onToggle}
          aria-label={`选择 ${name}`}
          slot="selection"
          variant="secondary"
          className="mt-0.5"
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Content>
        </Checkbox>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={name}>
            {name}
          </p>
          <p className="truncate text-xs tabular-nums text-muted" title={`${size} · ${formatDate(m.TimeStamp)}`}>
            {size} · {formatDate(m.TimeStamp)}
          </p>
        </div>
      </div>

      <div className="mt-auto flex min-h-9 items-center justify-between gap-1.5 px-3 pb-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {tags.slice(0, 2).map((t) => (
            <Chip key={t} size="sm" variant="soft" color="accent" className="max-w-24">
              <span className="truncate">{t}</span>
            </Chip>
          ))}
          {tags.length > 2 && (
            <Chip size="sm" variant="soft">
              +{tags.length - 2}
            </Chip>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button size="sm" variant="ghost" isIconOnly aria-label="复制链接" onPress={() => void copyLink()}>
            <Copy className="size-3.5" />
          </Button>
          <Button size="sm" variant="ghost" isIconOnly aria-label="在新窗口打开" onPress={() => window.open(previewUrl(item.name), "_blank")}>
            <ExternalLink className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}