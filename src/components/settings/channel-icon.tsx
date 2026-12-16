"use client";

import { Select } from "@heroui/react";
import { Server } from "lucide-react";

const ICON_FILES: { match: string[]; src: string; label: string }[] = [
  { match: ["telegram", "telegramnew"], src: "/icons/telegram.svg", label: "Telegram" },
  { match: ["cfr2", "cloudflare", "r2"], src: "/icons/cloudflare.svg", label: "Cloudflare R2" },
  { match: ["s3"], src: "/icons/s3.svg", label: "S3" },
  { match: ["discord"], src: "/icons/discord.svg", label: "Discord" },
  { match: ["huggingface", "hugging"], src: "/icons/huggingface.svg", label: "HuggingFace" },
];

function resolveIcon(channel?: string | null) {
  if (!channel) return null;
  const key = channel.toLowerCase();
  const head = key.includes(":") ? key.split(":")[0] : key;
  for (const item of ICON_FILES) {
    if (item.match.some((m) => head === m || head.includes(m))) return item;
  }
  for (const item of ICON_FILES) {
    if (item.match.some((m) => key.includes(m))) return item;
  }
  return null;
}

/** 渠道图标：Iconify Logos 静态资源，无 logo 的渠道（如 WebDAV）使用 Lucide 图标 */
export function ChannelIcon({ channel, className = "size-4" }: { channel?: string | null; className?: string }) {
  const icon = resolveIcon(channel);
  if (!icon) {
    return <Server className={`${className} shrink-0 text-muted`} aria-hidden="true" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={icon.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} shrink-0 object-contain`}
    />
  );
}

/** 渠道展示名 */
export function channelDisplayName(channel: string): string {
  const key = channel.toLowerCase().replace(/[\s_-]+/g, "");
  if (key === "telegram" || key === "telegramnew") return "Telegram";
  if (key === "cfr2" || key === "cloudflare" || key === "cloudflarer2" || key === "r2") return "Cloudflare R2";
  if (key === "s3") return "S3";
  if (key === "discord") return "Discord";
  if (key === "huggingface") return "HuggingFace";
  if (key === "webdav") return "WebDAV";
  if (key === "external") return "外链";
  return channel;
}

/** Select.Value 带渠道图标的渲染（用于渠道选择下拉的触发器） */
export function ChannelSelectValue({ channel, placeholder }: { channel?: string | null; placeholder?: string }) {
  return (
    <Select.Value>
      {({ isPlaceholder, selectedText }) =>
        isPlaceholder ? (
          <span className="text-muted">{placeholder || selectedText}</span>
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <ChannelIcon channel={channel || selectedText} />
            <span className="min-w-0 truncate">{selectedText}</span>
          </span>
        )
      }
    </Select.Value>
  );
}

/** 下拉选项：图标 + 文本 */
export function ChannelOptionContent({ channel, children }: { channel?: string | null; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <ChannelIcon channel={channel} />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}