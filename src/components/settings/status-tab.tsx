"use client";

import { Button, ListBox, Select, Spinner, toast } from "@heroui/react";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SystemInfo } from "@/types/api";
import { MaintenancePanel } from "./maintenance-panel";
import { SettingsSection } from "./shared";
import { ChannelStats, StatusOverview, TrendChart } from "./status-overview";

type RangeKey = "30d" | "180d" | "all";

const RANGES: { id: RangeKey; label: string }[] = [
  { id: "30d", label: "近一个月" },
  { id: "180d", label: "近半年" },
  { id: "all", label: "全部时间" },
];

function localDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function trendQuery(range: RangeKey): Record<string, string | number> {
  // 后端 getLocalDayNumber 使用 timestamp - timezoneOffset*60000，与 JS getTimezoneOffset() 符号一致
  const timezoneOffset = new Date().getTimezoneOffset();
  if (range === "all") {
    return { timezoneOffset, trendMaxPoints: 90 };
  }
  const days = range === "30d" ? 30 : 180;
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1));
  return {
    timezoneOffset,
    trendMaxPoints: range === "30d" ? 30 : 60,
    trendStartDate: localDateString(start),
    trendEndDate: localDateString(end),
  };
}

/** 系统状态：统计、趋势、分布与维护工具 */
export function StatusSettingsTab() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("30d");
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqRef.current;
    setLoading(true);
    try {
      const data = await api.systemInfo(trendQuery(range));
      if (id !== reqRef.current) return;
      setInfo(data);
      setError(data?.success === false ? "索引暂不可用，可尝试重建索引" : null);
    } catch (e) {
      if (id !== reqRef.current) return;
      const msg = e instanceof ApiError ? e.message : "加载系统状态失败";
      setError(msg);
      toast.danger(msg);
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, [range]);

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

  const healthy = !error && info.success;

  return (
    <div className="flex flex-col gap-6">
      <StatusOverview info={info} loading={loading} healthy={healthy} onRefresh={() => void load()} />

      <SettingsSection
        stacked
        title="上传趋势"
        actions={
          <Select
            aria-label="统计范围"
            selectedKey={range}
            onSelectionChange={(k) => k && setRange(String(k) as RangeKey)}
            className="w-32"
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {RANGES.map((r) => (
                  <ListBox.Item key={r.id} id={r.id}>
                    {r.label}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        }
      >
        {info.uploadTrend?.labels?.length ? (
          <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <TrendChart info={info} />
          </div>
        ) : (
          <p className="text-sm text-muted">暂无上传记录</p>
        )}
      </SettingsSection>

      <ChannelStats info={info} />
      <MaintenancePanel onRefresh={() => void load()} />
    </div>
  );
}