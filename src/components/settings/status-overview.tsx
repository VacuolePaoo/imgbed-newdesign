"use client";

import { Chip, ProgressBar } from "@heroui/react";
import { Files, HardDrive, Layers, RefreshCw } from "lucide-react";
import type { SystemInfo } from "@/types/api";
import { formatDate } from "@/lib/api";
import { SettingsSection, timeAgo } from "./shared";

/** 上传趋势：纯 CSS 柱状图（不引入图表库，保持静态导出轻量） */
export function TrendChart({ info }: { info: SystemInfo }) {
  const trend = info.uploadTrend;
  const labels = trend?.labels || [];
  const total = trend?.total || [];
  const max = Math.max(1, ...total);
  const withYear = (l: string, i: number) => (i === 0 || i === labels.length - 1 ? l : "");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-32 items-stretch gap-[2px] border-b border-border pb-0.5">
        {total.map((n, i) => (
          <div key={i} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${labels[i]}: ${n} 次`}>
            <div
              className="mx-auto w-full max-w-10 rounded-t-sm bg-accent transition-opacity group-hover:opacity-70"
              style={{ height: `${Math.max(2, (n / max) * 100)}%`, minHeight: 2 }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted">
        {labels.map((l, i) => (
          <span key={i}>{withYear(l, i)}</span>
        ))}
      </div>
    </div>
  );
}

/** 系统状态概览：文件数、索引时间、渠道数 */
export function StatusOverview({ info, onRefresh }: { info: SystemInfo; onRefresh: () => void }) {
  const channelCount = Object.keys(info.channelStats || {}).length;
  const stats = [
    { label: "文件总数", value: String(info.totalFiles ?? 0), icon: Files, hint: "点击刷新", onClick: onRefresh },
    { label: "索引更新", value: timeAgo(info.lastUpdated), icon: RefreshCw, hint: formatDate(info.lastUpdated) },
    { label: "上传渠道", value: String(channelCount), icon: Layers, hint: "已启用的存储渠道" },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stats.map((s) => (
        <button
          key={s.label}
          type="button"
          onClick={s.onClick}
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-secondary disabled:cursor-default"
          disabled={!s.onClick}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
            <s.icon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="truncate text-lg font-semibold tabular-nums">{s.value}</p>
            {s.hint && <p className="truncate text-[11px] text-muted">{s.hint}</p>}
          </div>
        </button>
      ))}
    </div>
  );
}

/** 渠道分布：每个渠道一条进度条 */
export function ChannelStats({ info }: { info: SystemInfo }) {
  const entries = Object.entries(info.channelStats || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));
  const typeEntries = Object.entries(info.typeStats || {});

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <SettingsSection title="渠道分布" description={`${entries.length} 个渠道`}>
        {entries.length === 0 && <p className="text-sm text-muted">暂无数据</p>}
        {entries.map(([name, count]) => (
          <div key={name} className="flex flex-col gap-1">
            <div className="flex justify-between text-sm">
              <span className="truncate">{name}</span>
              <span className="tabular-nums text-muted">{count}</span>
            </div>
            <ProgressBar aria-label={`${name} 占比`} value={(count / max) * 100} size="sm">
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
        ))}
      </SettingsSection>

      <SettingsSection title="访问状态" description="文件的黑白名单状态">
        <div className="flex flex-wrap gap-2">
          {typeEntries.length === 0 && <p className="text-sm text-muted">暂无数据</p>}
          {typeEntries.map(([type, count]) => (
            <Chip
              key={type}
              variant="soft"
              color={type === "Block" ? "danger" : type === "White" ? "success" : "default"}
            >
              {type === "None" || !type ? "正常" : type === "Block" ? "已屏蔽" : type === "White" ? "白名单" : type} · {count}
            </Chip>
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}

/** 最新 / 最旧文件 */
export function FileEdgeCards({ info }: { info: SystemInfo }) {
  const items = [
    { label: "最新上传", file: info.newestFile },
    { label: "最早上传", file: info.oldestFile },
  ].filter((i) => i.file);
  if (!items.length) return null;
  return (
    <SettingsSection title="文件时间线" description="最新与最早的文件">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((it) => {
          // 索引返回 { id, metadata }，列表接口返回 { name, metadata }
          const fileId = it.file!.name || (it.file as unknown as { id?: string }).id || "";
          return (
            <a
              key={it.label}
              href={`/file/${fileId.split("/").map(encodeURIComponent).join("/")}?from=admin`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-surface-secondary"
            >
              <HardDrive className="size-5 shrink-0 text-muted" />
              <div className="min-w-0">
                <p className="text-xs text-muted">{it.label}</p>
                <p className="truncate text-sm font-medium">{it.file!.metadata?.FileName || fileId}</p>
                <p className="text-xs text-muted">{formatDate(it.file!.metadata?.TimeStamp)}</p>
              </div>
            </a>
          );
        })}
      </div>
    </SettingsSection>
  );
}
