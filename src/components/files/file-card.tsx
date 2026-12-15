"use client";

import { Checkbox, Chip, Tooltip } from "@heroui/react";
import { Link as LinkIcon } from "lucide-react";
import { useRef } from "react";
import type { FileItem } from "@/types/api";
import { formatBytes, formatDate, previewKind, previewUrl } from "@/lib/api";
import { useLongPress } from "@/hooks/use-long-press";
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
  const press = useLongPress(() => {
    suppressClick.current = true;
    onLongPress?.();
    setTimeout(() => (suppressClick.current = false), 600);
  });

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
        className="relative aspect-[4/3] w-full overflow-hidden"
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
          <FileThumb id={item.name} meta={m} className="size-full object-cover" />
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
      <div className="flex items-start gap-2 p-3">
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
          <p className="truncate text-xs text-muted">
            {formatBytes(m.FileSizeBytes ?? Number(m.FileSize))} · {formatDate(m.TimeStamp)}
          </p>
        </div>
        <Tooltip>
          <Tooltip.Trigger>
            <a
              href={previewUrl(item.name)}
              target="_blank"
              rel="noreferrer"
              className="text-muted hover:text-foreground"
              onClick={(e) => e.stopPropagation()}
              aria-label="打开文件"
            >
              <LinkIcon className="size-4" />
            </a>
          </Tooltip.Trigger>
          <Tooltip.Content>在新窗口打开</Tooltip.Content>
        </Tooltip>
      </div>
      {m.Tags && m.Tags.length > 0 && (
        <div className="flex flex-wrap gap-1 px-3 pb-3">
          {m.Tags.slice(0, 3).map((t) => (
            <Chip key={t} size="sm" variant="soft" color="accent">{t}</Chip>
          ))}
        </div>
      )}
    </div>
  );
}