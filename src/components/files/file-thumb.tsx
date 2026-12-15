"use client";

import { Skeleton } from "@heroui/react";
import { FileArchive, FileAudio, FileCode, FileImage, FileText, FileVideo, File as FileIcon } from "lucide-react";
import { useState } from "react";
import type { FileMetadata } from "@/types/api";
import { previewKind, previewUrl } from "@/lib/api";

interface Props {
  id: string;
  meta: FileMetadata | undefined;
  className?: string;
}

/** 根据文件类型渲染缩略图：图片懒加载带 HeroUI Skeleton，失败退回类型图标 */
export function FileThumb({ id, meta, className }: Props) {
  const kind = previewKind(meta);
  const ext = (meta?.FileName ?? id).split(".").pop()?.toLowerCase() || "";
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (kind === "image" && !failed) {
    return (
      <span className={`relative block overflow-hidden bg-surface-secondary ${className ?? ""}`}>
        {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl(id)}
          alt={meta?.FileName ?? id}
          loading="lazy"
          decoding="async"
          className={`size-full object-cover transition-opacity duration-200 ${loaded ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  const icon =
    kind === "video" ? <FileVideo className="size-6" strokeWidth={1.6} /> :
    kind === "audio" ? <FileAudio className="size-6" strokeWidth={1.6} /> :
    ["zip", "rar", "7z", "gz", "tar"].includes(ext) ? <FileArchive className="size-6" strokeWidth={1.6} /> :
    ["js", "ts", "json", "html", "css", "py", "go", "rs", "sh"].includes(ext) ? <FileCode className="size-6" strokeWidth={1.6} /> :
    ["txt", "md", "pdf", "doc", "docx"].includes(ext) ? <FileText className="size-6" strokeWidth={1.6} /> :
    kind === "image" ? <FileImage className="size-6" strokeWidth={1.6} /> :
    <FileIcon className="size-6" strokeWidth={1.6} />;

  return (
    <span className={`flex flex-col items-center justify-center gap-1 bg-surface-secondary text-muted ${className ?? ""}`}>
      {icon}
      {ext && <span className="font-mono text-[10px] uppercase leading-none">{ext.slice(0, 4)}</span>}
    </span>
  );
}