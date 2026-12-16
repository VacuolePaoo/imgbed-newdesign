"use client";

import { Input, Label, ListBox, Select, Spinner, TextField, toast } from "@heroui/react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Channels } from "@/types/api";
import { ChannelOptionContent, ChannelSelectValue, channelDisplayName } from "./channel-icon";
import { SecretField } from "./secret-field";
import { LabeledSwitch, SaveBar, SettingsSection } from "./shared";
import type { OthersSettings } from "./types";

/** 其他设置：遥测 / Cloudflare API / 随机图 / 公开浏览 / WebDAV */
export function OthersSettingsTab() {
  const [config, setConfig] = useState<OthersSettings | null>(null);
  const [snapshot, setSnapshot] = useState("");
  const [channels, setChannels] = useState<Channels | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [cfg, chs] = await Promise.all([
          api.getSettings<OthersSettings>("others"),
          api.channels().catch(() => null),
        ]);
        setConfig(cfg);
        setSnapshot(JSON.stringify(cfg));
        setChannels(chs);
      } catch (e) {
        toast.danger(e instanceof ApiError ? e.message : "加载设置失败");
      }
    })();
  }, []);

  async function save() {
    if (!config) return;
    setSaving(true);
    try {
      await api.saveSettings("others", config);
      setSnapshot(JSON.stringify(config));
      toast.success("设置已保存");
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  if (!config) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  const { telemetry, randomImageAPI, cloudflareApiToken, webDAV, publicBrowse } = config;

  const channelTypes = channels ? (Object.keys(channels) as (keyof Channels)[]) : [];
  const selectedType = webDAV.uploadChannel as keyof Channels | "";
  const nameList = (selectedType && (channels?.[selectedType] as { name: string }[])) || [];

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection stacked title="遥测">
        <LabeledSwitch
          label="启用遥测"
          isSelected={telemetry.enabled}
          onChange={(v) => setConfig({ ...config, telemetry: { ...telemetry, enabled: v } })}
        />
      </SettingsSection>

      <SettingsSection stacked title="Cloudflare API">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TextField
            value={cloudflareApiToken.CF_ZONE_ID}
            onChange={(v) => setConfig({ ...config, cloudflareApiToken: { ...cloudflareApiToken, CF_ZONE_ID: v } })}
          >
            <Label>Zone ID</Label>
            <Input />
          </TextField>
          <TextField
            value={cloudflareApiToken.CF_EMAIL}
            onChange={(v) => setConfig({ ...config, cloudflareApiToken: { ...cloudflareApiToken, CF_EMAIL: v } })}
          >
            <Label>账户邮箱</Label>
            <Input placeholder="admin@example.com" />
          </TextField>
          <div className="lg:col-span-2">
            <SecretField
              label="API Key"
              value={cloudflareApiToken.CF_API_KEY}
              onChange={(v) => setConfig({ ...config, cloudflareApiToken: { ...cloudflareApiToken, CF_API_KEY: v } })}
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection stacked title="随机图 API">
        <LabeledSwitch
          label="启用随机图 API"
          isSelected={randomImageAPI.enabled}
          onChange={(v) => setConfig({ ...config, randomImageAPI: { ...randomImageAPI, enabled: v } })}
        />
        <TextField
          value={randomImageAPI.allowedDir}
          onChange={(v) => setConfig({ ...config, randomImageAPI: { ...randomImageAPI, allowedDir: v } })}
        >
          <Label>允许的目录</Label>
          <Input placeholder="wallpaper,photos" />
        </TextField>
      </SettingsSection>

      <SettingsSection stacked title="公开浏览">
        <LabeledSwitch
          label="启用公开浏览"
          isSelected={publicBrowse.enabled}
          onChange={(v) => setConfig({ ...config, publicBrowse: { ...publicBrowse, enabled: v } })}
        />
        <TextField
          value={publicBrowse.allowedDir}
          onChange={(v) => setConfig({ ...config, publicBrowse: { ...publicBrowse, allowedDir: v } })}
        >
          <Label>允许的目录</Label>
          <Input placeholder="wallpaper,photos,album" />
        </TextField>
      </SettingsSection>

      <SettingsSection stacked title="WebDAV">
        <LabeledSwitch
          label="启用 WebDAV"
          isSelected={webDAV.enabled}
          onChange={(v) => setConfig({ ...config, webDAV: { ...webDAV, enabled: v } })}
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TextField
            value={webDAV.username}
            onChange={(v) => setConfig({ ...config, webDAV: { ...webDAV, username: v } })}
          >
            <Label>用户名</Label>
            <Input placeholder="dav-user" />
          </TextField>
          <SecretField
            label="密码"
            value={webDAV.password}
            onChange={(v) => setConfig({ ...config, webDAV: { ...webDAV, password: v } })}
          />
          <Select
            aria-label="上传渠道类型"
            selectedKey={webDAV.uploadChannel || undefined}
            placeholder="选择渠道类型"
            onSelectionChange={(k) => {
              const type = k ? String(k) : "";
              setConfig({ ...config, webDAV: { ...webDAV, uploadChannel: type, channelName: "" } });
            }}
          >
            <Label>上传渠道类型</Label>
            <Select.Trigger>
              <ChannelSelectValue channel={webDAV.uploadChannel} placeholder="选择渠道类型" />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {channelTypes.map((t) => (
                  <ListBox.Item
                    key={t}
                    id={t}
                    textValue={channelDisplayName(String(t))}
                  >
                    <ChannelOptionContent channel={String(t)}>
                      {channelDisplayName(String(t))}
                    </ChannelOptionContent>
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          {nameList.length > 1 && (
            <Select
              aria-label="上传渠道名称"
              selectedKey={webDAV.channelName || undefined}
              placeholder="选择渠道名称"
              onSelectionChange={(k) => setConfig({ ...config, webDAV: { ...webDAV, channelName: k ? String(k) : "" } })}
            >
              <Label>上传渠道名称</Label>
              <Select.Trigger>
                <ChannelSelectValue channel={selectedType} placeholder="选择渠道名称" />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {nameList.map((c) => (
                    <ListBox.Item key={c.name} id={c.name} textValue={c.name}>
                      <ChannelOptionContent channel={selectedType}>{c.name}</ChannelOptionContent>
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          )}
        </div>
      </SettingsSection>

      <SaveBar onSave={() => void save()} saving={saving} dirty={JSON.stringify(config) !== snapshot} />
    </div>
  );
}