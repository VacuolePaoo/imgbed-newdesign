"use client";

import {
  Checkbox,
  Description,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  Switch,
  TextArea,
  TextField,
  toast,
} from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Channels, PageSettings, SettingsField } from "@/types/api";
import { SaveBar, SettingsSection } from "./shared";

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
  const [refreshAnnouncement, setRefreshAnnouncement] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [page, chs] = await Promise.all([
          api.getPageSettings() as Promise<PageSettings>,
          api.channels().catch(() => null),
        ]);
        setConfig(page.config || []);
        setValues(initValues(page.config || []));
        setChannels(chs);
      } catch (e) {
        toast.danger(e instanceof ApiError ? e.message : "加载设置失败");
      }
    })();
  }, []);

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

  // 按 category 分组（保持出现顺序）
  const groups = new Map<string, SettingsField[]>();
  for (const item of config) {
    const key = item.category || "其他设置";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }

  const channelType = String(values["defaultUploadChannel"] || "");
  const channelList = (channels && (channels[channelType as keyof Channels] as { name: string }[])) || [];

  return (
    <div className="flex flex-col gap-6">
      {[...groups.entries()].map(([name, items]) => (
        <SettingsSection key={name} title={name}>
          {items.map((item) => (
            <FieldRow
              key={item.id}
              item={item}
              value={values[item.id]}
              onChange={(v) => set(item.id, v)}
              channelList={channelList}
              channelDisabled={!channelType || channelList.length === 0}
              refreshAnnouncement={refreshAnnouncement}
              onRefreshAnnouncement={setRefreshAnnouncement}
            />
          ))}
        </SettingsSection>
      ))}
      <SaveBar onSave={() => void save()} saving={saving} />
    </div>
  );
}

function FieldRow({
  item,
  value,
  onChange,
  channelList,
  channelDisabled,
  refreshAnnouncement,
  onRefreshAnnouncement,
}: {
  item: SettingsField;
  value: unknown;
  onChange: (v: unknown) => void;
  channelList: { name: string }[];
  channelDisabled: boolean;
  refreshAnnouncement: boolean;
  onRefreshAnnouncement: (v: boolean) => void;
}) {
  const tooltip = item.tooltip ? String(item.tooltip).replace(/<br\s*\/?>/g, " ") : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {item.type === "boolean" ? (
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{item.label}</p>
            {tooltip && <p className="mt-0.5 text-xs text-muted">{tooltip}</p>}
          </div>
          <Switch isSelected={!!value} onChange={onChange} isDisabled={!!item.fixed}>
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>
      ) : item.type === "select" ? (
        <Select
          aria-label={item.label}
          selectedKey={value === "" || value === undefined ? undefined : String(value)}
          onSelectionChange={(k) => k && onChange(String(k))}
          isDisabled={!!item.fixed}
        >
          <Label className="text-sm font-medium">{item.label}</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {(item.options || []).map((opt) => (
                <ListBox.Item key={String(opt.value)} id={String(opt.value)}>
                  {opt.label}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      ) : item.type === "channelName" ? (
        <Select
          aria-label={item.label}
          selectedKey={value === "" || value === undefined ? undefined : String(value)}
          onSelectionChange={(k) => onChange(k ? String(k) : "")}
          isDisabled={channelDisabled}
        >
          <Label className="text-sm font-medium">{item.label}</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {channelList.map((c) => (
                <ListBox.Item key={c.name} id={c.name}>
                  {c.name}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
          {tooltip && <Description>{tooltip}</Description>}
        </Select>
      ) : item.type === "textarea" ? (
        <TextField value={String(value ?? "")} onChange={(v) => onChange(v)} isDisabled={!!item.fixed}>
          <Label className="text-sm font-medium">{item.label}</Label>
          <TextArea rows={4} placeholder={item.placeholder} />
          {tooltip && <Description>{tooltip}</Description>}
          {item.id === "announcement" && (
            <Checkbox isSelected={refreshAnnouncement} onChange={onRefreshAnnouncement} className="mt-1">
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                保存时刷新公告版本（让用户重新看到公告）
              </Checkbox.Content>
            </Checkbox>
          )}
        </TextField>
      ) : (
        <TextField value={String(value ?? "")} onChange={(v) => onChange(v)} isDisabled={!!item.fixed}>
          <Label className="text-sm font-medium">{item.label}</Label>
          <Input placeholder={item.placeholder} />
          {tooltip && <Description>{tooltip}</Description>}
        </TextField>
      )}
    </div>
  );
}
