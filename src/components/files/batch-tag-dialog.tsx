"use client";

import { Button, Chip, Input, Label, ListBox, Modal, Select, TextField, toast } from "@heroui/react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { overlayBridge } from "@/lib/overlay";

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  ids: string[];
  onDone: () => void;
}

const ACTIONS = [
  { id: "add", label: "添加标签" },
  { id: "remove", label: "移除标签" },
  { id: "set", label: "覆盖为新标签" },
] as const;

/** 批量标签：对选中文件添加 / 移除 / 覆盖标签 */
export function BatchTagDialog({ isOpen, onOpenChange, ids, onDone }: Props) {
  const [action, setAction] = useState<"add" | "remove" | "set">("add");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setInput("");
    setAction("add");
    void api
      .tags()
      .then((r) => {
        const list = Array.isArray(r) ? r : r.tags || [];
        setSuggestions(list.slice(0, 30).map((t) => t.name));
      })
      .catch(() => setSuggestions([]));
  }, [isOpen]);

  const tags = input
    .split(/[,，\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  async function submit() {
    if (!ids.length || !tags.length) return;
    setBusy(true);
    try {
      await api.batchTags(ids, tags, action);
      toast.success(`已${ACTIONS.find((a) => a.id === action)?.label}：${tags.join("、")}`);
      onDone();
      onOpenChange(false);
    } catch {
      toast.danger("批量更新标签失败");
    } finally {
      setBusy(false);
    }
  }

  const overlay = overlayBridge(isOpen, onOpenChange);
  if (!overlay.mounted) return null;

  return (
    <Modal.Backdrop {...overlay.props}>
      <Modal.Container size="sm">
        <Modal.Dialog>
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>批量标签（{ids.length} 个文件）</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <Select aria-label="操作方式" selectedKey={action} onSelectionChange={(k) => k && setAction(String(k) as typeof action)}>
              <Label>操作方式</Label>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {ACTIONS.map((a) => (
                    <ListBox.Item key={a.id} id={a.id}>
                      {a.label}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <TextField value={input} onChange={setInput}>
              <Label>标签（逗号或空格分隔）</Label>
              <Input placeholder="如 风景, 海报" />
            </TextField>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <Chip key={t} size="sm" variant="soft" color="accent">
                    {t}
                  </Chip>
                ))}
              </div>
            )}
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <span className="text-xs text-muted">已有标签：</span>
                {suggestions.slice(0, 12).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="rounded-full border border-border px-2 py-0.5 text-xs text-muted hover:text-foreground"
                    onClick={() => setInput((v) => (v ? `${v}, ${t}` : t))}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button slot="close" variant="tertiary">
              取消
            </Button>
            <Button variant="primary" isPending={busy} isDisabled={!tags.length} onPress={() => void submit()}>
              应用
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}