"use client";

import {
  Button,
  Checkbox,
  Input,
  Label,
  ListBox,
  Modal,
  NumberField,
  Select,
  Spinner,
  TextField,
  toast,
  useOverlayState,
} from "@heroui/react";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { KeyValueEditor } from "./editors";
import { SecretField } from "./secret-field";
import { LabeledSwitch, SaveBar, SettingsSection, SettingSwitchCard } from "./shared";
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

type ModerateConfig = SecuritySettings["upload"]["moderate"];
type IpQueryConfig = SecuritySettings["upload"]["ipQuery"];

/** 安全设置：认证 / Token / 图片审查 / IP 属地 / 访问管理 */
export function SecuritySettingsTab() {
  const [config, setConfig] = useState<SecuritySettings | null>(null);
  const [clearUser, setClearUser] = useState(false);
  const [clearAdmin, setClearAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const moderateState = useOverlayState();
  const ipState = useOverlayState();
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
      toast.warning("图片转换尺寸格式不合法");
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
      <SettingsSection stacked title="用户认证">
        <SecretField
          label="认证码"
          value={auth.user.authCode}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, user: { ...auth.user, authCode: v } } })}
          placeholder={auth.user._hasPassword ? "留空则不修改" : "未设置"}
        />
        <ClearPasswordCheckbox checked={clearUser} onChange={setClearUser} hasPassword={!!auth.user._hasPassword} />
      </SettingsSection>

      <SettingsSection title="管理员认证">
        <TextField
          value={auth.admin.adminUsername}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, admin: { ...auth.admin, adminUsername: v } } })}
        >
          <Label>用户名</Label>
          <Input placeholder="admin" />
        </TextField>
        <SecretField
          label="密码"
          value={auth.admin.adminPassword}
          onChange={(v) => setConfig({ ...config, auth: { ...auth, admin: { ...auth.admin, adminPassword: v } } })}
          placeholder={auth.admin._hasPassword ? "留空则不修改" : "未设置"}
        />
        <div className="lg:col-span-2">
          <ClearPasswordCheckbox checked={clearAdmin} onChange={setClearAdmin} hasPassword={!!auth.admin._hasPassword} />
        </div>
      </SettingsSection>

      <SettingsSection stacked title="API Token 管理">
        <TokenManager />
      </SettingsSection>

      <div className="flex flex-col gap-3">
        <SettingSwitchCard
          title="图片审查"
          isSelected={upload.moderate.enabled}
          onToggle={(v) => {
            if (v) moderateState.open();
            else setConfig({ ...config, upload: { ...upload, moderate: { ...upload.moderate, enabled: false } } });
          }}
          onConfigure={() => moderateState.open()}
        />
        <ModerateModal
          state={moderateState}
          config={upload.moderate}
          onSave={(next) =>
            setConfig({ ...config, upload: { ...upload, moderate: { ...next, enabled: true } } })
          }
        />
      </div>

      <div className="flex flex-col gap-3">
        <SettingSwitchCard
          title="IP 属地查询"
          isSelected={upload.ipQuery.enabled}
          onToggle={(v) => {
            if (v) ipState.open();
            else setConfig({ ...config, upload: { ...upload, ipQuery: { ...upload.ipQuery, enabled: false } } });
          }}
          onConfigure={() => ipState.open()}
        />
        <IpQueryModal
          state={ipState}
          config={upload.ipQuery}
          onSave={(next) =>
            setConfig({ ...config, upload: { ...upload, ipQuery: { ...next, enabled: true } } })
          }
        />
      </div>

      <SettingsSection stacked title="访问管理">
        <div className="flex flex-col gap-3">
          <LabeledSwitch
            label="白名单模式"
            isSelected={access.whiteListMode}
            onChange={(v) => setConfig({ ...config, access: { ...access, whiteListMode: v } })}
          />
          <TextField value={access.allowedDomains} onChange={(v) => setConfig({ ...config, access: { ...access, allowedDomains: v } })}>
            <Label>允许的域名</Label>
            <Input placeholder="img.example.com, cdn.example.com" />
          </TextField>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <LabeledSwitch
            label="启用图片转换"
            isSelected={access.imageTransformEnabled}
            onChange={(v) => setConfig({ ...config, access: { ...access, imageTransformEnabled: v } })}
          />
          {access.imageTransformEnabled && (
            <TextField
              value={access.imageTransformAllowedSizes}
              onChange={(v) => setConfig({ ...config, access: { ...access, imageTransformAllowedSizes: v } })}
            >
              <Label>允许的转换尺寸</Label>
              <Input placeholder="autox300, 300xauto, 200x200" />
            </TextField>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <LabeledSwitch
            label="安全会话"
            isSelected={access.sessionSecure}
            onChange={(v) => setConfig({ ...config, access: { ...access, sessionSecure: v } })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              value={access.userSessionMaxAge}
              onChange={(v) => setConfig({ ...config, access: { ...access, userSessionMaxAge: Number(v) || 1 } })}
              minValue={1}
              maxValue={3650}
            >
              <Label>用户会话有效期（天）</Label>
              <NumberField.Group>
                <NumberField.DecrementButton />
                <NumberField.Input />
                <NumberField.IncrementButton />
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
                <NumberField.DecrementButton />
                <NumberField.Input />
                <NumberField.IncrementButton />
              </NumberField.Group>
            </NumberField>
          </div>
        </div>
      </SettingsSection>

      <SaveBar onSave={() => void save()} saving={saving} />
    </div>
  );
}

function ModerateModal({
  state,
  config,
  onSave,
}: {
  state: ReturnType<typeof useOverlayState>;
  config: ModerateConfig;
  onSave: (v: ModerateConfig) => void;
}) {
  const [draft, setDraft] = useState<ModerateConfig>(config);

  useEffect(() => {
    if (state.isOpen) {
      setDraft({ ...config, channel: config.channel || "moderatecontent.com" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  return (
    <Modal state={state}>
      <Modal.Backdrop>
        <Modal.Container size="md">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>图片审查</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <Select
                aria-label="审查服务"
                selectedKey={draft.channel}
                placeholder="选择审查服务"
                onSelectionChange={(k) => k && setDraft({ ...draft, channel: String(k) })}
              >
                <Label>审查服务</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="moderatecontent.com">moderatecontent.com</ListBox.Item>
                    <ListBox.Item id="nsfwjs">NSFW.js（自部署）</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
              {draft.channel === "nsfwjs" ? (
                <TextField value={draft.nsfwApiPath} onChange={(v) => setDraft({ ...draft, nsfwApiPath: v })}>
                  <Label>API 路径</Label>
                  <Input placeholder="https://nsfwjs.example.com/classify" />
                </TextField>
              ) : (
                <SecretField
                  label="API Key"
                  value={draft.moderateContentApiKey}
                  onChange={(v) => setDraft({ ...draft, moderateContentApiKey: v })}
                />
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => state.close()}>
                取消
              </Button>
              <Button
                variant="primary"
                onPress={() => {
                  onSave({ ...draft, enabled: true });
                  state.close();
                }}
              >
                保存
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function IpQueryModal({
  state,
  config,
  onSave,
}: {
  state: ReturnType<typeof useOverlayState>;
  config: IpQueryConfig;
  onSave: (v: IpQueryConfig) => void;
}) {
  const [draft, setDraft] = useState<IpQueryConfig>(config);

  useEffect(() => {
    if (state.isOpen) setDraft(config);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  return (
    <Modal state={state}>
      <Modal.Backdrop>
        <Modal.Container size="lg">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>IP 属地查询</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <TextField
                value={draft.customApi.url}
                onChange={(v) =>
                  setDraft({ ...draft, customApi: { ...draft.customApi, url: v } })
                }
              >
                <Label>API 地址</Label>
                <Input placeholder="https://api.example.com/ip-info" />
              </TextField>
              <div>
                <p className="mb-2 text-sm font-medium">请求参数</p>
                <KeyValueEditor
                  rows={draft.customApi.params}
                  onChange={(params) =>
                    setDraft({ ...draft, customApi: { ...draft.customApi, params } })
                  }
                  keyPlaceholder="参数名"
                  valuePlaceholder="参数值，如 {ip}"
                />
              </div>
              <StringListEditor
                title="响应字段"
                values={draft.customApi.responseFields}
                onChange={(responseFields) =>
                  setDraft({ ...draft, customApi: { ...draft.customApi, responseFields } })
                }
                placeholder="如 data.province"
              />
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => state.close()}>
                取消
              </Button>
              <Button
                variant="primary"
                onPress={() => {
                  onSave({ ...draft, enabled: true });
                  state.close();
                }}
              >
                保存
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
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
        清除密码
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
    </div>
  );
}