"use client";

import { Button, Card, Switch } from "@heroui/react";

/** 设置分区卡片：标题 + 描述 + 内容 */
export function SettingsSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-xl">
      <Card.Header className="flex-row flex-wrap items-start justify-between gap-2 text-left">
        <div className="min-w-0">
          <Card.Title className="text-base">{title}</Card.Title>
          {description && <Card.Description>{description}</Card.Description>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </Card.Header>
      <Card.Content className="flex flex-col gap-4">{children}</Card.Content>
    </Card>
  );
}

/** 带标签的开关行 */
export function LabeledSwitch({
  label,
  description,
  isSelected,
  onChange,
  isDisabled,
}: {
  label: string;
  description?: string;
  isSelected: boolean;
  onChange: (v: boolean) => void;
  isDisabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      <Switch isSelected={isSelected} onChange={onChange} isDisabled={isDisabled}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}

/** 底部粘性保存栏 */
export function SaveBar({
  onSave,
  saving,
  label = "保存设置",
}: {
  onSave: () => void;
  saving: boolean;
  label?: string;
}) {
  return (
    <div className="sticky bottom-4 z-10 mt-6 flex justify-end">
      <div className="rounded-xl border border-border bg-surface px-4 py-3 shadow-surface">
        <Button variant="primary" isPending={saving} onPress={onSave}>
          {label}
        </Button>
      </div>
    </div>
  );
}

/** 相对时间：x天前 / x小时前 / x分钟前 / 刚刚 */
export function timeAgo(ts?: number): string {
  if (!ts) return "-";
  const diff = Date.now() - ts;
  if (diff < 60_000) return "刚刚";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  return `${Math.floor(diff / 86_400_000)} 天前`;
}
