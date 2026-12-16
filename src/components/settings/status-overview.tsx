"use client";

import { Button, Card, ProgressBar } from "@heroui/react";
import { Files, Layers, RefreshCw } from "lucide-react";
import type { SystemInfo } from "@/types/api";
import { ChannelIcon, channelDisplayName } from "./channel-icon";
import { SettingsSection, timeAgo } from "./shared";

/** 上传趋势：纯 CSS 柱状图（零值不渲染柱子，时间轴按容器宽度自适应） */
export function TrendChart({ info }: { info: SystemInfo }) {
  const trend = info.uploadTrend;
  const labels = trend?.labels || [];
  const total = trend?.total || [];
  const max = Math.max(0, ...total);
  const scaleMax = max > 0 ? max : 1;
  const ticks = buildTickIndices(labels.length, 5);

  if (!labels.length) {
    return <p className="text-sm text-muted">暂无上传记录</p>;
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex min-w-0 gap-2 pt-5">
        <div className="flex h-36 w-7 shrink-0 flex-col justify-between text-right font-mono text-[10px] tabular-nums text-muted">
          <span>{max}</span>
          <span>{max > 0 ? Math.round(max / 2) : 0}</span>
          <span>0</span>
        </div>
        <div className="flex h-36 min-w-0 flex-1 items-end gap-px border-b border-l border-border pl-1">
          {total.map((n, i) => (
            <div
              key={i}
              className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
              title={`${labels[i]}：${n} 次上传`}
            >
              {n > 0 && (
                <>
                  <div
                    className="w-full max-w-8 rounded-t-sm bg-accent transition-opacity group-hover:opacity-70"
                    style={{ height: `${(n / scaleMax) * 100}%` }}
                  />
                  <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 rounded bg-surface-secondary px-1 font-mono text-[10px] tabular-nums opacity-0 shadow-surface transition-opacity group-hover:opacity-100">
                    {n}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="relative ml-9 h-4 text-[10px] text-muted">
        {ticks.map((idx, order) => {
          const isFirst = order === 0;
          const isLast = order === ticks.length - 1;
          return (
            <span
              key={`${idx}-${order}`}
              className={`absolute top-0 max-w-[30%] truncate font-mono tabular-nums ${
                isFirst && isLast
                  ? "left-0"
                  : isFirst
                    ? "left-0"
                    : isLast
                      ? "right-0 text-right"
                      : "hidden -translate-x-1/2 sm:block"
              }`}
              style={!isFirst && !isLast ? { left: `${(idx / Math.max(1, labels.length - 1)) * 100}%` } : undefined}
            >
              {labels[idx]}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** 生成用于时间轴的刻度索引：首尾必选，中间等距抽样 */
function buildTickIndices(length: number, maxTicks: number): number[] {
  if (length <= 0) return [];
  if (length <= maxTicks) return Array.from({ length }, (_, i) => i);
  const indices = new Set<number>([0, length - 1]);
  const inner = maxTicks - 2;
  for (let i = 1; i <= inner; i++) {
    indices.add(Math.round((i * (length - 1)) / (inner + 1)));
  }
  return [...indices].sort((a, b) => a - b);
}

/** 系统状态概览：文件数、渠道数、索引更新（数字使用等宽字体强调） */
export function StatusOverview({
  info,
  loading,
  healthy,
  onRefresh,
}: {
  info: SystemInfo;
  loading?: boolean;
  healthy: boolean;
  onRefresh: () => void;
}) {
  const channelCount = Object.keys(info.channelStats || {}).length;
  const stats = [
    { label: "文件总数", value: (info.totalFiles ?? 0).toLocaleString(), icon: Files },
    { label: "上传渠道", value: String(channelCount), icon: Layers },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stats.map((s) => (
        <Card key={s.label} className="flex flex-col gap-3 p-4">
          <div className="flex h-7 items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <s.icon className="size-3.5" />
              {s.label}
            </span>
          </div>
          <p className="font-mono text-3xl font-semibold leading-none tracking-tight tabular-nums">{s.value}</p>
        </Card>
      ))}
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex h-7 items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <RefreshCw className="size-3.5" />
            <span
              className={`size-1.5 rounded-full ${healthy ? "bg-success" : "bg-danger"}`}
              aria-hidden="true"
            />
            索引更新
          </span>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="刷新数据"
            isPending={loading}
            onPress={onRefresh}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
        <p className="truncate font-mono text-3xl font-semibold leading-none tracking-tight tabular-nums">
          {timeAgo(info.lastUpdated)}
        </p>
      </Card>
    </div>
  );
}

const ACCESS_STYLE: Record<string, { label: string; bar: string; dot: string }> = {
  None: { label: "正常", bar: "bg-success", dot: "bg-success" },
  White: { label: "白名单", bar: "bg-accent", dot: "bg-accent" },
  Block: { label: "已屏蔽", bar: "bg-danger", dot: "bg-danger" },
};
const ACCESS_ORDER = ["None", "White", "Block"];

/** 渠道分布与访问状态 */
export function ChannelStats({ info }: { info: SystemInfo }) {
  const entries = Object.entries(info.channelStats || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));

  const rawTypes = info.typeStats || {};
  const typeEntries = Object.entries(rawTypes)
    .filter(([, count]) => count > 0)
    .sort((a, b) => {
      const ia = ACCESS_ORDER.indexOf(a[0]);
      const ib = ACCESS_ORDER.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const totalTyped = typeEntries.reduce((sum, [, n]) => sum + n, 0);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <SettingsSection stacked title="渠道分布">
        {entries.length === 0 && <p className="text-sm text-muted">暂无数据</p>}
        {entries.length > 0 && (
          <div className="flex flex-col gap-3">
            {entries.map(([name, count]) => (
              <div key={name} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <ChannelIcon channel={name} className="size-4" />
                    <span className="truncate">{channelDisplayName(name)}</span>
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-muted">{count}</span>
                </div>
                <ProgressBar aria-label={`${name} 占比`} value={(count / max) * 100} size="sm">
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
              </div>
            ))}
          </div>
        )}
      </SettingsSection>

      <SettingsSection stacked title="文件访问状态">
        {typeEntries.length === 0 ? (
          <p className="text-sm text-muted">暂无数据</p>
        ) : (
          <div className="flex flex-col gap-4">
            <div
              className="flex h-2 w-full overflow-hidden rounded-full bg-default/25"
              role="img"
              aria-label="文件访问状态占比"
            >
              {typeEntries.map(([type, count]) => {
                const style = ACCESS_STYLE[type] || { label: type, bar: "bg-muted", dot: "bg-muted" };
                return (
                  <div
                    key={type}
                    className={style.bar}
                    style={{ width: `${(count / Math.max(1, totalTyped)) * 100}%` }}
                    title={`${style.label} ${count}`}
                  />
                );
              })}
            </div>
            <div className="flex flex-col gap-2.5">
              {typeEntries.map(([type, count]) => {
                const style = ACCESS_STYLE[type] || { label: type, bar: "bg-muted", dot: "bg-muted" };
                return (
                  <div key={type} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`size-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
                      <span className="truncate">{style.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="font-mono tabular-nums">{count}</span>
                      <span className="w-10 text-right font-mono text-xs tabular-nums text-muted">
                        {Math.round((count / Math.max(1, totalTyped)) * 100)}%
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </SettingsSection>
    </div>
  );
}