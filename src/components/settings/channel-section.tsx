"use client";

import { Button, Chip, Switch } from "@heroui/react";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { ChannelType } from "@/types/api";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChannelEditorButton } from "./channel-editor";
import { ChannelIcon } from "./channel-icon";
import { LabeledSwitch, SettingsSection } from "./shared";
import type { UploadChannel, UploadSectionData } from "./types";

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
      title={
        <span className="flex items-center gap-2">
          <ChannelIcon channel={type} className="size-5" />
          {label}
        </span>
      }
      actions={<ChannelEditorButton type={type} onCreate={addChannel} onUpdate={updateChannel} />}
    >
      {data.channels.length === 0 && <p className="text-sm text-muted lg:col-span-2">暂无渠道</p>}
      {data.channels.map((c) => (
        <div
          key={c.name}
          className="flex flex-col gap-3 rounded-lg border border-border px-3 py-3 sm:flex-row sm:items-center lg:col-span-2"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <ChannelIcon channel={c.type || type} className="mt-0.5 size-5" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="min-w-0 break-all text-sm font-medium">{c.name}</p>
                {c.fixed && (
                  <Chip color="accent" variant="secondary" size="sm" className="shrink-0">
                    环境变量
                  </Chip>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted">{describeChannel(c)}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1.5 self-end sm:self-auto">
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
        </div>
      ))}
      {(data.channels.length >= 2 || data.loadBalance?.enabled === true) && (
        <div className="border-t border-border pt-3 lg:col-span-2">
          <LabeledSwitch
            label="负载均衡"
           
            isSelected={data.loadBalance?.enabled === true}
            onChange={(v) => onChange({ ...data, loadBalance: { enabled: v } })}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`删除渠道「${pendingDelete?.name || ""}」？`}
       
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
