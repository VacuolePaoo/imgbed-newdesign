"use client";

import { Button, Card, Chip, Spinner, toast } from "@heroui/react";
import { Activity, RefreshCw, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SystemInfo } from "@/types/api";
import { MaintenancePanel } from "./maintenance-panel";
import { SettingsSection, timeAgo } from "./shared";
import { ChannelStats, FileEdgeCards, StatusOverview, TrendChart } from "./status-overview";

/** 系统状态：概览、趋势、分布与维护工具 */
export function StatusSettingsTab() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      <Card className="flex-row flex-wrap items-center justify-between gap-4 p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Chip size="sm" variant="soft" color={healthy ? "success" : "danger"}>
              <Activity className="size-3" />
              {healthy ? "运行正常" : "需要注意"}
            </Chip>
            <span className="text-xs text-muted">状态更新于 {timeAgo(info.lastUpdated)}</span>
          </div>
          <p className="mt-2 text-sm text-muted">{summary}</p>
        </div>
        <Button size="sm" variant="secondary" isPending={loading} onPress={() => void load()}>
          <RefreshCw className="size-3.5" />
          刷新数据
        </Button>
      </Card>

      <StatusOverview info={info} />

      <SettingsSection
        title="上传趋势"
        description={info.uploadTrend?.range ? `${info.uploadTrend.range.startDate} 至 ${info.uploadTrend.range.endDate}` : "近期上传量"}
        actions={
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <TrendingUp className="size-3.5" />
            合计 {info.uploadTrend?.total?.reduce((a, b) => a + b, 0) ?? 0} 次
          </span>
        }
      >
        {info.uploadTrend?.labels?.length ? (
          <TrendChart info={info} />
        ) : (
          <p className="text-sm text-muted lg:col-span-2">暂无上传记录</p>
        )}
      </SettingsSection>

      <ChannelStats info={info} />
      <FileEdgeCards info={info} />
      <MaintenancePanel onRefresh={() => void load()} />
    </div>
  );
}