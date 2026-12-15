"use client";

import { Button, Chip, Dropdown, Tooltip } from "@heroui/react";
import { Ban, Download, FolderInput, Link2, ShieldCheck, Sparkles, Tag, Trash2 } from "lucide-react";
import type { Selection } from "@heroui/react";

interface Props {
  selected: Selection;
  onClear: () => void;
  onDelete: () => void;
  onMove: React.ReactNode;
  onCopyLinks: () => void;
  onSetListType: (type: "block" | "white") => void;
  onTag?: () => void;
  onAI?: () => void;
  onZip?: () => void;
  zipping?: boolean;
}

/** 批量操作栏：有选中项时悬浮显示 */
export function BatchBar({ selected, onClear, onDelete, onMove, onCopyLinks, onSetListType, onTag, onAI, onZip, zipping }: Props) {
  const count = selected === "all" ? -1 : selected.size;
  if (count === 0) return null;

  return (
    <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-full border border-border bg-overlay px-3 py-2 shadow-overlay">
      <Chip size="sm" variant="soft" color="accent">
        {count === -1 ? "已全选" : `已选 ${count} 项`}
      </Chip>
      <Button size="sm" variant="ghost" onPress={onCopyLinks}>
        <Link2 className="size-4" /> 复制链接
      </Button>
      {onZip && (
        <Button size="sm" variant="ghost" isPending={zipping} onPress={onZip}>
          <Download className="size-4" /> 打包下载
        </Button>
      )}
      {onTag && (
        <Button size="sm" variant="ghost" onPress={onTag}>
          <Tag className="size-4" /> 标签
        </Button>
      )}
      {onAI && (
        <Button size="sm" variant="ghost" onPress={onAI}>
          <Sparkles className="size-4" /> AI 打标
        </Button>
      )}
      {onMove}
      <Button size="sm" variant="ghost" onPress={() => onSetListType("block")}>
        <Ban className="size-4" /> 屏蔽
      </Button>
      <Button size="sm" variant="ghost" onPress={() => onSetListType("white")}>
        <ShieldCheck className="size-4" /> 白名单
      </Button>
      <Button size="sm" variant="ghost" className="text-danger" onPress={onDelete}>
        <Trash2 className="size-4" /> 删除
      </Button>
      <Tooltip>
        <Tooltip.Trigger>
          <Button isIconOnly size="sm" variant="ghost" aria-label="取消选择" onPress={onClear}>
            ×
          </Button>
        </Tooltip.Trigger>
        <Tooltip.Content>取消选择</Tooltip.Content>
      </Tooltip>
    </div>
  );
}

/** 行内更多操作菜单 */
export function RowMenu({
  onRename,
  onMove,
  onBlock,
  onDelete,
}: {
  onRename: () => void;
  onMove: () => void;
  onBlock: () => void;
  onDelete: () => void;
}) {
  return (
    <Dropdown>
      <Button isIconOnly size="sm" variant="ghost" aria-label="更多操作">
        ⋯
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          onAction={(k) => {
            if (k === "rename") onRename();
            else if (k === "move") onMove();
            else if (k === "block") onBlock();
            else if (k === "delete") onDelete();
          }}
        >
          <Dropdown.Item id="rename" textValue="重命名">重命名</Dropdown.Item>
          <Dropdown.Item id="move" textValue="移动">移动</Dropdown.Item>
          <Dropdown.Item id="block" textValue="屏蔽">屏蔽</Dropdown.Item>
          <Dropdown.Item id="delete" textValue="删除" variant="danger">删除</Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
