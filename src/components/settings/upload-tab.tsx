"use client";

import { Spinner, toast } from "@heroui/react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ChannelSection } from "./channel-section";
import { SaveBar } from "./shared";
import { UploadRulesSections } from "./upload-rules";
import { CHANNEL_SECTION_ORDER, type UploadSectionData, type UploadSettings } from "./types";

/** 上传设置：各渠道配置 + 有效期 / 格式限制 */
export function UploadSettingsTab() {
  const [config, setConfig] = useState<UploadSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api
      .getSettings<UploadSettings>("upload")
      .then(setConfig)
      .catch((e) => toast.danger(e instanceof ApiError ? e.message : "加载设置失败"));
  }, []);

  async function save() {
    if (!config) return;
    if (config.fileExpiry.options.some((o) => !/^[1-9]\d{0,5}[hd]$/.test(o) && o !== "forever")) {
      toast.warning("存在不合法的有效期选项");
      return;
    }
    if (config.fileFormat.enabled && config.fileFormat.mode === "whitelist" && config.fileFormat.extensions.length === 0) {
      toast.warning("白名单模式下需至少配置一个允许的扩展名");
      return;
    }
    setSaving(true);
    try {
      await api.saveSettings("upload", config);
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

  return (
    <div className="flex flex-col gap-6">
      {CHANNEL_SECTION_ORDER.map(({ type, label }) => (
        <ChannelSection
          key={type}
          type={type}
          label={label}
          data={config[type] as UploadSectionData}
          onChange={(v) => setConfig({ ...config, [type]: v })}
        />
      ))}

      <UploadRulesSections
        fileExpiry={config.fileExpiry}
        fileFormat={config.fileFormat}
        onExpiryChange={(v) => setConfig({ ...config, fileExpiry: v })}
        onFormatChange={(v) => setConfig({ ...config, fileFormat: v })}
      />

      <SaveBar onSave={() => void save()} saving={saving} />
    </div>
  );
}
