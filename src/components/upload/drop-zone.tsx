"use client";

import { Button, cn } from "@heroui/react";
import { CloudUpload, FolderUp } from "lucide-react";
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
      role="button"
      tabIndex={0}
      aria-label={t("upload.dropAria")}
      aria-disabled={disabled}
      data-active={active}
      className={cn(
        "drop-zone flex cursor-pointer flex-col items-center justify-center gap-2 px-6 py-12 text-center",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
      onClick={() => fileRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setActive(true);
      }}
      onDragLeave={() => setActive(false)}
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
          <CloudUpload className={cn("size-10 text-muted", (active || scanning) && "text-accent")} />
          <p className="text-base font-medium">
            {scanning ? t("upload.scanning") : active ? t("upload.dropActive") : t("upload.drop")}
          </p>
          <p className="text-sm text-muted">{t("upload.dropHint")}</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            onPress={() => folderRef.current?.click()}
            onClick={(e) => e.stopPropagation()}
          >
            <FolderUp className="size-4" />
            {t("upload.pickFolder")}
          </Button>
        </>
      )}
    </div>
  );
}