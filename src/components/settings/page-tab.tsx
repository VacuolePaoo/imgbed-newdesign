"use client";

import {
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
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Channels, PageSettings, SettingsField } from "@/types/api";
import { SaveBar, SettingsSection } from "./shared";
import { useSite } from "@/hooks/use-site";

type ValueMap = Record<string, unknown>;

/** 少数配置项的后台说明偏"配置语法"，前端换成更直白的指引 */
const FRIENDLY_HINTS: Record<string, string> = {
  bkInterval: "背景图切换间隔，单位毫秒：3000 即每 3 秒换一张",
  uploadBkImg: "上传页背景：填 bing 使用必应每日壁纸，或填一组图片链接自动轮播",
  loginBkImg: "访客登录页背景：填 bing 或一组图片链接",
  adminLoginBkImg: "管理员登录页背景：留空则沿用访客登录页背景",
  adminBkImg: "管理后台（文件、访客、设置）背景：填 bing 或一组图片链接",
  logoUrl: "导航栏左上角的品牌图；不填时使用下方的「网站图标」",
  siteIcon: "浏览器标签页图标，同时作为未设置 Logo 时的品牌图",
  logoLink: "点击左上角 Logo 时打开的地址",
  ownerName: "显示在导航栏、页脚与登录页的站点名称",
  footerLink: "页脚右下角「项目主页」指向的地址",
  bkOpacity: "0 到 1 之间的小数，1 为完全不透明",
};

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

  const dirty = useMemo(() => !!config && (JSON.stringify(values) !== snapshot || refreshAnnouncement), [config, values, snapshot, refreshAnnouncement]);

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
      <SaveBar onSave={() => void save()} saving={saving} dirty={dirty} />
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
  const tooltip = FRIENDLY_HINTS[item.id] || (item.tooltip ? String(item.tooltip).replace(/<br\s*\/?>/g, " ") : undefined);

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
          placeholder="请选择"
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
          placeholder={channelDisabled ? "请先选择渠道类型" : "请选择渠道"}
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
            <div className="mt-3 flex items-start justify-between gap-4 rounded-md border border-separator bg-surface-secondary/60 p-2.5">
              <div>
                <p className="text-sm">保存后让访客重新看到公告</p>
                <p className="mt-0.5 text-xs text-muted">用于修改公告内容后提醒所有人查看；平时保持关闭即可</p>
              </div>
              <Switch isSelected={refreshAnnouncement} onChange={onRefreshAnnouncement} aria-label="保存后让访客重新看到公告">
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </div>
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
