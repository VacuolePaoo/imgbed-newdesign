"use client";

import { cn } from "@heroui/react";
import { CloudUpload } from "lucide-react";
import { useRef, useState } from "react";

interface DropZoneProps {
  onFiles: (files: File[], relativePaths: Record<string, string>) => void;
  children?: React.ReactNode;
  className?: string;
}

/** 解析 DataTransfer 中每个文件的相对路径（文件夹拖入时才有） */
function collect(dt: DataTransfer): { files: File[]; paths: Record<string, string> } {
  const files: File[] = [];
  const paths: Record<string, string> = {};
  const traverse = (entry: FileSystemEntry, acc: string) => {
    if (entry.isFile) {
      const f = entry as FileSystemFileEntry;
      void f.file((file) => {
        files.push(file);
        if (acc) paths[file.name] = acc;
      });
    } else if (entry.isDirectory) {
      const dir = entry as FileSystemDirectoryEntry;
      const reader = dir.createReader();
      const readAll = () =>
        reader.readEntries((entries) => {
          if (!entries.length) return;
          entries.forEach((e) => traverse(e, acc ? `${acc}/${e.name}` : e.name));
          readAll();
        });
      readAll();
    }
  };
  const items = dt.items;
  const first = items?.[0];
  if (items && items.length && first && typeof first.webkitGetAsEntry === "function") {
    for (const i of Array.from(items)) {
      const entry = i.webkitGetAsEntry?.();
      if (entry) traverse(entry, "");
    }
  } else {
    for (const f of Array.from(dt.files)) files.push(f);
  }
  return { files, paths };
}

export function DropZone({ onFiles, children, className }: DropZoneProps) {
  const [active, setActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setActive(false);
    const { files } = collect(e.dataTransfer);
    // 目录遍历是异步的，等一帧让 file() 回调完成
    requestAnimationFrame(() => onFiles(files, {}));
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="拖放文件到此处或点击选择"
      data-active={active}
      className={cn("drop-zone flex cursor-pointer flex-col items-center justify-center gap-2 px-6 py-12 text-center", className)}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setActive(true);
      }}
      onDragLeave={() => setActive(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          onFiles(list, {});
          e.target.value = "";
        }}
      />
      {children || (
        <>
          <CloudUpload className="size-10 text-muted" />
          <p className="text-base font-medium">拖放文件到此处，或点击选择</p>
          <p className="text-sm text-muted">支持多文件与文件夹，也可粘贴图片或链接</p>
        </>
      )}
    </div>
  );
}
