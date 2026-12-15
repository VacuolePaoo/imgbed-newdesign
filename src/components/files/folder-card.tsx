"use client";

import { Button, Dropdown, toast } from "@heroui/react";
import { Copy, Folder, MoreHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface Props {
  name: string;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onChanged: () => void;
  urlPrefix?: string;
}

/** 文件夹卡片：进入 + 复制全部链接 / 删除（递归） */
export function FolderCard({ name, selected, onToggle, onOpen, onChanged, urlPrefix }: Props) {
  const label = name.split("/").filter(Boolean).pop() || name;
  const [confirming, setConfirming] = useState(false);

  async function copyLinks() {
    try {
      const res = await api.list({ dir: name, recursive: true, count: -1 });
      const files = res.files || [];
      if (!files.length) {
        toast.warning("该文件夹为空");
        return;
      }
      const base = urlPrefix || `${location.origin}/file/`;
      const text = files.map((f) => `${base}${f.name}`).join("\n");
      await navigator.clipboard.writeText(text);
      toast.success(`已复制 ${files.length} 个文件链接`);
    } catch {
      toast.danger("复制文件夹链接失败");
    }
  }

  async function remove() {
    setConfirming(false);
    try {
      await api.deleteOne(name, true);
      toast.success("文件夹已删除");
      onChanged();
    } catch {
      toast.danger("删除文件夹失败");
    }
  }

  return (
    <div
      className={`group flex flex-col items-center justify-center gap-2 rounded-xl border bg-surface p-4 transition-colors ${
        selected ? "border-accent" : "border-border hover:border-border-secondary"
      }`}
    >
      <button type="button" onClick={onOpen} className="flex flex-col items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface" aria-label={`打开文件夹 ${label}`}>
        <Folder className="size-10 text-accent" />
        <span className="w-full max-w-full truncate text-center text-sm font-medium" title={label}>
          {label}
        </span>
      </button>
      <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <Button isIconOnly size="sm" variant="ghost" aria-label="复制文件夹链接" onPress={() => void copyLinks()}>
          <Copy className="size-3.5" />
        </Button>
        <Dropdown>
          <Button isIconOnly size="sm" variant="ghost" aria-label="更多操作">
            <MoreHorizontal className="size-3.5" />
          </Button>
          <Dropdown.Popover placement="bottom end">
            <Dropdown.Menu
              onAction={(k) => {
                if (k === "delete") setConfirming(true);
              }}
            >
              <Dropdown.Item id="delete" textValue="删除文件夹" variant="danger">
                <Trash2 className="size-3.5" />
                删除文件夹
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </div>

      <ConfirmDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={`删除文件夹 ${label}？`}
        description="文件夹内的所有文件都会被递归删除，链接立即失效，操作不可撤销。"
        confirmLabel="删除文件夹"
        onConfirm={() => void remove()}
      />
    </div>
  );
}
