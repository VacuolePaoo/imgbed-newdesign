"use client";

import {
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  TextArea,
  TextField,
  toast,
} from "@heroui/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Channels, PageSettings, SettingsField } from "@/types/api";
import { ChannelOptionContent, ChannelSelectValue } from "./channel-icon";
import { LabeledSwitch, SaveBar, SettingsSection } from "./shared";
import { useSite } from "@/hooks/use-site";

type ValueMap = Record<string, unknown>;

function initValues(config: SettingsField[]): ValueMap {
  const map: ValueMap = {};
  for (const item of config) {
    const raw = item.value ?? item.default;
    if (item.type === "boolean") {
      map[item.id] = typeof raw === "boolean" ? raw : raw === "true";
    } else {
      map[item.id] = raw === undefined || raw === null ? "" : String(raw);
    }
  }
  return map;
}

/** 网页设置：服务端驱动的配置表单 */
export function PageSettingsTab() {
  const [config, setConfig] = useState<SettingsField[] | null>(null);
  const [channels, setChannels] = useState<Channels | null>(null);
  const [values, setValues] = useState<ValueMap>({});
  const [snapshot, setSnapshot] = useState("");
  const [refreshAnnouncement, setRefreshAnnouncement] = useState(false);
  const [saving, setSaving] = useState(false);
  const { refresh } = useSite();

  useEffect(() => {
    void (async () => {
      try {
        const [page, chs] = await Promise.all([
          api.getPageSettings() as Promise<PageSettings>,
          api.channels().catch(() => null),
        ]);
        const cfg = page.config || [];
        const init = initValues(cfg);
        setConfig(cfg);
        setValues(init);
        setSnapshot(JSON.stringify(init));
        setChannels(chs);
      } catch (e) {
        toast.danger(e instanceof ApiError ? e.message : "加载设置失败");
      }
    })();
  }, []);

  const dirty = useMemo(
    () => !!config && (JSON.stringify(values) !== snapshot || refreshAnnouncement),
    [config, values, snapshot, refreshAnnouncement],
  );

  const set = useCallback((id: string, v: unknown) => {
    setValues((prev) => ({ ...prev, [id]: v }));
  }, []);

  async function save() {
    if (!config) return;
    setSaving(true);
    try {
      await api.saveSettings("page", {
        config: config.map((f) => ({ id: f.id, value: values[f.id] })),
        refreshAnnouncement,
      });
      setRefreshAnnouncement(false);
      setSnapshot(JSON.stringify(values));
      toast.success("设置已保存");
      void refresh();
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

  // 按 category 分组（保持出现顺序）
  const groups = new Map<string, SettingsField[]>();
  for (const item of config) {
    const key = item.category || "其他设置";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }

  const channelType = String(values["defaultUploadChannel"] || "");
  const channelList =
    (channels && (channels[channelType as keyof Channels] as { name: string }[])) || [];

  return (
    <div className="flex flex-col gap-6">
      {[...groups.entries()].map(([name, items]) => {
        const booleanItems = items.filter((i) => i.type === "boolean");
        const fieldItems = items.filter((i) => i.type !== "boolean");
        return (
          <SettingsSection key={name} stacked title={name}>
            {booleanItems.length > 0 && (
              <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {booleanItems.map((item) => (
                  <div key={item.id} className="px-3 py-2.5">
                    <LabeledSwitch
                      label={item.label}
                      isSelected={!!values[item.id]}
                      onChange={(v) => set(item.id, v)}
                      isDisabled={!!item.fixed}
                    />
                  </div>
                ))}
              </div>
            )}
            {fieldItems.length > 0 && (
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
                {fieldItems.map((item) => (
                  <FieldRow
                    key={item.id}
                    item={item}
                    value={values[item.id]}
                    onChange={(v) => set(item.id, v)}
                    channelType={channelType}
                    channelList={channelList}
                    channelDisabled={!channelType || channelList.length === 0}
                    refreshAnnouncement={refreshAnnouncement}
                    onRefreshAnnouncement={setRefreshAnnouncement}
                  />
                ))}
              </div>
            )}
          </SettingsSection>
        );
      })}
      <SaveBar onSave={() => void save()} saving={saving} dirty={dirty} />
    </div>
  );
}

function FieldRow({
  item,
  value,
  onChange,
  channelType,
  channelList,
  channelDisabled,
  refreshAnnouncement,
  onRefreshAnnouncement,
}: {
  item: SettingsField;
  value: unknown;
  onChange: (v: unknown) => void;
  channelType: string;
  channelList: { name: string }[];
  channelDisabled: boolean;
  refreshAnnouncement: boolean;
  onRefreshAnnouncement: (v: boolean) => void;
}) {
  const span = item.type === "textarea" ? "lg:col-span-2" : "";

  if (item.type === "select") {
    const isChannelSelect = item.id === "defaultUploadChannel";
    const selected = value === "" || value === undefined ? undefined : String(value);
    return (
      <div className={`flex flex-col gap-1.5 ${span}`}>
        <Select
          aria-label={item.label}
          selectedKey={selected}
          onSelectionChange={(k) => k && onChange(String(k))}
          placeholder="请选择"
          isDisabled={!!item.fixed}
        >
          <Label className="text-sm font-medium">{item.label}</Label>
          <Select.Trigger>
            {isChannelSelect ? (
              <ChannelSelectValue channel={selected} placeholder="请选择" />
            ) : (
              <Select.Value />
            )}
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {(item.options || []).map((opt) => (
                <ListBox.Item
                  key={String(opt.value)}
                  id={String(opt.value)}
                  textValue={opt.label}
                >
                  {isChannelSelect ? (
                    <ChannelOptionContent channel={String(opt.value)}>
                      {opt.label}
                    </ChannelOptionContent>
                  ) : (
                    opt.label
                  )}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
    );
  }

  if (item.type === "channelName") {
    const selected = value === "" || value === undefined ? undefined : String(value);
    return (
      <div className={`flex flex-col gap-1.5 ${span}`}>
        <Select
          aria-label={item.label}
          selectedKey={selected}
          onSelectionChange={(k) => onChange(k ? String(k) : "")}
          placeholder={channelDisabled ? "请先选择渠道类型" : "请选择渠道"}
          isDisabled={channelDisabled}
        >
          <Label className="text-sm font-medium">{item.label}</Label>
          <Select.Trigger>
            <ChannelSelectValue
              channel={channelType}
              placeholder={channelDisabled ? "请先选择渠道类型" : "请选择渠道"}
            />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {channelList.map((c) => (
                <ListBox.Item key={c.name} id={c.name} textValue={c.name}>
                  <ChannelOptionContent channel={channelType}>{c.name}</ChannelOptionContent>
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
    );
  }

  if (item.type === "textarea") {
    return (
      <div className={`flex flex-col gap-1.5 ${span}`}>
        <TextField value={String(value ?? "")} onChange={(v) => onChange(v)} isDisabled={!!item.fixed}>
          <Label className="text-sm font-medium">{item.label}</Label>
          <TextArea rows={4} placeholder={item.placeholder} />
        </TextField>
        {item.id === "announcement" && (
          <div className="mt-1 rounded-lg border border-border px-3 py-2.5">
            <LabeledSwitch
              label="保存后重新展示公告"
              isSelected={refreshAnnouncement}
              onChange={onRefreshAnnouncement}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${span}`}>
      <TextField value={String(value ?? "")} onChange={(v) => onChange(v)} isDisabled={!!item.fixed}>
        <Label className="text-sm font-medium">{item.label}</Label>
        <Input placeholder={item.placeholder} />
      </TextField>
    </div>
  );
}