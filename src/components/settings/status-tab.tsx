"use client";

import { Button, Chip, Spinner, toast } from "@heroui/react";
import { Activity, RefreshCw, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SystemInfo } from "@/types/api";
import { MaintenancePanel } from "./maintenance-panel";
import { SettingsSection } from "./shared";
import { ChannelStats, FileEdgeCards, StatusOverview, TrendChart } from "./status-overview";

function greeting(hour: number): string {
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  if (hour < 23) return "晚上好";
  return "夜深了";
}

/** 系统状态：概览、趋势、分布与维护工具 */
export function StatusSettingsTab() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.systemInfo();
      setInfo(data);
      setError(data?.success === false ? "索引暂不可用，可尝试重建索引" : null);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "加载系统状态失败";
      setError(msg);
      toast.danger(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !info) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!info) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border py-16 text-center">
        <p className="text-sm text-muted">{error || "暂无系统状态数据"}</p>
        <Button variant="secondary" size="sm" onPress={() => void load()}>
          <RefreshCw className="size-4" />
          重试
        </Button>
      </div>
    );
  }

  const channelCount = Object.keys(info.channelStats || {}).length;
  const healthy = !error && info.success;
  const summary = error
    ? "索引状态异常，请尝试重建索引"
    : `已索引 ${Number(info.totalFiles || 0).toLocaleString()} 个文件，分布在 ${channelCount} 个渠道`;

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 size-56 rounded-full bg-accent-soft opacity-60 blur-2xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Chip size="sm" variant="soft" color={healthy ? "success" : "danger"}>
                <Activity className="size-3" />
                {healthy ? "运行正常" : "需要注意"}
              </Chip>
              <span className="text-xs text-muted">
                {now
                  ? now.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" })
                  : "\u00a0"}
              </span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight">
              {greeting(now?.getHours() ?? 9)}，欢迎回来
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">{summary}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
              {now ? now.toLocaleTimeString("zh-CN", { hour12: false }) : "--:--:--"}
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="mt-1 text-muted"
              isPending={loading}
              onPress={() => void load()}
            >
              <RefreshCw className="size-3.5" />
              刷新数据
            </Button>
          </div>
        </div>
      </section>

      <StatusOverview info={info} onRefresh={() => void load()} />

      <SettingsSection
        title="上传趋势"
        description={info.uploadTrend?.range ? `${info.uploadTrend.range.startDate} 至 ${info.uploadTrend.range.endDate}` : "近期上传量"}
      >
        {info.uploadTrend?.labels?.length ? (
          <TrendChart info={info} />
        ) : (
          <p className="text-sm text-muted">暂无上传记录</p>
        )}
        <div className="flex items-center gap-2 text-xs text-muted">
          <TrendingUp className="size-3.5" />
          合计 {info.uploadTrend?.total?.reduce((a, b) => a + b, 0) ?? 0} 次上传
        </div>
      </SettingsSection>

      <ChannelStats info={info} />
      <FileEdgeCards info={info} />
      <MaintenancePanel onRefresh={() => void load()} />
    </div>
  );
}