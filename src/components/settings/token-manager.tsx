"use client";

import {
  Button,
  Chip,
  Description,
  Input,
  Label,
  ListBox,
  Modal,
  NumberField,
  Select,
  Switch,
  TextField,
  toast,
} from "@heroui/react";
import { Copy, PencilLine, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, formatDate } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ApiToken, TokenPermission } from "@/types/api";

const PERMISSION_LABELS: { id: TokenPermission; label: string }[] = [
  { id: "upload", label: "上传" },
  { id: "delete", label: "删除" },
  { id: "list", label: "列出" },
  { id: "manage", label: "管理" },
];

const UNITS: { id: string; label: string; ms: number | null }[] = [
  { id: "s", label: "秒", ms: 1000 },
  { id: "m", label: "分", ms: 60_000 },
  { id: "h", label: "小时", ms: 3_600_000 },
  { id: "d", label: "天", ms: 86_400_000 },
  { id: "M", label: "月", ms: null },
  { id: "Y", label: "年", ms: null },
];

/** 由数值 + 单位计算过期时间 ISO 字符串 */
export function computeExpiresAt(value: number, unit: string): string {
  const u = UNITS.find((x) => x.id === unit);
  const base = new Date();
  if (!u) return base.toISOString();
  if (u.ms !== null) return new Date(base.getTime() + value * u.ms).toISOString();
  if (unit === "M") base.setUTCMonth(base.getUTCMonth() + value);
  else base.setUTCFullYear(base.getUTCFullYear() + value);
  return base.toISOString();
}

/** API Token 管理：列表 + 创建 / 编辑 / 删除 */
export function TokenManager() {
  const [tokens, setTokens] = useState<ApiToken[] | null>(null);
  const [editing, setEditing] = useState<ApiToken | null>(null);
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiToken | null>(null);

  function reload() {
    void api
      .listTokens()
      .then((r) => setTokens(r.tokens || []))
      .catch((e) => toast.danger(e instanceof ApiError ? e.message : "加载 Token 列表失败"));
  }

  useEffect(reload, []);

  async function remove(t: ApiToken) {
    setPendingDelete(null);
    try {
      await api.deleteToken(t.id);
      toast.success("Token 已删除");
      reload();
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "删除失败");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">用于外部程序调用上传 / 管理接口</p>
        <Button variant="secondary" size="sm" onPress={() => setCreating(true)}>
          <Plus className="size-4" />
          新建 Token
        </Button>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="px-3 py-2 font-medium">名称</th>
              <th className="px-3 py-2 font-medium">权限</th>
              <th className="px-3 py-2 font-medium">创建时间</th>
              <th className="px-3 py-2 font-medium">状态</th>
              <th className="px-3 py-2 font-medium">过期</th>
              <th className="px-3 py-2 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {(tokens || []).map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0">
                <td className="max-w-[12rem] truncate px-3 py-2 font-medium">{t.name}</td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap gap-1">
                    {t.permissions.map((p) => (
                      <Chip key={p} variant="secondary" size="sm">
                        {PERMISSION_LABELS.find((x) => x.id === p)?.label || p}
                      </Chip>
                    ))}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDate(t.createdAt)}</td>
                <td className="px-3 py-2">
                  <ExpiredChip expiresAt={t.expiresAt} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-muted">
                  {t.expiresAt ? formatDate(t.expiresAt) : "永不过期"}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="flex gap-1">
                    <Button isIconOnly size="sm" variant="ghost" aria-label="编辑 Token" onPress={() => setEditing(t)}>
                      <PencilLine className="size-4" />
                    </Button>
                    <Button isIconOnly size="sm" variant="ghost" aria-label="删除 Token" onPress={() => setPendingDelete(t)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </span>
                </td>
              </tr>
            ))}
            {tokens && tokens.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-muted">
                  暂无 Token
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {creating && (
        <TokenEditModal
          onClose={() => setCreating(false)}
          onSubmit={async (payload) => {
            try {
              const t = await api.createToken(payload);
              setCreating(false);
              setNewToken(t.token || null);
              reload();
            } catch (e) {
              toast.danger(e instanceof ApiError ? e.message : "创建失败");
            }
          }}
        />
      )}
      {editing && (
        <TokenEditModal
          token={editing}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            try {
              await api.updateToken({ tokenId: editing.id, permissions: payload.permissions, expiresAt: payload.expiresAt, autoDelete: payload.autoDelete });
              setEditing(null);
              toast.success("Token 已更新");
              reload();
            } catch (e) {
              toast.danger(e instanceof ApiError ? e.message : "更新失败");
            }
          }}
        />
      )}
      {newToken && <TokenRevealModal token={newToken} onClose={() => setNewToken(null)} />}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`删除 Token「${pendingDelete?.name || ""}」？`}
        description="删除后使用该 Token 的外部程序会立即失去访问权限，操作不可撤销。"
        confirmLabel="删除 Token"
        onConfirm={() => {
          if (pendingDelete) void remove(pendingDelete);
        }}
      />
    </div>
  );
}

function ExpiredChip({ expiresAt }: { expiresAt: string | null }) {
  const expired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
  return expired ? (
    <Chip color="danger" variant="secondary" size="sm">
      已过期
    </Chip>
  ) : (
    <Chip color="success" variant="secondary" size="sm">
      有效
    </Chip>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto rounded-xl border border-border">{children}</div>;
}

function TokenEditModal({
  token,
  onClose,
  onSubmit,
}: {
  token?: ApiToken;
  onClose: () => void;
  onSubmit: (payload: { name: string; permissions: TokenPermission[]; expiresAt: string | null; autoDelete: boolean }) => Promise<void>;
}) {
  const editing = !!token;
  const [name, setName] = useState(token?.name || "");
  const [permissions, setPermissions] = useState<TokenPermission[]>(token?.permissions || []);
  const [neverExpire, setNeverExpire] = useState(!token?.expiresAt);
  const [expireValue, setExpireValue] = useState(30);
  const [expireUnit, setExpireUnit] = useState("d");
  const [autoDelete, setAutoDelete] = useState(token?.autoDelete ?? false);
  const [pending, setPending] = useState(false);

  const expiresAt = neverExpire ? null : computeExpiresAt(expireValue, expireUnit);

  function togglePermission(p: TokenPermission) {
    setPermissions((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function submit() {
    if (!name.trim() || permissions.length === 0) return;
    setPending(true);
    await onSubmit({ name: name.trim(), permissions, expiresAt, autoDelete });
    setPending(false);
  }

  return (
    <Modal>
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{editing ? "编辑 Token" : "新建 Token"}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="flex flex-col gap-4">
                <TextField value={name} onChange={setName} isDisabled={editing} isRequired>
                  <Label>名称</Label>
                  <Input placeholder="如 picgo-token" />
                </TextField>
                <div>
                  <p className="mb-2 text-sm font-medium">权限</p>
                  <div className="flex flex-wrap gap-4">
                    {PERMISSION_LABELS.map((p) => (
                      <Switch key={p.id} isSelected={permissions.includes(p.id)} onChange={() => togglePermission(p.id)}>
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          {p.label}
                        </Switch.Content>
                      </Switch>
                    ))}
                  </div>
                </div>
                <Switch isSelected={neverExpire} onChange={setNeverExpire}>
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    永不过期
                  </Switch.Content>
                </Switch>
                {!neverExpire && (
                  <div className="grid grid-cols-2 gap-3">
                    <NumberField value={expireValue} onChange={(v) => setExpireValue(Number(v) || 0)} minValue={1}>
                      <Label>有效期</Label>
                      <NumberField.Group>
                        <NumberField.Input />
                        <NumberField.IncrementButton />
                        <NumberField.DecrementButton />
                      </NumberField.Group>
                    </NumberField>
                    <Select aria-label="时间单位" selectedKey={expireUnit} onSelectionChange={(k) => k && setExpireUnit(String(k))}>
                      <Label>单位</Label>
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {UNITS.map((u) => (
                            <ListBox.Item key={u.id} id={u.id}>
                              {u.label}
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                  </div>
                )}
                <Switch isSelected={autoDelete} onChange={setAutoDelete}>
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    过期后自动删除
                  </Switch.Content>
                </Switch>
                <Description>过期时间：{expiresAt || "永不过期"}</Description>
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary" onPress={onClose}>
                取消
              </Button>
              <Button variant="primary" isPending={pending} isDisabled={!name.trim() || permissions.length === 0} onPress={() => void submit()}>
                {editing ? "保存" : "创建"}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function TokenRevealModal({ token, onClose }: { token: string; onClose: () => void }) {
  return (
    <Modal>
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Token 创建成功</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="mb-2 text-sm font-medium text-warning">完整 Token 仅显示这一次，请立即复制保存。</p>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface p-3">
                <code className="min-w-0 flex-1 break-all text-xs">{token}</code>
                <Button
                  isIconOnly
                  size="sm"
                  variant="secondary"
                  aria-label="复制 Token"
                  onPress={() => {
                    void navigator.clipboard.writeText(token).then(() => toast.success("已复制到剪贴板"));
                  }}
                >
                  <Copy className="size-4" />
                </Button>
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="primary" onPress={onClose}>
                我已保存
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
