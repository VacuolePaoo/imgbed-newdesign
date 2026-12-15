"use client";

import { Button, cn } from "@heroui/react";
import { CloudUpload, FolderUp, ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { collectFilesFromDataTransferItems, filesToUploadEntries, type UploadEntryFile } from "@/lib/directory";
import { useI18n } from "@/lib/i18n";

interface DropZoneProps {
  onFiles: (entries: UploadEntryFile[]) => void;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * 拖放 / 选择上传区域
 * 外层只负责接收拖放；点击选择由内部两个真实按钮承担（避免 button 嵌套 button 的无障碍问题）
 * 文件夹拖入时异步递归展开（FileSystemHandle 优先，webkitGetAsEntry 兜底），保留相对路径
 */
export function DropZone({ onFiles, children, className, disabled }: DropZoneProps) {
  const [active, setActive] = useState(false);
  const { t } = useI18n();
  const [scanning, setScanning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setActive(false);
    if (disabled) return;
    setScanning(true);
    try {
      const entries = await collectFilesFromDataTransferItems(e.dataTransfer.items);
      if (entries.length) onFiles(entries);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div
      data-active={active}
      aria-disabled={disabled}
      className={cn(
        "drop-zone flex flex-col items-center justify-center gap-2 px-6 py-11 text-center",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setActive(false);
      }}
      onDrop={(e) => void handleDrop(e)}
    >
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const list = e.target.files;
          if (list?.length) onFiles(filesToUploadEntries(list));
          e.target.value = "";
        }}
      />
      <input
        ref={folderRef}
        type="file"
        hidden
        multiple
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        onChange={(e) => {
          const list = e.target.files;
          if (list?.length) onFiles(filesToUploadEntries(list));
          e.target.value = "";
        }}
      />

      {children || (
        <>
          <CloudUpload className={cn("size-8 text-muted transition-colors", (active || scanning) && "text-accent")} strokeWidth={1.6} />
          <p className="mt-1 text-[15px] font-medium">
            {scanning ? t("upload.scanning") : active ? t("upload.dropActive") : t("upload.drop")}
          </p>
          <p className="text-sm text-muted">{t("upload.dropHint")}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" variant="primary" onPress={() => fileRef.current?.click()}>
              <ImagePlus className="size-4" />
              {t("upload.pickFiles")}
            </Button>
            <Button size="sm" variant="secondary" onPress={() => folderRef.current?.click()}>
              <FolderUp className="size-4" />
              {t("upload.pickFolder")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}