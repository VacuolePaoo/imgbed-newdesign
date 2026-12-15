"use client";

import { AlertDialog, Button, Chip, ProgressBar, toast } from "@heroui/react";
import { Clock, Copy, Download, RefreshCw, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { downloadBackup, restoreBackup } from "@/lib/backup";
import { SettingsSection } from "./shared";
import { DedupReport, type DedupResult } from "./dedup-report";

type ActionKey = "rebuild" | "backup" | "restore" | "dedup" | "expiry";

interface RunState {
  key: ActionKey;
  label: string;
  done: number;
  total: number;
}

const CARDS: { key: ActionKey; title: string; desc: string; icon: typeof RefreshCw }[] = [
  { key: "rebuild", title: "重建索引", desc: "按最新记录重新生成文件索引，修复搜索与统计异常", icon: RefreshCw },
  { key: "backup", title: "备份数据", desc: "导出全部文件记录与系统设置为 JSON 文件", icon: Download },
  { key: "restore", title: "恢复数据", desc: "从备份 JSON 分批写回，恢复前请先备份当前数据", icon: Upload },
  { key: "dedup", title: "重复文件扫描", desc: "按内容哈希找出重复副本，可逐个删除冗余文件", icon: Copy },
  { key: "expiry", title: "清理过期文件", desc: "立即执行一次过期文件清理任务", icon: Clock },
];

/** 系统维护：索引 / 备份恢复 / 去重 / 过期清理 */
export function MaintenancePanel({ onRefresh }: { onRefresh: () => void }) {
  const [run, setRun] = useState<RunState | null>(null);
  const [dedup, setDedup] = useState<DedupResult | null>(null);
  const [dedupSupported, setDedupSupported] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = !!run;

  useEffect(() => {
    void api
      .dedupSupported()
      .then((r) => setDedupSupported(r.supported !== false))
      .catch(() => setDedupSupported(false));
  }, []);

  const start = (key: ActionKey, label: string) => setRun({ key, label, done: 0, total: 0 });
  const report = (done: number, total: number, label: string) =>
    setRun((prev) => (prev ? { ...prev, done, total, label } : prev));

  async function rebuild() {
    start("rebuild", "正在重建索引，完成后自动刷新统计…");
    try {
      await api.rebuildIndex();
      const before = Date.now();
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        report(i + 1, 40, `等待索引重建完成…（${i + 1}/40）`);
        const info = await api.systemInfo().catch(() => null);
        if (info?.success && Number(info.lastUpdated) > before - 60_000) break;
      }
      toast.success("索引重建已提交");
      setMessage("索引重建任务已提交，统计将在后端完成后更新。");
      onRefresh();
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "重建失败");
    } finally {
      setRun(null);
    }
  }

  async function backup() {
    start("backup", "正在读取全部文件记录…");
    try {
      const res = await downloadBackup((done, total, label) => report(done, total, label));
      setMessage(`已导出 ${res.fileCount} 条记录：${res.fileName}`);
      toast.success("备份文件已开始下载");
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "备份失败");
    } finally {
      setRun(null);
    }
  }

  async function restore(file: File) {
    start("restore", "正在解析备份文件…");
    try {
      const res = await restoreBackup(file, (done, total, label) => report(done, total, label));
      setMessage(`恢复完成：成功 ${res.restored} 条，失败 ${res.failed} 条`);
      toast.success(`恢复完成，成功 ${res.restored} 条`);
      onRefresh();
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "恢复失败");
    } finally {
      setRun(null);
    }
  }

  async function scan() {
    start("dedup", "正在扫描重复文件…");
    try {
      const res = await api.dedupScan();
      setDedup(res as DedupResult);
      setMessage(
        res.supported === false
          ? "当前后端不支持重复文件扫描"
          : `扫描 ${res.scanned} 个文件，发现 ${res.totalGroups} 组重复、${res.redundantCopies} 个冗余副本`,
      );
    } catch (e) {
      const err = e as ApiError;
      if (err instanceof ApiError && (err.status === 501 || /only available/i.test(err.message))) {
        setDedupSupported(false);
        setMessage("当前部署基于 Cloudflare Pages，不支持重复文件扫描（需 Docker / Node.js 部署）。");
        toast.warning("当前部署不支持重复文件扫描");
      } else {
        toast.danger(err instanceof ApiError ? err.message : "扫描失败");
      }
    } finally {
      setRun(null);
    }
  }

  async function cleanupExpiry() {
    start("expiry", "正在清理过期文件…");
    try {
      const res = await api.runExpiryCleanup();
      const deleted = res.cleanup?.deleted ?? 0;
      const failed = res.cleanup?.failed ?? 0;
      setMessage(`过期清理完成：删除 ${deleted} 个，失败 ${failed} 个`);
      toast.success(`已清理 ${deleted} 个过期文件`);
      onRefresh();
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "清理失败");
    } finally {
      setRun(null);
    }
  }

  const handler = (key: ActionKey) => {
    if (key === "rebuild") void rebuild();
    if (key === "backup") void backup();
    if (key === "restore") fileRef.current?.click();
    if (key === "dedup") void scan();
    if (key === "expiry") void cleanupExpiry();
  };

  return (
    <SettingsSection stacked title="系统维护" description="索引、备份、去重与过期清理">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => {
          const Icon = card.icon;
          const disabled = busy || (card.key === "dedup" && !dedupSupported);
          return (
            <div key={card.key} className="flex flex-col gap-3 rounded-xl border border-border p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-muted">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{card.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{card.desc}</p>
                </div>
              </div>
              <div className="mt-auto">
                {card.key === "rebuild" || card.key === "expiry" ? (
                  <AlertDialog>
                    <Button size="sm" variant={card.key === "rebuild" ? "primary" : "secondary"} isDisabled={disabled}>
                      {card.key === "rebuild" ? "开始重建" : "立即清理"}
                    </Button>
                    <AlertDialog.Backdrop>
                      <AlertDialog.Container>
                        <AlertDialog.Dialog className="sm:max-w-[420px]">
                          <AlertDialog.CloseTrigger />
                          <AlertDialog.Header>
                            <AlertDialog.Icon status={card.key === "rebuild" ? "accent" : "warning"} />
                            <AlertDialog.Heading>{card.key === "rebuild" ? "重建文件索引？" : "清理过期文件？"}</AlertDialog.Heading>
                          </AlertDialog.Header>
                          <AlertDialog.Body>
                            <p>
                              {card.key === "rebuild"
                                ? "重建期间索引会短暂不可用，搜索与统计结果可能不准确。文件本身不会受到影响。"
                                : "将立即删除所有已超过有效期的文件，此操作不可撤销。"}
                            </p>
                          </AlertDialog.Body>
                          <AlertDialog.Footer>
                            <Button slot="close" variant="tertiary">
                              取消
                            </Button>
                            <Button
                              slot="close"
                              variant={card.key === "rebuild" ? "primary" : "danger"}
                              onPress={() => handler(card.key)}
                            >
                              确认
                            </Button>
                          </AlertDialog.Footer>
                        </AlertDialog.Dialog>
                      </AlertDialog.Container>
                    </AlertDialog.Backdrop>
                  </AlertDialog>
                ) : (
                  <Button size="sm" variant="secondary" isDisabled={disabled} onPress={() => handler(card.key)}>
                    {card.key === "backup" ? "导出备份" : card.key === "restore" ? "选择备份文件" : "开始扫描"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void restore(file);
        }}
      />

      {run && (
        <div className="rounded-xl border border-border bg-surface-secondary p-3">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="text-muted">{run.label}</span>
            <Chip size="sm" variant="soft">
              {run.total ? `${Math.round((run.done / run.total) * 100)}%` : "处理中"}
            </Chip>
          </div>
          <ProgressBar aria-label="维护进度" value={run.total ? (run.done / run.total) * 100 : undefined} isIndeterminate={!run.total}>
            <ProgressBar.Track>
              <ProgressBar.Fill />
            </ProgressBar.Track>
          </ProgressBar>
        </div>
      )}

      {message && !run && <p className="text-muted text-xs">{message}</p>}

      {dedup && <DedupReport report={dedup} onDeleted={onRefresh} />}
    </SettingsSection>
  );
}