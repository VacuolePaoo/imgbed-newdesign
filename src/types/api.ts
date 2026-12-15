/**
 * 与后端 functions/ 的数据契约
 * 字段名严格对齐 worker 处理器与旧前端用法（元数据键为 PascalCase）
 */

/* ---------- 用户端配置 GET /api/userConfig ---------- */
export interface UserConfig {
  siteTitle?: string;
  siteIcon?: string;
  /** 图床名称（页面主标题/页脚署名） */
  ownerName?: string;
  /** 图床 Logo（导航栏品牌图） */
  logoUrl?: string;
  /** Logo 点击跳转链接 */
  logoLink?: string;
  defaultLanguage?: "zh-CN" | "en";
  announcement?: string;
  loginBkImg?: unknown;
  uploadBkImg?: unknown;
  adminBkImg?: unknown;
  adminLoginBkImg?: unknown;
  announcementRefreshAt?: number;
  serverAddress?: string;
  urlPrefix?: string;
  wallpaperEnabled?: boolean;
  bkInterval?: string;
  bkOpacity?: string;
  search?: boolean;
  showDirectorySuggestions?: boolean;
  defaultUploadChannel?: string;
  defaultChannelName?: string;
  defaultUploadFolder?: string;
  defaultUploadNameType?: "default" | "index" | "origin" | "short";
  defaultConvertToWebp?: boolean;
  defaultCustomerCompress?: boolean;
  defaultCompressBar?: number;
  defaultCompressQuality?: number;
  registerMode?: boolean;
  footerLink?: string;
  disableFooter?: boolean;
  serverRuntime?: "pages" | "worker" | "node";
  fileExpiry?: {
    enabled: boolean;
    defaultExpire?: number;
    allowCustom?: boolean;
    options?: number[];
  };
  [key: string]: unknown;
}

/* ---------- 会话 GET /api/auth/sessionCheck ---------- */
export interface SessionState {
  valid: boolean;
  authType?: "admin" | "user";
  adminRequired: boolean;
  userRequired: boolean;
}

/* ---------- 文件记录 ---------- */
export interface FileMetadata {
  FileName?: string;
  FileType?: string;
  FileSize?: string;
  FileSizeBytes?: number;
  UploadIP?: string;
  UploadAddress?: string;
  ListType?: "White" | "Block" | "None" | string;
  TimeStamp?: number;
  Label?: string;
  Directory?: string;
  Tags?: string[];
  Channel?: string;
  ChannelName?: string;
  Width?: number;
  Height?: number;
  ExpiresAt?: number | null;
  IsChunked?: boolean;
  TotalChunks?: number;
  ExternalLink?: string;
  S3CdnFileUrl?: string;
  S3Location?: string;
  HfFileUrl?: string;
  WebDAVPublicUrl?: string;
  TgFileId?: string;
  [key: string]: unknown;
}

export interface FileItem {
  /** 完整 id，目录文件形如 "dir/sub/ts_name.png" */
  name: string;
  metadata: FileMetadata;
}

export interface ListResult {
  files: FileItem[];
  directories?: string[];
  totalCount?: number;
  directFileCount?: number;
  directFolderCount?: number;
  returnedCount?: number;
  indexLastUpdated?: number;
  isIndexedResponse?: boolean;
}

/* ---------- 目录树 GET /api/directoryTree ---------- */
export interface DirectoryNode {
  name: string;
  path: string;
  children?: DirectoryNode[];
}
export interface DirectoryTreeResult {
  tree: DirectoryNode;
}

/* ---------- 渠道 GET /api/channels ---------- */
export type ChannelType =
  | "telegram"
  | "cfr2"
  | "s3"
  | "discord"
  | "huggingface"
  | "webdav";
export interface ChannelEntry {
  name: string;
  type: string;
}
export type Channels = Partial<Record<ChannelType, ChannelEntry[]>>;

/* ---------- 上传 POST /upload ---------- */
export interface UploadResultItem {
  src: string;
  publicUrl?: string;
  expiresAt?: number;
}

/* ---------- 系统状态 GET /api/manage/list?action=info ---------- */
export interface SystemInfo {
  success: boolean;
  totalFiles: number;
  lastUpdated: number;
  channelStats: Record<string, number>;
  directoryStats: Record<string, number>;
  typeStats: Record<string, number>;
  uploadTrend: {
    labels: string[];
    total: number[];
    bucketSizeDays: number;
    range: { startDate: string; endDate: string } | null;
    groupBy?: { channel?: { series: Record<string, number[]> } };
  };
  oldestFile?: FileItem;
  newestFile?: FileItem;
}

/* ---------- 设置分组 ---------- */
export type SettingsGroup = "page" | "upload" | "security" | "others" | "ai";

export interface SettingsField {
  id: string;
  label: string;
  label_en?: string;
  placeholder?: string;
  category?: string;
  category_en?: string;
  type?: "select" | "boolean" | "textarea" | "channelName" | string;
  value?: unknown;
  default?: unknown;
  options?: { label: string; value: string | number | boolean }[];
  tooltip?: string;
  [key: string]: unknown;
}

export interface PageSettings {
  config: SettingsField[];
  announcementRefreshAt?: number;
}

/* ---------- API Token ---------- */
export type TokenPermission = "upload" | "delete" | "list" | "manage";
export interface ApiToken {
  id: string;
  name: string;
  owner?: string;
  permissions: TokenPermission[];
  createdAt: string;
  updatedAt: string;
  token?: string;
  expiresAt: string | null;
  autoDelete: boolean;
}

/* ---------- 公开浏览 ---------- */
export interface PublicListResult {
  files: FileItem[];
  directories: string[];
  totalCount: number;
  returnedCount: number;
  allowedDirs: string[];
  fromCache?: boolean;
}

/* ---------- 客户配置（IP 管理） ---------- */
export interface IpStat {
  ip: string;
  address: string;
  count: number;
}

/* ---------- AI 设置 ---------- */
export interface AIProvider {
  id: string;
  name: string;
  protocol: "openai-compatible";
  baseUrl: string;
  enabled: boolean;
  credential: { source: "stored"; configured: boolean; maskedKey: string };
  /** 仅提交时使用：写入或清除 API Key */
  apiKey?: string;
  clearApiKey?: boolean;
}

export interface AIModel {
  id: string;
  providerId: string;
  model: string;
  vision: boolean;
  structuredOutput: "none" | "json";
  maxOutputTokens: number;
}

export interface AITagCapability {
  enabled: boolean;
  autoTagOnUpload: boolean;
  modelId: string;
  promptId: string;
  language: "zh-CN" | "en";
  maxTags: number;
  preferredTags: string[];
}

export interface AIExecution {
  requestDeadlineMs: number;
  providerTimeoutMs: number;
  maxBatchSize: number;
  concurrency: number;
}

export interface AISettings {
  schemaVersion: number;
  revision: number;
  enabled: boolean;
  providers: AIProvider[];
  models: AIModel[];
  promptOverrides: Record<string, { template: string }>;
  capabilities: { "image.tags": AITagCapability };
  execution: AIExecution;
  defaults?: { tagPrompt: string };
  canStoreCredentials?: boolean;
}
