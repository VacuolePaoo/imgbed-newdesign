"use client";

import { Button, Skeleton } from "@heroui/react";
import { Check, Copy, Download, FileText, Music2, Play } from "lucide-react";
import { useState } from "react";
import { displayFileName, fileKind, formatSizeMB } from "@/lib/api";
import type { FileItem } from "@/types/api";

/** 公开文件的直链（不带管理参数） */
export function publicFileUrl(id: string): string {
  return `/file/${id.split("/").map(encodeURIComponent).join("/")}`;
}

interface Props {
  item: FileItem;
  onOpen: () => void;
}

/**
 * 公开图库卡片
 * - 图片按原比例展示（加载中显示骨架）
 * - 视频悬停静音预览；音频/其他类型用对应图标而非统一的播放三角
 * - 底部提供复制链接与下载两个直接动作
 */
export function PublicCard({ item, onOpen }: Props) {
  const kind = fileKind(item.metadata, item.name);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const name = displayFileName(item.name, item.metadata);
  const base = publicFileUrl(item.name);
  const src = attempt ? `${base}?retry=${attempt}` : base;
  const ext = (name.split(".").pop() || "").toUpperCase().slice(0, 4) || "FILE";

  function retry() {
    setFailed(false);
    setLoaded(false);
    setAttempt((n) => n + 1);
  }

  function copyLink() {
    void navigator.clipboard.writeText(`${window.location.origin}${base}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    const a = document.createElement("a");
    a.href = src;
    a.download = name;
    a.click();
  }

  const preview =
    kind === "image" ? (
      failed ? (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-surface-secondary text-xs text-muted">
          <span>加载失败</span>
          <Button size="sm" variant="secondary" onPress={retry}>
            重试
          </Button>
        </div>
      ) : (
        <div className="relative">
          {!loaded && <Skeleton className="absolute inset-0 aspect-[4/3] w-full rounded-none" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={attempt}
            src={src}
            alt={name}
            loading="lazy"
            decoding="async"
            className={`block w-full transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setLoaded(true)}
            onError={() => (attempt < 2 ? setAttempt((n) => n + 1) : setFailed(true))}
          />
        </div>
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
          <span className="flex size-9 items-center justify-center rounded-full bg-black/55 text-white transition-opacity group-hover:opacity-0">
            <Play className="size-4" />
          </span>
        </span>
      </div>
    ) : (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-surface-secondary text-muted">
        {kind === "audio" ? <Music2 className="size-7" strokeWidth={1.5} /> : <FileText className="size-7" strokeWidth={1.5} />}
        <span className="font-mono text-xs tracking-wide text-muted">{kind === "audio" ? "AUDIO" : ext}</span>
      </div>
    );

  return (
    <div className="group mb-3 break-inside-avoid overflow-hidden rounded-xl border border-border bg-surface">
      <button
        type="button"
        onClick={onOpen}
        className="relative block w-full cursor-zoom-in text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        aria-label={`预览 ${name}`}
      >
        {preview}
      </button>
      <div className="flex items-start gap-2 px-3 pb-2 pt-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm" title={name}>
            {name}
          </p>
          <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-muted">
            {formatSizeMB(item.metadata.FileSizeBytes ?? item.metadata.FileSize)}
            {item.metadata.TimeStamp ? ` · ${new Date(Number(item.metadata.TimeStamp)).toLocaleDateString()}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button isIconOnly size="sm" variant="ghost" aria-label={copied ? "已复制链接" : "复制链接"} onPress={copyLink}>
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          </Button>
          <Button isIconOnly size="sm" variant="ghost" aria-label="下载" onPress={download}>
            <Download className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}