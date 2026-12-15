"use client";

import { FileAudio, FileCode, FileImage, FileText, FileVideo, File as FileIcon, FileArchive } from "lucide-react";
import type { FileMetadata } from "@/types/api";
import { previewKind, previewUrl } from "@/lib/api";

interface Props {
  id: string;
  meta: FileMetadata | undefined;
  className?: string;
}

/** 根据文件类型渲染缩略图：图片直接加载，其余显示类型图标 */
export function FileThumb({ id, meta, className }: Props) {
  const kind = previewKind(meta);
  const ext = (meta?.FileName ?? id).split(".").pop()?.toLowerCase() || "";

  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={previewUrl(id)}
        alt={meta?.FileName ?? id}
        loading="lazy"
        className={className}
        onError={(e) => {
          (e.target as HTMLImageElement).style.visibility = "hidden";
        }}
      />
    );
  }

  const icon =
    kind === "video" ? <FileVideo className="size-full p-3" /> :
    kind === "audio" ? <FileAudio className="size-full p-3" /> :
    ["zip", "rar", "7z", "gz", "tar"].includes(ext) ? <FileArchive className="size-full p-3" /> :
    ["js", "ts", "json", "html", "css", "py", "go", "rs", "sh"].includes(ext) ? <FileCode className="size-full p-3" /> :
    ["txt", "md", "pdf", "doc", "docx"].includes(ext) ? <FileText className="size-full p-3" /> :
    <FileIcon className="size-full p-3" />;

  return <div className={`flex items-center justify-center bg-surface-secondary text-muted ${className ?? ""}`}>{icon}</div>;
}
