"use client";

import { Button, Card, Switch } from "@heroui/react";
import { Settings2 } from "lucide-react";

/** 设置分区：HeroUI Card 承载，宽屏下两列排布避免长表单把每行拉满 */
export function SettingsSection({
  title,
  description,
  actions,
  children,
  stacked = false,
}: {
  title: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** 单列布局：适合列表、卡片网格、长文本等复杂内容 */
  stacked?: boolean;
}) {
  return (
    <Card>
      <Card.Header className="flex-row flex-wrap items-start justify-between gap-2 text-left">
        <div className="min-w-0">
          <Card.Title className="text-base">{title}</Card.Title>
          {description && <Card.Description>{description}</Card.Description>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </Card.Header>
      <Card.Content className={stacked ? "flex flex-col gap-4" : "grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-2"}>{children}</Card.Content>
    </Card>
  );
}

/** 单行开关卡片：左侧标题，右侧设置按钮（启用时显示）+ 开关 */
export function SettingSwitchCard({
  title,
  isSelected,
  onToggle,
  onConfigure,
  isDisabled,
}: {
  title: string;
  isSelected: boolean;
  onToggle: (v: boolean) => void;
  onConfigure?: () => void;
  isDisabled?: boolean;
}) {
  return (
    <Card className="flex-row items-center justify-between gap-4 px-4 py-3">
      <p className="min-w-0 truncate text-sm font-medium">{title}</p>
      <div className="flex shrink-0 items-center gap-1">
        {isSelected && onConfigure && (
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
        <Switch isSelected={isSelected} onChange={onToggle} isDisabled={isDisabled} aria-label={title}>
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
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      <Switch isSelected={isSelected} onChange={onChange} isDisabled={isDisabled} aria-label={label}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}

/** 底部粘性保存栏：明确显示是否有未保存修改 */
export function SaveBar({
  onSave,
  saving,
  label = "保存设置",
  dirty,
}: {
  onSave: () => void;
  saving: boolean;
  label?: string;
  dirty?: boolean;
}) {
  const clean = dirty === false;
  return (
    <div className="sticky bottom-4 z-10 mt-6 flex justify-end">
      <Card className="flex-row items-center gap-3 px-3 py-2 shadow-overlay">
        {dirty === true && <span className="text-xs text-warning">有未保存的修改</span>}
        {clean && <span className="text-xs text-muted">已是最新</span>}
        <Button variant="primary" size="sm" isPending={saving} isDisabled={clean} onPress={onSave}>
          {label}
        </Button>
      </Card>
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