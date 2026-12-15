import { api } from "@/lib/api";
import type { FileMetadata } from "@/types/api";

export interface BackupFile {
  metadata?: FileMetadata;
  value?: string | null;
}

export interface BackupPayload {
  timestamp: number;
  version: string;
  data: {
    fileCount: number;
    files: Record<string, BackupFile>;
    settings: Record<string, unknown>;
  };
}

export type Progress = (done: number, total: number, label: string) => void;

const CHUNK = 100;

/** 拉取全部文件记录（含分块文件 value）与系统设置，触发浏览器下载 */
export async function downloadBackup(onProgress: Progress): Promise<{ fileCount: number; fileName: string }> {
  const files: Record<string, BackupFile> = {};
  let cursor: string | undefined;
  let page = 0;

  for (;;) {
    const res = await api.batchList(cursor, 1000, true);
    for (const r of res.records) {
      files[r.id] = { metadata: r.metadata, value: r.value ?? null };
    }
    page++;
    onProgress(Object.keys(files).length, 0, `已读取 ${Object.keys(files).length} 条记录（第 ${page} 批）`);
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }

  onProgress(Object.keys(files).length, 0, "正在读取系统设置…");
  const settings = await api.batchSettings().then((r) => r.settings || {}).catch(() => ({}));

  const payload: BackupPayload = {
    timestamp: Date.now(),
    version: "2.7.9",
    data: { fileCount: Object.keys(files).length, files, settings },
  };

  const fileName = `imgbed-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return { fileCount: payload.data.fileCount, fileName };
}

/** 分批恢复备份文件；返回成功写入的记录数 */
export async function restoreBackup(file: File, onProgress: Progress): Promise<{ restored: number; failed: number }> {
  const parsed = JSON.parse(await file.text()) as Partial<BackupPayload> & {
    data?: { files?: Record<string, unknown>; settings?: Record<string, unknown> };
  };
  const files = parsed?.data?.files;
  const settings = parsed?.data?.settings;
  if (!files || typeof files !== "object") throw new Error("备份文件格式不正确：缺少 data.files");

  const fileEntries = Object.entries(files);
  let restored = 0;
  let failed = 0;

  for (let i = 0; i < fileEntries.length; i += CHUNK) {
    const slice = Object.fromEntries(fileEntries.slice(i, i + CHUNK));
    const res = await api.restoreChunk("files", slice);
    restored += res.restoredCount || 0;
    failed += res.failedCount || 0;
    onProgress(Math.min(i + CHUNK, fileEntries.length), fileEntries.length, "正在恢复文件记录…");
  }

  if (settings && Object.keys(settings).length) {
    onProgress(fileEntries.length, fileEntries.length, "正在恢复系统设置…");
    const res = await api.restoreChunk("settings", settings as Record<string, unknown>);
    restored += res.restoredCount || 0;
    failed += res.failedCount || 0;
  }

  return { restored, failed };
}