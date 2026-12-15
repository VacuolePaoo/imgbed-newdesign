"use client";

import {
  Button,
  Checkbox,
  Description,
  Input,
  Label,
  ListBox,
  NumberField,
  Select,
  Spinner,
  TextField,
  toast,
} from "@heroui/react";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { KeyValueEditor } from "./editors";
import { LabeledSwitch, SaveBar, SettingsSection } from "./shared";
import { TokenManager } from "./token-manager";
import type { SecuritySettings } from "./types";

const SIZE_PATTERN = /^(auto|[1-9]\d*)x(auto|[1-9]\d*)$/;

function validSizes(v: string): boolean {
  if (!v.trim()) return true;
  return v
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .every((s) => {
      const m = SIZE_PATTERN.exec(s);
      if (!m) return false;
      if (m[1] === "auto" && m[2] === "auto") return false;
      return [m[1], m[2]].every((d) => d === "auto" || Number(d) <= 4096);
    });
}

/** 安全设置：认证 / Token / 图片审查 / IP 属地 / 访问管理 */
export function SecuritySettingsTab() {
  const [config, setConfig] = useState<SecuritySettings | null>(null);
  const [clearUser, setClearUser] = useState(false);
  const [clearAdmin, setClearAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    void api
      .getSettings<SecuritySettings>("security")
      .then(setConfig)
      .catch((e) => toast.danger(e instanceof ApiError ? e.message : "加载设置失败"));
  }, []);

  async function save() {
    if (!config) return;
    if (config.access.imageTransformEnabled && !validSizes(config.access.imageTransformAllowedSizes)) {
      toast.warning("图片转换尺寸格式不合法：应为 auto 或数字组成的 宽x高 对，且不能同时为 auto");
      return;
    }
    setSaving(true);
    try {
      const res = (await api.saveSettings("security", {
        ...config,
        auth: {
          user: { ...config.auth.user, authCode: clearUser ? "" : config.auth.user.authCode, _clear: clearUser },
          admin: {
            ...config.auth.admin,
            adminPassword: clearAdmin ? "" : config.auth.admin.adminPassword,
            _clear: clearAdmin,
          },
        },
      })) as { userPasswordChanged?: boolean; adminPasswordChanged?: boolean };
      if (res?.adminPasswordChanged) {
        toast.warning("管理员密码已修改，即将跳转到登录页");
        setTimeout(() => router.push("/login"), 1500);
      } else {
        toast.success("设置已保存");
      }
      setClearUser(false);
      setClearAdmin(false);
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              auth: {
                user: { ...prev.auth.user, authCode: "" },
                admin: { ...prev.auth.admin, adminPassword: "" },
              },
            }
          : prev,
      );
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

  const { auth, upload, access } = config;

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title="用户认证" description="设置普通用户上传时需要的认证码">
        <TextField
          value={auth.user.authCode}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, user: { ...auth.user, authCode: v } } })}
          type="password"
        >
          <Label>认证码</Label>
          <Input placeholder={auth.user._hasPassword ? "未修改（留空保持原密码）" : "未设置"} />
        </TextField>
        <ClearPasswordCheckbox checked={clearUser} onChange={setClearUser} hasPassword={!!auth.user._hasPassword} />
      </SettingsSection>

      <SettingsSection title="管理员认证" description="管理后台的登录凭据">
        <TextField
          value={auth.admin.adminUsername}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, admin: { ...auth.admin, adminUsername: v } } })}
        >
          <Label>用户名</Label>
          <Input placeholder="admin" />
        </TextField>
        <TextField
          value={auth.admin.adminPassword}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, admin: { ...auth.admin, adminPassword: v } } })}
          type="password"
        >
          <Label>密码</Label>
          <Input placeholder={auth.admin._hasPassword ? "未修改（留空保持原密码）" : "未设置"} />
        </TextField>
        <ClearPasswordCheckbox checked={clearAdmin} onChange={setClearAdmin} hasPassword={!!auth.admin._hasPassword} />
      </SettingsSection>

      <SettingsSection title="API Token 管理" description="管理用于外部调用接口的访问令牌">
        <TokenManager />
      </SettingsSection>

      <SettingsSection title="图片审查" description="上传图片时进行内容审核">
        <LabeledSwitch
          label="启用图片审查"
          isSelected={upload.moderate.enabled}
          onChange={(v) => setConfig({ ...config, upload: { ...upload, moderate: { ...upload.moderate, enabled: v } } })}
        />
        <Select
          aria-label="审查服务"
          selectedKey={upload.moderate.channel}
          placeholder="选择审查服务"
          onSelectionChange={(k) => k && setConfig({ ...config, upload: { ...upload, moderate: { ...upload.moderate, channel: String(k) } } })}
        >
          <Label>审查服务</Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="moderatecontent.com">moderatecontent.com</ListBox.Item>
              <ListBox.Item id="nsfwjs">nsfwjs（自部署）</ListBox.Item>
            </ListBox>
          </Select.Popover>
        </Select>
        {upload.moderate.channel === "nsfwjs" ? (
          <TextField
            value={upload.moderate.nsfwApiPath}
            onChange={(v) => setConfig({ ...config, upload: { ...upload, moderate: { ...upload.moderate, nsfwApiPath: v } } })}
          >
            <Label>API 路径</Label>
            <Input placeholder="https://nsfwjs.example.com/classify" />
          </TextField>
        ) : (
          <TextField
            value={upload.moderate.moderateContentApiKey}
            onChange={(v) => setConfig({ ...config, upload: { ...upload, moderate: { ...upload.moderate, moderateContentApiKey: v } } })}
          >
            <Label>API Key</Label>
            <Input placeholder="moderatecontent.com 的 API Key" />
          </TextField>
        )}
      </SettingsSection>

      <SettingsSection title="IP 属地查询" description="上传时记录访问者的 IP 归属地">
        <LabeledSwitch
          label="启用 IP 属地查询"
          isSelected={upload.ipQuery.enabled}
          onChange={(v) => setConfig({ ...config, upload: { ...upload, ipQuery: { ...upload.ipQuery, enabled: v } } })}
        />
        <TextField
          value={upload.ipQuery.customApi.url}
          onChange={(v) =>
            setConfig({ ...config, upload: { ...upload, ipQuery: { ...upload.ipQuery, customApi: { ...upload.ipQuery.customApi, url: v } } } })
          }
        >
          <Label>API 地址</Label>
          <Input placeholder="https://api.example.com/ip-info" />
        </TextField>
        <div>
          <p className="mb-2 text-sm font-medium">请求参数</p>
          <KeyValueEditor
            rows={upload.ipQuery.customApi.params}
            onChange={(params) =>
              setConfig({ ...config, upload: { ...upload, ipQuery: { ...upload.ipQuery, customApi: { ...upload.ipQuery.customApi, params } } } })
            }
            keyPlaceholder="参数名"
            valuePlaceholder='参数值，如 {ip}'
          />
          <Description>可用占位符 {"{ip}"} 表示访问者的 IP 地址</Description>
        </div>
        <StringListEditor
          title="响应字段"
          values={upload.ipQuery.customApi.responseFields}
          onChange={(responseFields) =>
            setConfig({ ...config, upload: { ...upload, ipQuery: { ...upload.ipQuery, customApi: { ...upload.ipQuery.customApi, responseFields } } } })
          }
          placeholder='如 data.province'
        />
      </SettingsSection>

      <SettingsSection title="访问管理" description="域名白名单、图片转换与会话策略">
        <TextField value={access.allowedDomains} onChange={(v) => setConfig({ ...config, access: { ...access, allowedDomains: v } })}>
          <Label>允许的域名</Label>
          <Input placeholder="img.example.com,cdn.example.com" />
          <Description>多个域名用英文逗号分隔，留空不限制</Description>
        </TextField>
        <LabeledSwitch
          label="白名单模式"
          description="开启后仅允许列表内域名访问，否则列表作为黑名单"
          isSelected={access.whiteListMode}
          onChange={(v) => setConfig({ ...config, access: { ...access, whiteListMode: v } })}
        />
        <LabeledSwitch
          label="启用图片转换"
          description="允许通过 URL 参数对图片进行缩放"
          isSelected={access.imageTransformEnabled}
          onChange={(v) => setConfig({ ...config, access: { ...access, imageTransformEnabled: v } })}
        />
        {access.imageTransformEnabled && (
          <TextField
            value={access.imageTransformAllowedSizes}
            onChange={(v) => setConfig({ ...config, access: { ...access, imageTransformAllowedSizes: v } })}
          >
            <Label>允许的转换尺寸</Label>
            <Input placeholder="autox300,300xauto,200x200"
            />
            <Description>逗号分隔的 宽x高清单，尺寸为 auto 或 1-4096</Description>
          </TextField>
        )}
        <LabeledSwitch
          label="安全会话"
          description="仅通过 HTTPS 传输会话 Cookie"
          isSelected={access.sessionSecure}
          onChange={(v) => setConfig({ ...config, access: { ...access, sessionSecure: v } })}
        />
        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          <NumberField
            value={access.userSessionMaxAge}
            onChange={(v) => setConfig({ ...config, access: { ...access, userSessionMaxAge: Number(v) || 1 } })}
            minValue={1}
            maxValue={3650}
          >
            <Label>用户会话有效期（天）</Label>
            <NumberField.Group>
              <NumberField.Input />
              <NumberField.IncrementButton />
              <NumberField.DecrementButton />
            </NumberField.Group>
          </NumberField>
          <NumberField
            value={access.adminSessionMaxAge}
            onChange={(v) => setConfig({ ...config, access: { ...access, adminSessionMaxAge: Number(v) || 1 } })}
            minValue={1}
            maxValue={3650}
          >
            <Label>管理员会话有效期（天）</Label>
            <NumberField.Group>
              <NumberField.Input />
              <NumberField.IncrementButton />
              <NumberField.DecrementButton />
            </NumberField.Group>
          </NumberField>
        </div>
      </SettingsSection>

      <SaveBar onSave={() => void save()} saving={saving} />
    </div>
  );
}

function ClearPasswordCheckbox({
  checked,
  onChange,
  hasPassword,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  hasPassword: boolean;
}) {
  if (!hasPassword) return null;
  return (
    <Checkbox isSelected={checked} onChange={onChange}>
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        清除密码（保存后失效）
      </Checkbox.Content>
    </Checkbox>
  );
}

/** 简单字符串列表编辑：每行一个值 + 添加 */
function StringListEditor({
  title,
  values,
  onChange,
  placeholder,
}: {
  title: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <div className="flex flex-col gap-2">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <TextField value={v} onChange={(nv) => onChange(values.map((x, j) => (j === i ? nv : x)))} className="flex-1">
              <Input placeholder={placeholder} />
            </TextField>
            <Button isIconOnly variant="ghost" size="sm" aria-label="移除此项" onPress={() => onChange(values.filter((_, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <div>
          <Button variant="secondary" size="sm" onPress={() => onChange([...values, ""])}>
            <Plus className="size-4" />
            添加字段
          </Button>
        </div>
      </div>
      <Description>填写响应 JSON 中表示属地的字段路径，每行一个</Description>
    </div>
  );
}
