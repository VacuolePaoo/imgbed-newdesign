"use client";

import { Button, Description, Input, Label, ListBox, Select, toast } from "@heroui/react";
import { Eraser } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ChipListEditor } from "./editors";
import { LabeledSwitch, SettingsSection } from "./shared";
import type { FileExpiryConfig, FileFormatConfig } from "./types";

const EXPIRE_PATTERN = /^[1-9]\d{0,5}[hd]$/;

function validExpireOption(v: string): string | null {
  if (v === "forever") return null;
  if (!EXPIRE_PATTERN.test(v)) return "格式不合法：应为 1-6 位数字 + h/d，或 forever";
  return null;
}

const EXT_PRESETS: { label: string; items: string[] }[] = [
  {
    label: "图片",
    items: ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "ico", "avif"],
  },
  { label: "视频", items: ["mp4", "mkv", "webm", "mov", "avi", "flv"] },
  { label: "音频", items: ["mp3", "flac", "wav", "ogg", "m4a"] },
  {
    label: "文档",
    items: ["txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "md", "csv", "json"],
  },
  { label: "压缩包", items: ["zip", "rar", "7z", "tar", "gz"] },
];

/** 文件有效期 + 格式限制 + 到期清理 */
export function UploadRulesSections({
  fileExpiry,
  fileFormat,
  onExpiryChange,
  onFormatChange,
}: {
  fileExpiry: FileExpiryConfig;
  fileFormat: FileFormatConfig;
  onExpiryChange: (v: FileExpiryConfig) => void;
  onFormatChange: (v: FileFormatConfig) => void;
}) {
  return (
    <>
      <SettingsSection title="文件有效期" description="控制上传文件的默认有效期与可选项">
        <LabeledSwitch
          label="启用有效期"
          description="开启后新上传的文件将按选项自动过期"
          isSelected={fileExpiry.enabled}
          onChange={(v) => onExpiryChange({ ...fileExpiry, enabled: v })}
        />
        {fileExpiry.enabled && (
          <>
            <div>
              <p className="mb-2 text-sm font-medium">有效期选项</p>
              <ChipListEditor
                values={fileExpiry.options}
                onChange={(options) => onExpiryChange({ ...fileExpiry, options })}
                placeholder="如 12h、7d、30d 或 forever"
                max={20}
                validate={validExpireOption}
              />
            </div>
            <Select
              aria-label="默认有效期"
              selectedKey={fileExpiry.defaultExpire}
              placeholder="选择默认有效期"
              onSelectionChange={(k) => k && onExpiryChange({ ...fileExpiry, defaultExpire: String(k) })}
            >
              <Label>默认有效期</Label>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {fileExpiry.options.map((o) => (
                    <ListBox.Item key={o} id={o}>
                      {formatExpireLabel(o)}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <LabeledSwitch
              label="允许用户自定义"
              description="用户上传时可自行输入符合格式的有效期"
              isSelected={fileExpiry.allowCustom}
              onChange={(v) => onExpiryChange({ ...fileExpiry, allowCustom: v })}
            />
          </>
        )}
      </SettingsSection>

      <SettingsSection title="上传格式限制" description="限制允许上传的文件扩展名">
        <LabeledSwitch
          label="启用格式限制"
          isSelected={fileFormat.enabled}
          onChange={(v) => onFormatChange({ ...fileFormat, enabled: v })}
        />
        {fileFormat.enabled && (
          <>
            <Select
              aria-label="限制模式"
              selectedKey={fileFormat.mode}
              placeholder="选择限制模式"
              onSelectionChange={(k) => k && onFormatChange({ ...fileFormat, mode: k as FileFormatConfig["mode"] })}
            >
              <Label>限制模式</Label>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item id="whitelist">白名单（仅允许列出的扩展名）</ListBox.Item>
                  <ListBox.Item id="blacklist">黑名单（禁止列出的扩展名）</ListBox.Item>
                </ListBox>
              </Select.Popover>
            </Select>
            <div>
              <p className="mb-2 text-sm font-medium">
                {fileFormat.mode === "whitelist" ? "允许的扩展名" : "禁止的扩展名"}
              </p>
              <ChipListEditor
                values={fileFormat.extensions}
                onChange={(extensions) => onFormatChange({ ...fileFormat, extensions })}
                placeholder="输入扩展名后回车，如 png"
                quickAdd={EXT_PRESETS}
                addLabel="添加"
              />
              <Description>最多 200 项；白名单模式下需至少一项</Description>
            </div>
          </>
        )}
      </SettingsSection>

      <ExpiryCleanupSection />
    </>
  );
}

function formatExpireLabel(o: string): string {
  if (o === "forever") return "永久";
  const m = /^(\d+)([hd])$/.exec(o);
  if (!m) return o;
  return `${m[1]} ${m[2] === "h" ? "小时" : "天"}`;
}

function ExpiryCleanupSection() {
  const [pending, setPending] = useState<number | null>(null);
  const [cleaning, setCleaning] = useState(false);

  useEffect(() => {
    void api
      .expiryStatus()
      .then((r) => setPending(r.pending ?? 0))
      .catch(() => setPending(null));
  }, []);

  async function cleanup() {
    setCleaning(true);
    try {
      const r = await api.runExpiryCleanup();
      if (r.cleanup) {
        toast.success(`清理完成：删除 ${r.cleanup.deleted} 个，失败 ${r.cleanup.failed} 个`);
      } else {
        toast.success("清理完成");
      }
      const s = await api.expiryStatus();
      setPending(s.pending ?? 0);
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "清理失败");
    } finally {
      setCleaning(false);
    }
  }

  return (
    <SettingsSection title="到期清理" description="删除已过期的文件并释放索引">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm">
          已到期待清理：<span className="font-medium">{pending === null ? "-" : `${pending} 个`}</span>
        </p>
        <Button variant="secondary" isPending={cleaning} isDisabled={pending === 0} onPress={() => void cleanup()}>
          <Eraser className="size-4" />
          立即清理
        </Button>
      </div>
    </SettingsSection>
  );
}
