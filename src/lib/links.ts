import type { FileItem, FileMetadata } from "@/types/api";

/**
 * 文件链接构建（对齐旧前端 utils/upload/urlBuilder.js 与 utils/dashboard/fileLinks.js）
 */

export type LinkFormat = "url" | "md" | "html" | "ubb" | "bb";

export interface LinkOptions {
  /** 自定义前缀优先；否则 urlPrefix；否则 origin + /file/ */
  urlPrefix?: string;
  useCustomUrl?: boolean;
  customUrlPrefix?: string;
}

export function resolveRoot(opts: LinkOptions): string {
  if (opts.useCustomUrl && opts.customUrlPrefix) return opts.customUrlPrefix.replace(/\/?$/, "/");
  const base = opts.urlPrefix || `${typeof window !== "undefined" ? window.location.origin : ""}/file/`;
  return base.replace(/\/?$/, "/");
}

export function buildFileUrl(id: string, opts: LinkOptions): string {
  return `${resolveRoot(opts)}${id.split("/").map(encodeURIComponent).join("/")}`;
}

/** 按格式生成单个文件的文本 */
export function buildLink(id: string, name: string, format: LinkFormat, opts: LinkOptions): string {
  const url = buildFileUrl(id, opts);
  const safeName = name.replace(/"/g, "%22");
  switch (format) {
    case "md":
      return `![${safeName}](${url})`;
    case "html":
      return `<img src="${url}" alt="${safeName}" width="100%" />`;
    case "ubb":
    case "bb":
      return `[img]${url}[/img]`;
    default:
      return url;
  }
}

/** 渠道专属内容（对齐 fileLinks.js）：返回可复制文本，供"复制"菜单逐项使用 */
export function channelLinks(item: FileItem, opts: LinkOptions): { label: string; value: string }[] {
  const m: FileMetadata = item.metadata || {};
  const url = buildFileUrl(item.name, opts);
  const out: { label: string; value: string }[] = [{ label: "直链", value: url }];
  const ch = (m.Channel || "").toLowerCase();
  if (ch.includes("telegram") && m.TgFileId) out.push({ label: "Telegram File ID", value: m.TgFileId });
  if (ch.includes("s3") || m.S3Location || m.S3CdnFileUrl) {
    if (m.S3Location) out.push({ label: "S3 Location", value: m.S3Location });
    if (m.S3CdnFileUrl) out.push({ label: "S3 CDN", value: m.S3CdnFileUrl });
  }
  if (m.WebDAVPublicUrl) out.push({ label: "WebDAV", value: m.WebDAVPublicUrl });
  if (m.ExternalLink) out.push({ label: "原始外链", value: m.ExternalLink });
  return out;
}

/** 批量：每行一条 */
export function buildLinksBatch(items: FileItem[], format: LinkFormat, opts: LinkOptions): string {
  return items.map((it) => buildLink(it.name, it.metadata.FileName ?? it.name, format, opts)).join("\n");
}

export const LINK_FORMATS: { id: LinkFormat; label: string; hint: string }[] = [
  { id: "url", label: "URL", hint: "https://…/file/xxx.png" },
  { id: "md", label: "Markdown", hint: "![name](url)" },
  { id: "html", label: "HTML", hint: "<img src=url />" },
  { id: "ubb", label: "UBB", hint: "[img]url[/img]" },
];
