/**
 * 文件夹 / 目录上传工具
 * 对齐旧前端 utils/upload/directoryTraversal.js：
 * 拖入文件夹时保留相对路径，非法段位（..）替换为 _，并支持 FileSystemHandle 与 webkitGetAsEntry 两条路径。
 */

export interface UploadEntryFile {
  file: File;
  relativePath: string;
}

export function normalizePath(path = ""): string {
  return String(path)
    .replace(/\\/g, "/")
    .split("/")
    .filter((seg) => seg && seg !== ".")
    .map((seg) => (seg === ".." ? "_" : seg))
    .join("/");
}

/** 相对路径所在的目录 */
export function getRelativeDirectory(relativePath = ""): string {
  const p = normalizePath(relativePath);
  const i = p.lastIndexOf("/");
  return i === -1 ? "" : p.slice(0, i);
}

/** 拼接 baseFolder 与相对目录，保留 baseFolder 的前导斜杠 */
export function joinUploadFolder(baseFolder = "", relativeDirectory = ""): string {
  const hasLeadingSlash = /^[\\/]/.test(String(baseFolder).trim());
  const joined = [normalizePath(baseFolder), normalizePath(relativeDirectory)].filter(Boolean).join("/");
  if (!joined) return "";
  return hasLeadingSlash ? `/${joined}` : joined;
}

export function filesToUploadEntries(files: FileList | File[] = []): UploadEntryFile[] {
  return Array.from(files).map((file) => {
    const withPath = file as File & { webkitRelativePath?: string };
    return { file, relativePath: normalizePath(withPath.webkitRelativePath || file.name) };
  });
}

function readFileEntry(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

async function readAllDirectoryEntries(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader();
  const all: FileSystemEntry[] = [];
  // Chromium 的 readEntries 每次最多返回 100 条，必须读到空数组为止
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) break;
    all.push(...batch);
  }
  return all;
}

async function collectFromEntry(entry: FileSystemEntry, parentPath: string, out: UploadEntryFile[]): Promise<void> {
  const relativePath = normalizePath([parentPath, entry.name].filter(Boolean).join("/"));
  if (entry.isFile) {
    out.push({ file: await readFileEntry(entry as FileSystemFileEntry), relativePath });
    return;
  }
  if (entry.isDirectory) {
    const children = await readAllDirectoryEntries(entry as FileSystemDirectoryEntry);
    for (const child of children) await collectFromEntry(child, relativePath, out);
  }
}

async function collectFromHandle(handle: FileSystemHandle, parentPath: string, out: UploadEntryFile[]): Promise<void> {
  const relativePath = normalizePath([parentPath, handle.name].filter(Boolean).join("/"));
  if (handle.kind === "file") {
    out.push({ file: await (handle as FileSystemFileHandle).getFile(), relativePath });
    return;
  }
  for await (const child of (handle as FileSystemDirectoryHandle).values()) {
    await collectFromHandle(child, relativePath, out);
  }
}

/** 从 drop / paste 事件的 DataTransferItemList 中收集文件，递归展开文件夹 */
export async function collectFilesFromDataTransferItems(items: DataTransferItemList | DataTransferItem[]): Promise<UploadEntryFile[]> {
  const fileItems = Array.from(items).filter((item) => item.kind === "file");
  const out: UploadEntryFile[] = [];

  // 必须在事件调用链中同步取 handle，await 之后部分浏览器会失效
  const handles = await Promise.all(
    fileItems.map(async (item) => {
      const withHandle = item as DataTransferItem & { getAsFileSystemHandle?: () => Promise<FileSystemHandle | null> };
      if (typeof withHandle.getAsFileSystemHandle !== "function") return null;
      try {
        return await withHandle.getAsFileSystemHandle();
      } catch {
        return null;
      }
    }),
  );

  for (let i = 0; i < fileItems.length; i++) {
    const handle = handles[i];
    if (handle) {
      await collectFromHandle(handle, "", out);
      continue;
    }
    const entry = typeof fileItems[i].webkitGetAsEntry === "function" ? fileItems[i].webkitGetAsEntry() : null;
    if (entry) {
      await collectFromEntry(entry, "", out);
      continue;
    }
    const file = fileItems[i].getAsFile?.();
    if (file) out.push(...filesToUploadEntries([file]));
  }

  return out;
}