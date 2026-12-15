"use client";

import { Button, Chip, Input, Label, ListBox, Modal, Select, Tabs, TextField, toast, useOverlayState } from "@heroui/react";
import { Copy, Download, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { FileItem } from "@/types/api";
import { api, ApiError, formatBytes, formatDate, previewUrl } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buildLink, channelLinks, LINK_FORMATS, type LinkFormat } from "@/lib/links";
import { overlayBridge } from "@/lib/overlay";
import { FileThumb } from "./file-thumb";
import { TagEditor } from "./tag-editor";

interface Props {
  item: FileItem | null;
  urlPrefix?: string;
  onClose: () => void;
  onChanged: () => void;
}

/** 文件详情弹窗：预览、元数据、链接与快捷操作（居中展示，替代侧边抽屉） */
export function FileDetailDrawer({ item, urlPrefix, onClose, onChanged }: Props) {
  const state = useOverlayState();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [moving, setMoving] = useState(false);
  const [targetDir, setTargetDir] = useState("");
  const [dirs, setDirs] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [editingExpiry, setEditingExpiry] = useState(false);
  const [expiryValue, setExpiryValue] = useState("");
  const [activeFormat, setActiveFormat] = useState<LinkFormat>("url");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (item) {
      state.open();
      setRenaming(false);
      setMoving(false);
      setNewName(item.metadata.FileName ?? item.name);
      setTags(item.metadata.Tags || []);
      setEditingExpiry(false);
    } else {
      state.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  useEffect(() => {
    if (!moving) return;
    void api.directoryTree().then((r) => setDirs(flatten(r.tree))).catch(() => setDirs([]));
  }, [moving]);

  if (!item) return null;
  const m = item.metadata;
  const channelExtras = channelLinks(item, { urlPrefix }).slice(1);

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("已复制");
  }

  const doRename = async () => {
    const v = newName.trim();
    if (!v || v === m.FileName) return setRenaming(false);
    const dir = item.name.includes("/") ? item.name.slice(0, item.name.lastIndexOf("/") + 1) : "";
    try {
      await api.rename(item.name, `${dir}${v}`);
      toast.success("已重命名");
      setRenaming(false);
      onChanged();
      onClose();
    } catch (e) {
      toast.danger(e instanceof ApiError && e.status === 409 ? "目标文件名已存在" : "重命名失败");
    }
  }

  const doMove = async () => {
    try {
      await api.move(item.name, targetDir);
      toast.success("已移动");
      setMoving(false);
      onChanged();
      onClose();
    } catch {
      toast.danger("移动失败");
    }
  }

  const doDelete = async () => {
    setConfirmDelete(false);
    try {
      await api.deleteOne(item.name);
      toast.success("已删除");
      onChanged();
      onClose();
    } catch {
      toast.danger("删除失败");
    }
  }

  const saveExpiry = async () => {
    const ts = expiryValue ? new Date(expiryValue).getTime() : null;
    if (ts && ts <= Date.now()) {
      toast.warning("过期时间必须晚于当前时间");
      return;
    }
    try {
      await api.updateMetadata(item.name, { ExpiresAt: ts });
      toast.success(ts ? "有效期已更新" : "已改为永久");
      setEditingExpiry(false);
      onChanged();
      onClose();
    } catch (e) {
      toast.danger(e instanceof ApiError && e.status === 409 ? "文件已到期，等待清理" : "保存失败");
    }
  };

  const toggleBlock = async () => {
    try {
      await api.setListType(item.name, m.ListType === "Block" ? "white" : "block");
      toast.success(m.ListType === "Block" ? "已取消屏蔽" : "已屏蔽");
      onChanged();
      onClose();
    } catch {
      toast.danger("操作失败");
    }
  }

  const closeDrawer = () => {
    state.setOpen(false);
    onClose();
  };
  const overlay = overlayBridge(state.isOpen, closeDrawer);
  if (!overlay.mounted) return null;

  return (
    <>
      <Modal.Backdrop {...overlay.props}>
        <Modal.Container size="lg">
          <Modal.Dialog className="sm:max-w-2xl">
            <Modal.CloseTrigger onPress={closeDrawer} />
            <Modal.Header>
              <Modal.Heading className="truncate pr-8">{m.FileName ?? item.name}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto">
              <div className="flex items-center justify-center overflow-hidden rounded-xl bg-surface-secondary">
                <FileThumb id={item.name} meta={m} className="max-h-64 w-full object-contain" />
              </div>

              <Tabs selectedKey={activeFormat} onSelectionChange={(k) => k && setActiveFormat(k as LinkFormat)} className="w-full">
                <Tabs.ListContainer>
                  <Tabs.List aria-label="链接格式">
                    {LINK_FORMATS.map((f) => (
                      <Tabs.Tab key={f.id} id={f.id}>
                        {f.label}
                        <Tabs.Indicator />
                      </Tabs.Tab>
                    ))}
                  </Tabs.List>
                </Tabs.ListContainer>
                {LINK_FORMATS.map((f) => (
                  <Tabs.Panel key={f.id} id={f.id}>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-auto w-full justify-start overflow-hidden py-2 font-normal"
                      aria-label="点击复制链接"
                      onPress={() => void copy(buildLink(item.name, m.FileName ?? item.name, f.id, { urlPrefix }))}
                    >
                      <span className="truncate font-mono text-xs">{buildLink(item.name, m.FileName ?? item.name, f.id, { urlPrefix })}</span>
                    </Button>
                  </Tabs.Panel>
                ))}
              </Tabs>

              {channelExtras.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {channelExtras.map((l) => (
                    <Button key={l.label} size="sm" variant="secondary" onPress={() => void copy(l.value)}>
                      <Copy className="size-3.5" /> {l.label}
                    </Button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onPress={() => window.open(previewUrl(item.name), "_blank")}>
                  <ExternalLink className="size-4" /> 预览
                </Button>
                <Button size="sm" variant="secondary" onPress={() => (window.location.href = previewUrl(item.name))}>
                  <Download className="size-4" /> 下载
                </Button>
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">ID</dt>
                <dd className="truncate font-mono text-xs" title={item.name}>
                  {item.name}
                </dd>
                <dt className="text-muted">大小</dt>
                <dd className="tabular-nums">{formatBytes(m.FileSizeBytes ?? Number(m.FileSize))}</dd>
                <dt className="text-muted">类型</dt>
                <dd>{m.FileType || "-"}</dd>
                <dt className="text-muted">渠道</dt>
                <dd>
                  {m.ChannelName ?? m.Channel}
                </dd>
                <dt className="text-muted">上传时间</dt>
                <dd className="tabular-nums">{formatDate(m.TimeStamp)}</dd>
                {m.UploadIP && (
                  <>
                    <dt className="text-muted">来源 IP</dt>
                    <dd className="font-mono text-xs">{m.UploadIP}</dd>
                  </>
                )}
                <dt className="text-muted">有效期</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  {m.ExpiresAt ? (
                    <>
                      <span className={`tabular-nums ${m.ExpiresAt < Date.now() ? "text-danger" : ""}`}>{formatDate(m.ExpiresAt)}</span>
                      {!editingExpiry && (
                        <Button size="sm" variant="ghost" onPress={() => { setEditingExpiry(true); setExpiryValue(""); }}>
                          修改
                        </Button>
                      )}
                    </>
                  ) : (
                    <span className="text-muted">永久</span>
                  )}
                  {!m.ExpiresAt && !editingExpiry && (
                    <Button size="sm" variant="ghost" onPress={() => setEditingExpiry(true)}>
                      设置
                    </Button>
                  )}
                  {editingExpiry && (
                    <span className="flex items-center gap-1">
                      <input
                        type="datetime-local"
                        aria-label="过期时间"
                        value={expiryValue}
                        onChange={(e) => setExpiryValue(e.target.value)}
                        className="rounded-lg border border-border bg-field px-2 py-1 text-xs"
                      />
                      <Button size="sm" variant="primary" onPress={() => void saveExpiry()}>保存</Button>
                      <Button size="sm" variant="tertiary" onPress={() => setEditingExpiry(false)}>取消</Button>
                    </span>
                  )}
                </dd>
                <dt className="text-muted">状态</dt>
                <dd className="flex gap-1">
                  {m.ListType === "Block" && <Chip size="sm" color="danger" variant="soft">已屏蔽</Chip>}
                  {m.ListType === "White" && <Chip size="sm" color="success" variant="soft">白名单</Chip>}
                  {(!m.ListType || m.ListType === "None") && <Chip size="sm" variant="soft">正常</Chip>}
                </dd>
                <dt className="text-muted">标签</dt>
                <dd>
                  <TagEditor fileId={item.name} tags={tags} onChanged={setTags} />
                </dd>
              </dl>

              {renaming ? (
                <div className="flex flex-col gap-3 rounded-xl bg-surface-secondary p-4">
                  <TextField value={newName} onChange={setNewName} autoFocus>
                    <Label>新文件名</Label>
                    <Input />
                  </TextField>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="tertiary" onPress={() => setRenaming(false)}>
                      取消
                    </Button>
                    <Button size="sm" variant="primary" onPress={() => void doRename()}>
                      保存
                    </Button>
                  </div>
                </div>
              ) : moving ? (
                <div className="flex flex-col gap-3 rounded-xl bg-surface-secondary p-4">
                  <Select aria-label="目标目录" selectedKey={targetDir || "__root"} onSelectionChange={(k) => setTargetDir(k === "__root" || !k ? "" : String(k))}>
                    <Label>目标目录</Label>
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        <ListBox.Item id="__root">根目录</ListBox.Item>
                        {dirs.map((d) => (
                          <ListBox.Item key={d} id={d}>
                            {d}
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="tertiary" onPress={() => setMoving(false)}>
                      取消
                    </Button>
                    <Button size="sm" variant="primary" onPress={() => void doMove()}>
                      移动
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button size="sm" variant="ghost" onPress={() => setRenaming(true)}>
                    <Pencil className="size-4" /> 重命名
                  </Button>
                  <Button size="sm" variant="ghost" onPress={() => setMoving(true)}>
                    移动到
                  </Button>
                  <Button size="sm" variant="ghost" onPress={() => void toggleBlock()}>
                    {m.ListType === "Block" ? "取消屏蔽" : "屏蔽"}
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-danger" onPress={() => setConfirmDelete(true)}>
                    <Trash2 className="size-4" /> 删除
                  </Button>
                </div>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <ConfirmDialog
        isOpen={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="删除这个文件？"
        description={`将删除 ${m.FileName ?? item.name}，其链接会立即失效且无法恢复。`}
        confirmLabel="删除文件"
        onConfirm={() => void doDelete()}
      />
    </>
  );
}

function flatten(node: { path: string; children?: { path: string }[] }, acc: string[] = []): string[] {
  if (node.path) acc.push(node.path);
  node.children?.forEach((c) => flatten(c as never, acc));
  return acc;
}
