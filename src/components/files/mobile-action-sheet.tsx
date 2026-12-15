"use client";

import { Modal } from "@heroui/react";
import { Ban, Download, Eye, Link2, Tag, Trash2 } from "lucide-react";
import { overlayBridge } from "@/lib/overlay";

export interface SheetAction {
  id: string;
  label: string;
  icon: "preview" | "copy" | "tag" | "block" | "download" | "delete";
  danger?: boolean;
}

const ICONS = {
  preview: Eye,
  copy: Link2,
  tag: Tag,
  block: Ban,
  download: Download,
  delete: Trash2,
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  actions: SheetAction[];
  onAction: (id: string) => void;
}

/** 移动端底部操作表：长按卡片后弹出 */
export function MobileActionSheet({ isOpen, onOpenChange, title, actions, onAction }: Props) {
  const overlay = overlayBridge(isOpen, onOpenChange);
  if (!overlay.mounted) return null;
  return (
    <Modal.Backdrop {...overlay.props}>
      <Modal.Container size="xs" placement="bottom">
        <Modal.Dialog>
          <Modal.CloseTrigger onPress={() => onOpenChange(false)} />
          <Modal.Header>
            <Modal.Heading className="truncate text-sm">{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col p-0">
            {actions.map((a) => {
              const Icon = ICONS[a.icon];
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onAction(a.id);
                    onOpenChange(false);
                  }}
                  className={`flex items-center gap-3 border-b border-border px-4 py-3 text-left text-sm last:border-0 hover:bg-surface ${
                    a.danger ? "text-danger" : ""
                  }`}
                >
                  <Icon className="size-4" />
                  {a.label}
                </button>
              );
            })}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}