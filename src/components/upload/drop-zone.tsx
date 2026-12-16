"use client";

import { Button, cn } from "@heroui/react";
import { CloudUpload, FolderUp, ImagePlus } from "lucide-react";
import { useRef } from "react";
import { filesToUploadEntries, type UploadEntryFile } from "@/lib/directory";
import { useI18n } from "@/lib/i18n";

interface DropZoneProps {
  onFiles: (entries: UploadEntryFile[]) => void;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * 文件选择与上传入口区域
 * 全屏拖放监听由页面统一处理；这里只负责点击选择文件/文件夹
 */
export function DropZone({ onFiles, children, className, disabled }: DropZoneProps) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  return (
    <div
      aria-disabled={disabled}
      className={cn(
        "drop-zone flex flex-col items-center justify-center gap-2 px-6 py-11 text-center",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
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
          <CloudUpload className="size-8 text-muted" strokeWidth={1.6} />
          <p className="mt-1 text-[15px] font-medium">{t("upload.drop")}</p>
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