import type { ChannelType } from "@/types/api";

/* ---------- 上传设置 ---------- */
export interface QuotaConfig {
  enabled: boolean;
  limitGB?: number;
  threshold?: number;
}

export interface UploadChannel {
  id?: number;
  name: string;
  type: string;
  savePath?: string;
  enabled?: boolean;
  fixed?: boolean;
  /* telegram / discord */
  botToken?: string;
  chatId?: string;
  channelId?: string;
  proxyUrl?: string;
  isNitro?: boolean;
  /* cfr2 / webdav */
  publicUrl?: string;
  /* s3 */
  endpoint?: string;
  cdnDomain?: string;
  userAgent?: string;
  bucketName?: string;
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  pathStyle?: boolean;
  quota?: QuotaConfig;
  /* huggingface */
  repo?: string;
  token?: string;
  isPrivate?: boolean;
  /* webdav */
  baseUrl?: string;
  username?: string;
  password?: string;
  headers?: Record<string, string> | string;
  createDirectory?: boolean;
  [key: string]: unknown;
}

export interface UploadSectionData {
  channels: UploadChannel[];
  loadBalance: { enabled: boolean };
}

export interface FileExpiryConfig {
  enabled: boolean;
  defaultExpire: string;
  allowCustom: boolean;
  options: string[];
  fixed?: boolean;
}

export interface FileFormatConfig {
  enabled: boolean;
  mode: "whitelist" | "blacklist";
  extensions: string[];
}

export interface UploadSettings {
  telegram: UploadSectionData;
  cfr2: UploadSectionData;
  s3: UploadSectionData;
  discord: UploadSectionData;
  huggingface: UploadSectionData;
  webdav: UploadSectionData;
  fileExpiry: FileExpiryConfig;
  fileFormat: FileFormatConfig;
}

export const CHANNEL_SECTION_ORDER: { type: ChannelType; label: string }[] = [
  { type: "telegram", label: "Telegram" },
  { type: "cfr2", label: "Cloudflare R2" },
  { type: "s3", label: "S3 兼容存储" },
  { type: "discord", label: "Discord" },
  { type: "huggingface", label: "HuggingFace" },
  { type: "webdav", label: "WebDAV" },
];

/* ---------- 安全设置 ---------- */
export interface IpQueryParam {
  key: string;
  value: string;
}

export interface SecuritySettings {
  auth: {
    user: { authCode: string; _hasPassword?: boolean };
    admin: { adminUsername: string; adminPassword: string; _hasPassword?: boolean };
  };
  upload: {
    moderate: {
      enabled: boolean;
      channel: string;
      moderateContentApiKey: string;
      nsfwApiPath: string;
    };
    ipQuery: {
      enabled: boolean;
      channel: string;
      customApi: { url: string; params: IpQueryParam[]; responseFields: string[] };
    };
  };
  access: {
    allowedDomains: string;
    whiteListMode: boolean;
    imageTransformEnabled: boolean;
    imageTransformAllowedSizes: string;
    sessionSecure: boolean;
    userSessionMaxAge: number;
    adminSessionMaxAge: number;
  };
  apiTokens?: unknown;
}

/* ---------- 其他设置 ---------- */
export interface OthersSettings {
  telemetry: { enabled: boolean; fixed?: boolean };
  randomImageAPI: { enabled: boolean; allowedDir: string; fixed?: boolean };
  cloudflareApiToken: {
    CF_ZONE_ID: string;
    CF_EMAIL: string;
    CF_API_KEY: string;
    fixed?: boolean;
  };
  webDAV: {
    enabled: boolean;
    username: string;
    password: string;
    uploadChannel: string;
    channelName: string;
    internalToken?: string;
    internalTokenId?: string;
    fixed?: boolean;
  };
  publicBrowse: { enabled: boolean; allowedDir: string; fixed?: boolean };
}
