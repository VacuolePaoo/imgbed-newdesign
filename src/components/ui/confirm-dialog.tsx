"use client";

import { AlertDialog, Button } from "@heroui/react";

interface ConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "accent" | "warning" | "success";
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * 受控确认弹窗，替代 window.confirm
 * 与 HeroUI v3 AlertDialog 保持一致的结构（Backdrop / Container / Dialog）
 */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  tone = "danger",
  isPending,
  onConfirm,
}: ConfirmDialogProps) {
  // 关闭时直接卸载，避免 HeroUI 受控退出动画在部分环境下停留在 data-exiting 状态导致遮罩无法移除
  if (!isOpen) return null;
  return (
    <AlertDialog.Backdrop
      defaultOpen
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <AlertDialog.Container>
        <AlertDialog.Dialog className="sm:max-w-[420px]">
          <AlertDialog.CloseTrigger onPress={() => onOpenChange(false)} />
          <AlertDialog.Header>
            <AlertDialog.Icon status={tone} />
            <AlertDialog.Heading>{title}</AlertDialog.Heading>
          </AlertDialog.Header>
          {description && (
            <AlertDialog.Body>
              <div className="text-sm text-muted">{description}</div>
            </AlertDialog.Body>
          )}
          <AlertDialog.Footer>
            <Button variant="tertiary" isDisabled={isPending} onPress={() => onOpenChange(false)}>
              {cancelLabel}
            </Button>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              isPending={isPending}
              onPress={() => {
                void onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}