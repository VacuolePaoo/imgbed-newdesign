"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { formatBytes, previewKind } from "@/lib/api";
import type { FileItem } from "@/types/api";

/** 公开文件的直链（不带管理参数） */
export function publicFileUrl(id: string): string {
  return `/file/${id.split("/").map(encodeURIComponent).join("/")}`;
}

interface Props {
  item: FileItem;
  onOpen: () => void;
}

/** 瀑布流卡片：图片原比例展示，视频悬停播放，加载失败可点击重试 */
export function PublicCard({ item, onOpen }: Props) {
  const kind = previewKind(item.metadata);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const name = item.metadata.FileName ?? item.name;
  const base = publicFileUrl(item.name);
  const src = attempt ? `${base}?retry=${attempt}` : base;

  function retry() {
    setFailed(false);
    setAttempt((n) => n + 1);
  }

  return (
    <div className="group mb-3 break-inside-avoid overflow-hidden rounded-xl border border-border bg-surface">
      <button type="button" onClick={onOpen} className="relative block w-full text-left" aria-label={`预览 ${name}`}>
        {kind === "image" ? (
          failed ? (
            <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-surface-secondary text-xs text-muted">
              <span>加载失败</span>
              <span
                role="button"
                tabIndex={0}
                className="rounded-md border border-border px-2 py-1 hover:bg-surface"
                onClick={(e) => {
                  e.stopPropagation();
                  retry();
                }}
                onKeyDown={(e) => e.key === "Enter" && retry()}
              >
                重试
              </span>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={attempt}
              src={src}
              alt={name}
              loading="lazy"
              className="w-full transition-transform duration-300 group-hover:scale-[1.02]"
              onError={() => (attempt < 2 ? setAttempt((n) => n + 1) : setFailed(true))}
            />
          )
        ) : kind === "video" ? (
          <div className="relative aspect-video bg-black">
            <video
              src={src}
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
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-black/50 text-white transition-opacity group-hover:opacity-0">
                <Play className="size-5" />
              </span>
            </span>
          </div>
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-1 bg-surface-secondary text-xs text-muted">
            <Play className="size-6" />
            {kind === "audio" ? "音频文件" : "点击查看"}
          </div>
        )}
      </button>
      <div className="p-2.5">
        <p className="truncate text-sm" title={name}>
          {name}
        </p>
        <p className="text-xs text-muted">
          {formatBytes(item.metadata.FileSizeBytes ?? Number(item.metadata.FileSize))}
          {item.metadata.TimeStamp ? ` · ${new Date(item.metadata.TimeStamp).toLocaleDateString()}` : ""}
        </p>
      </div>
    </div>
  );
}