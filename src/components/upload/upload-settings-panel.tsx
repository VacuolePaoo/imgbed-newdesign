"use client";

import { Description, Input, Label, ListBox, Select, Switch, TextField } from "@heroui/react";
import type { Channels } from "@/types/api";
import type { UploadOptions } from "@/hooks/use-uploader";
import { LINK_FORMATS } from "@/lib/links";

interface Props {
  value: UploadOptions;
  onChange: (patch: Partial<UploadOptions>) => void;
  channels: Channels | null;
  expiryOptions: number[];
  dirSuggestions: string[];
}

const NAME_TYPES = [
  { id: "default", label: "时间戳 + 原名", hint: "1734567890123_photo.png" },
  { id: "index", label: "时间戳", hint: "1734567890123.png" },
  { id: "origin", label: "保留原名", hint: "photo.png" },
  { id: "short", label: "短 ID", hint: "aB3xY9kQ.png" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      {children}
    </section>
  );
}

/** 上传设置面板：目标、命名、压缩、链接格式 */
export function UploadSettingsPanel({ value, onChange, channels, expiryOptions, dirSuggestions }: Props) {
  const channelTypes = channels ? (Object.keys(channels) as (keyof Channels)[]) : [];
  const allChannels = channelTypes.flatMap((t) =>
    (channels?.[t] || []).map((c) => ({ id: `${t}:${c.name}`, label: `${t} · ${c.name}` })),
  );
  const selectedChannel = value.uploadChannel && value.channelName ? `${value.uploadChannel}:${value.channelName}` : null;

  return (
    <div className="flex flex-col gap-6">
      <Section title="上传目标">
        <Select
          aria-label="上传渠道"
          placeholder="使用默认渠道"
          selectedKey={selectedChannel}
          onSelectionChange={(k) => {
            const s = k ? String(k) : "";
            const [t, ...rest] = s.split(":");
            onChange({ uploadChannel: t || undefined, channelName: rest.join(":") || undefined });
          }}
        >
          <Label>上传渠道</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {(allChannels.length ? allChannels : [{ id: "__default", label: "默认渠道" }]).map((c) => (
                <ListBox.Item key={c.id} id={c.id}>
                  {c.label}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Select
          aria-label="文件命名"
          selectedKey={value.uploadNameType}
          onSelectionChange={(k) => k && onChange({ uploadNameType: k as UploadOptions["uploadNameType"] })}
        >
          <Label>文件命名</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {NAME_TYPES.map((n) => (
                <ListBox.Item key={n.id} id={n.id} textValue={n.label}>
                  <div className="flex flex-col">
                    <span>{n.label}</span>
                    <span className="font-mono text-xs text-muted">{n.hint}</span>
                  </div>
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <TextField value={value.uploadFolder} onChange={(v) => onChange({ uploadFolder: v })}>
          <Label>目标目录</Label>
          <Input placeholder="留空为根目录，例如 images/2026" list="dir-suggestions" />
          <datalist id="dir-suggestions">
            {dirSuggestions.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <Description>支持多级目录，用 / 分隔；拖入文件夹时自动保留相对路径</Description>
        </TextField>

        {expiryOptions.length > 0 && (
          <Select
            aria-label="有效期"
            selectedKey={value.expire || "forever"}
            onSelectionChange={(k) => k && onChange({ expire: k === "forever" ? undefined : String(k) })}
          >
            <Label>有效期</Label>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="forever">永久</ListBox.Item>
                {expiryOptions.map((o) => (
                  <ListBox.Item key={o} id={String(o)}>
                    {o >= 24 ? `${o / 24} 天` : `${o} 小时`}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}
      </Section>

      <Section title="图片处理">
        <Switch isSelected={value.compress.customerCompress} onChange={(v) => onChange({ compress: { ...value.compress, customerCompress: v } })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            超过阈值时客户端压缩
          </Switch.Content>
        </Switch>
        {value.compress.customerCompress && (
          <div className="grid grid-cols-2 gap-3">
            <TextField
              value={String(value.compress.compressBar)}
              onChange={(v) => onChange({ compress: { ...value.compress, compressBar: Number(v) || 0 } })}
            >
              <Label>压缩阈值 (MB)</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
            <TextField
              value={String(value.compress.compressQuality)}
              onChange={(v) => onChange({ compress: { ...value.compress, compressQuality: Number(v) || 0 } })}
            >
              <Label>目标大小 (MB)</Label>
              <Input type="number" min={0.1} step={0.1} />
            </TextField>
          </div>
        )}
        <Switch isSelected={value.compress.convertToWebp} onChange={(v) => onChange({ compress: { ...value.compress, convertToWebp: v } })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            转换为 WebP
          </Switch.Content>
        </Switch>
        <Switch isSelected={value.serverCompress} onChange={(v) => onChange({ serverCompress: v })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            服务端压缩（Telegram 渠道）
          </Switch.Content>
        </Switch>
      </Section>

      <Section title="上传方式">
        <Switch isSelected={value.externalMode} onChange={(v) => onChange({ externalMode: v })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            外链模式（只登记链接，不下载文件）
          </Switch.Content>
        </Switch>
        <Description>开启后上传页改为粘贴链接，文件仍以 external 渠道写入索引，链接保留原始地址。</Description>
      </Section>

      <Section title="链接格式">
        <Select
          aria-label="默认复制格式"
          selectedKey={value.copyFormat}
          onSelectionChange={(k) => k && onChange({ copyFormat: k as UploadOptions["copyFormat"] })}
        >
          <Label>默认复制格式</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {LINK_FORMATS.map((f) => (
                <ListBox.Item key={f.id} id={f.id} textValue={f.label}>
                  <div className="flex flex-col">
                    <span>{f.label}</span>
                    <span className="font-mono text-xs text-muted">{f.hint}</span>
                  </div>
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Switch isSelected={value.useCustomUrl} onChange={(v) => onChange({ useCustomUrl: v })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            使用自定义链接前缀
          </Switch.Content>
        </Switch>
        {value.useCustomUrl && (
          <TextField value={value.customUrlPrefix} onChange={(v) => onChange({ customUrlPrefix: v })}>
            <Label>自定义前缀</Label>
            <Input placeholder="https://cdn.example.com/" />
          </TextField>
        )}
      </Section>

      <Section title="重试">
        <Switch isSelected={value.autoRetry} onChange={(v) => onChange({ autoRetry: v })}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            失败时自动重试其它渠道
          </Switch.Content>
        </Switch>
      </Section>
    </div>
  );
}
