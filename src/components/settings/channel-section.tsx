"use client";

import { Button, Chip, Switch } from "@heroui/react";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { ChannelType } from "@/types/api";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChannelEditorButton } from "./channel-editor";
import { LabeledSwitch, SettingsSection } from "./shared";
import type { UploadChannel, UploadSectionData } from "./types";

const SECTION_HINTS: Record<string, string> = {
  telegram: "通过 Telegram Bot 上传文件",
  cfr2: "Cloudflare R2 对象存储，凭据由部署时的环境变量提供",
  s3: "任意 S3 兼容对象存储",
  discord: "通过 Discord Bot 上传文件",
  huggingface: "使用 HuggingFace 仓库存储",
  webdav: "WebDAV 协议存储",
};

/** 单个渠道类型的设置分区：渠道列表 + 负载均衡开关 */
export function ChannelSection({
  type,
  label,
  data,
  onChange,
}: {
  type: ChannelType;
  label: string;
  data: UploadSectionData;
  onChange: (v: UploadSectionData) => void;
}) {
  const [pendingDelete, setPendingDelete] = useState<UploadChannel | null>(null);

  function updateChannel(next: UploadChannel) {
    onChange({ ...data, channels: data.channels.map((c) => (c.name === next.name ? next : c)) });
  }

  function addChannel(next: UploadChannel) {
    onChange({ ...data, channels: [...data.channels, next] });
  }

  function removeChannel(c: UploadChannel) {
    onChange({ ...data, channels: data.channels.filter((x) => x.name !== c.name) });
    setPendingDelete(null);
  }

  return (
    <SettingsSection
      title={label}
      description={SECTION_HINTS[type]}
      actions={<ChannelEditorButton type={type} onCreate={addChannel} onUpdate={updateChannel} />}
    >
      {data.channels.length === 0 && (
        <p className="text-sm text-muted lg:col-span-2">暂无渠道，点击右上角「添加渠道」新建。</p>
      )}
      {data.channels.map((c) => (
        <div key={c.name} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 lg:col-span-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium">{c.name}</p>
              {c.fixed && (
                <Chip color="accent" variant="secondary" size="sm">
                  环境变量
                </Chip>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted">{describeChannel(c)}</p>
          </div>
          <Switch
            isSelected={c.enabled !== false}
            onChange={(v) => updateChannel({ ...c, enabled: v })}
            aria-label={`启用 ${c.name}`}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
          <ChannelEditorButton type={type} channel={c} onCreate={addChannel} onUpdate={updateChannel} />
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={`删除 ${c.name}`}
            isDisabled={c.fixed}
            onPress={() => setPendingDelete(c)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      {(data.channels.length >= 2 || data.loadBalance?.enabled === true) && (
        <div className="border-t border-border pt-3 lg:col-span-2">
          <LabeledSwitch
            label="负载均衡"
            description="开启后在该类型的多个渠道间随机分摊上传"
            isSelected={data.loadBalance?.enabled === true}
            onChange={(v) => onChange({ ...data, loadBalance: { enabled: v } })}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`删除渠道「${pendingDelete?.name || ""}」？`}
        description="删除后该渠道的配置会从当前草稿移除，保存后不可恢复；已上传的文件不受影响。"
        confirmLabel="删除渠道"
        onConfirm={() => {
          if (pendingDelete) removeChannel(pendingDelete);
        }}
      />
    </SettingsSection>
  );
}

function describeChannel(c: UploadChannel): string {
  switch (c.type) {
    case "telegram":
    case "discord":
      return `${c.botToken ? "Token 已配置" : "Token 未配置"}${c.proxyUrl ? " · 代理" : ""}`;
    case "cfr2":
      return c.publicUrl || "未配置公开域名";
    case "s3":
      return [c.endpoint, c.bucketName].filter(Boolean).join(" / ") || "未配置";
    case "huggingface":
      return c.repo || "未配置仓库";
    case "webdav":
      return c.baseUrl || "未配置服务地址";
    default:
      return "";
  }
}
