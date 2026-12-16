"use client";

import { Button, Card, Label, ListBox, Modal, Select, Switch, toast, useOverlayState } from "@heroui/react";
import { Eraser, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ChipListEditor } from "./editors";
import { LabeledSwitch } from "./shared";
import type { FileExpiryConfig, FileFormatConfig } from "./types";

const EXPIRE_PATTERN = /^[1-9]\d{0,5}[hd]$/;

function validExpireOption(v: string): string | null {
  if (v === "forever") return null;
  if (!EXPIRE_PATTERN.test(v)) return "格式不合法：应为 1-6 位数字 + h/d，或 forever";
  return null;
}

const EXT_PRESETS: { label: string; items: string[] }[] = [
  {
    label: "图片",
    items: ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "ico", "avif"],
  },
  { label: "视频", items: ["mp4", "mkv", "webm", "mov", "avi", "flv"] },
  { label: "音频", items: ["mp3", "flac", "wav", "ogg", "m4a"] },
  {
    label: "文档",
    items: ["txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "md", "csv", "json"],
  },
  { label: "压缩包", items: ["zip", "rar", "7z", "tar", "gz"] },
];

function formatExpireLabel(o: string): string {
  if (o === "forever") return "永久";
  const m = /^(\d+)([hd])$/.exec(o);
  if (!m) return o;
  return `${m[1]} ${m[2] === "h" ? "小时" : "天"}`;
}

/** 单行设置卡片：左侧标题，右侧可选设置按钮 + 开关 */
function RuleCard({
  title,
  enabled,
  onToggle,
  onConfigure,
  disabled,
}: {
  title: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  onConfigure?: () => void;
  disabled?: boolean;
}) {
  return (
    <Card className="flex-row items-center justify-between gap-4 px-4 py-3">
      <p className="min-w-0 truncate text-sm font-medium">{title}</p>
      <div className="flex shrink-0 items-center gap-1">
        {enabled && onConfigure && (
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={`配置${title}`}
            onPress={onConfigure}
          >
            <Settings2 className="size-4" />
          </Button>
        )}
        <Switch isSelected={enabled} onChange={onToggle} isDisabled={disabled} aria-label={title}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      </div>
    </Card>
  );
}

/** 文件有效期 + 格式限制 + 到期清理 */
export function UploadRulesSections({
  fileExpiry,
  fileFormat,
  onExpiryChange,
  onFormatChange,
}: {
  fileExpiry: FileExpiryConfig;
  fileFormat: FileFormatConfig;
  onExpiryChange: (v: FileExpiryConfig) => void;
  onFormatChange: (v: FileFormatConfig) => void;
}) {
  const expiryModal = useOverlayState();
  const formatModal = useOverlayState();

  return (
    <div className="flex flex-col gap-3">
      <RuleCard
        title="文件有效期"
        enabled={fileExpiry.enabled}
        onToggle={(v) => onExpiryChange({ ...fileExpiry, enabled: v })}
        onConfigure={() => expiryModal.open()}
      />
      <RuleCard
        title="上传格式限制"
        enabled={fileFormat.enabled}
        onToggle={(v) => onFormatChange({ ...fileFormat, enabled: v })}
        onConfigure={() => formatModal.open()}
      />
      <ExpiryCleanupCard />

      <ExpiryModal
        state={expiryModal}
        config={fileExpiry}
        onSave={(v) => onExpiryChange({ ...v, enabled: true })}
      />
      <FormatModal
        state={formatModal}
        config={fileFormat}
        onSave={(v) => onFormatChange({ ...v, enabled: true })}
      />
    </div>
  );
}

function ExpiryModal({
  state,
  config,
  onSave,
}: {
  state: ReturnType<typeof useOverlayState>;
  config: FileExpiryConfig;
  onSave: (v: FileExpiryConfig) => void;
}) {
  const [draft, setDraft] = useState(config);

  useEffect(() => {
    if (state.isOpen) {
      setDraft({
        ...config,
        options: config.options?.length ? config.options : ["1d", "7d", "30d", "forever"],
        defaultExpire: config.defaultExpire || config.options?.[0] || "forever",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  function submit() {
    if (draft.options.length === 0) {
      toast.warning("至少需要一个有效期选项");
      return;
    }
    const invalid = draft.options.find((o) => validExpireOption(o));
    if (invalid) {
      toast.warning(`有效期选项不合法：${invalid}`);
      return;
    }
    const defaultExpire = draft.options.includes(draft.defaultExpire) ? draft.defaultExpire : draft.options[0];
    onSave({ ...draft, defaultExpire, enabled: true });
    state.close();
  }

  return (
    <Modal state={state}>
      <Modal.Backdrop>
        <Modal.Container size="md">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>文件有效期</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <ChipListEditor
                values={draft.options}
                onChange={(options) => setDraft({ ...draft, options })}
                placeholder="如 12h、7d、30d 或 forever"
                max={20}
                validate={validExpireOption}
              />
              <Select
                aria-label="默认有效期"
                selectedKey={draft.defaultExpire}
                placeholder="选择默认有效期"
                onSelectionChange={(k) => k && setDraft({ ...draft, defaultExpire: String(k) })}
              >
                <Label>默认有效期</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {draft.options.map((o) => (
                      <ListBox.Item key={o} id={o}>
                        {formatExpireLabel(o)}
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <LabeledSwitch
                label="允许用户自定义"
                isSelected={draft.allowCustom}
                onChange={(v) => setDraft({ ...draft, allowCustom: v })}
              />
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => state.close()}>
                取消
              </Button>
              <Button variant="primary" onPress={submit}>
                完成
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function FormatModal({
  state,
  config,
  onSave,
}: {
  state: ReturnType<typeof useOverlayState>;
  config: FileFormatConfig;
  onSave: (v: FileFormatConfig) => void;
}) {
  const [draft, setDraft] = useState(config);

  useEffect(() => {
    if (state.isOpen) setDraft(config);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  function submit() {
    if (draft.mode === "whitelist" && draft.extensions.length === 0) {
      toast.warning("白名单模式下至少需要一个扩展名");
      return;
    }
    onSave({ ...draft, enabled: true });
    state.close();
  }

  return (
    <Modal state={state}>
      <Modal.Backdrop>
        <Modal.Container size="md">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>上传格式限制</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <Select
                aria-label="限制模式"
                selectedKey={draft.mode}
                placeholder="选择限制模式"
                onSelectionChange={(k) => k && setDraft({ ...draft, mode: k as FileFormatConfig["mode"] })}
              >
                <Label>限制模式</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="whitelist">白名单</ListBox.Item>
                    <ListBox.Item id="blacklist">黑名单</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
              <div>
                <p className="mb-2 text-sm font-medium">
                  {draft.mode === "whitelist" ? "允许的扩展名" : "禁止的扩展名"}
                </p>
                <ChipListEditor
                  values={draft.extensions}
                  onChange={(extensions) => setDraft({ ...draft, extensions })}
                  placeholder="输入扩展名后回车，如 png"
                  quickAdd={EXT_PRESETS}
                  addLabel="添加"
                />
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => state.close()}>
                取消
              </Button>
              <Button variant="primary" onPress={submit}>
                完成
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function ExpiryCleanupCard() {
  const [pending, setPending] = useState<number | null>(null);
  const [cleaning, setCleaning] = useState(false);

  useEffect(() => {
    void api
      .expiryStatus()
      .then((r) => setPending(r.pending ?? 0))
      .catch(() => setPending(null));
  }, []);

  async function cleanup() {
    setCleaning(true);
    try {
      const r = await api.runExpiryCleanup();
      if (r.cleanup) {
        toast.success(`清理完成：删除 ${r.cleanup.deleted} 个，失败 ${r.cleanup.failed} 个`);
      } else {
        toast.success("清理完成");
      }
      const s = await api.expiryStatus();
      setPending(s.pending ?? 0);
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "清理失败");
    } finally {
      setCleaning(false);
    }
  }

  return (
    <Card className="flex-row items-center justify-between gap-4 px-4 py-3">
      <p className="min-w-0 truncate text-sm font-medium">到期清理</p>
      <Button
        size="sm"
        variant="secondary"
        isPending={cleaning}
        isDisabled={pending === 0}
        onPress={() => void cleanup()}
      >
        <Eraser className="size-4" />
        立即清理
      </Button>
    </Card>
  );
}