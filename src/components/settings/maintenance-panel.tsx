"use client";

import { AlertDialog, Button, Card, Modal, toast, useOverlayState } from "@heroui/react";
import { Clock, Copy, Download, RefreshCw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { downloadBackup, restoreBackup } from "@/lib/backup";
import { SettingsSection } from "./shared";
import { DedupReport, type DedupResult } from "./dedup-report";

type ActionKey = "rebuild" | "backup" | "restore" | "dedup" | "expiry";
type ToastVariant = "success" | "danger" | "warning" | "default";

const CARDS: { key: ActionKey; title: string; action: string; icon: typeof RefreshCw }[] = [
  { key: "rebuild", title: "重建索引", action: "开始重建", icon: RefreshCw },
  { key: "backup", title: "备份数据", action: "导出备份", icon: Download },
  { key: "restore", title: "恢复数据", action: "选择文件", icon: Upload },
  { key: "dedup", title: "重复文件扫描", action: "开始扫描", icon: Copy },
  { key: "expiry", title: "清理过期文件", action: "立即清理", icon: Clock },
];

function startToast(title: string, description?: string): string {
  return toast(title, { isLoading: true, timeout: 0, description });
}

function updateToast(id: string, title: string, description?: string) {
  toast.update(id, title, { isLoading: true, timeout: 0, description });
}

function finishToast(id: string, variant: ToastVariant, title: string, description?: string) {
  toast.update(id, title, { variant, isLoading: false, timeout: 4500, description });
}

function errMessage(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : e instanceof Error ? e.message : fallback;
}

/** 系统维护：索引 / 备份恢复 / 去重 / 过期清理。进度与结果均通过 HeroUI Toast / Modal 呈现 */
export function MaintenancePanel({ onRefresh }: { onRefresh: () => void }) {
  const [busy, setBusy] = useState<ActionKey | null>(null);
  const [dedup, setDedup] = useState<DedupResult | null>(null);
  const [scanSeq, setScanSeq] = useState(0);
  const dedupState = useOverlayState();
  const fileRef = useRef<HTMLInputElement>(null);

  async function rebuild() {
    setBusy("rebuild");
    const id = startToast("正在重建索引…");
    try {
      await api.rebuildIndex();
      const before = Date.now();
      let finished = false;
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        updateToast(id, "正在重建索引…", `等待完成 ${i + 1}/40`);
        const info = await api.systemInfo().catch(() => null);
        if (info?.success && Number(info.lastUpdated) > before - 60_000) {
          finished = true;
          break;
        }
      }
      finishToast(
        id,
        "success",
        "索引重建已提交",
        finished ? undefined : "统计将在后端完成后更新",
      );
      onRefresh();
    } catch (e) {
      finishToast(id, "danger", "重建失败", errMessage(e, "重建失败"));
    } finally {
      setBusy(null);
    }
  }

  async function backup() {
    setBusy("backup");
    const id = startToast("正在读取全部文件记录…");
    try {
      const res = await downloadBackup((done, total, label) =>
        updateToast(id, label || "正在导出备份…", total ? `${done}/${total}` : undefined),
      );
      finishToast(id, "success", "备份已开始下载", `已导出 ${res.fileCount} 条记录：${res.fileName}`);
    } catch (e) {
      finishToast(id, "danger", "备份失败", errMessage(e, "备份失败"));
    } finally {
      setBusy(null);
    }
  }

  async function restore(file: File) {
    setBusy("restore");
    const id = startToast("正在解析备份文件…");
    try {
      const res = await restoreBackup(file, (done, total, label) =>
        updateToast(id, label || "正在恢复数据…", total ? `${done}/${total}` : undefined),
      );
      finishToast(id, "success", "恢复完成", `成功 ${res.restored} 条，失败 ${res.failed} 条`);
      onRefresh();
    } catch (e) {
      finishToast(id, "danger", "恢复失败", errMessage(e, "恢复失败"));
    } finally {
      setBusy(null);
    }
  }

  async function scan() {
    setBusy("dedup");
    const id = startToast("正在扫描重复文件…");
    try {
      const res = (await api.dedupScan()) as DedupResult;
      if (res.supported === false) {
        finishToast(id, "warning", "当前部署不支持重复文件扫描");
        return;
      }
      const groups = res.totalGroups ?? res.duplicateGroups?.length ?? 0;
      if (groups > 0) {
        setDedup(res);
        setScanSeq((s) => s + 1);
        dedupState.open();
        finishToast(
          id,
          "success",
          "扫描完成",
          `扫描 ${res.scanned} 个文件，发现 ${groups} 组重复、${res.redundantCopies} 个冗余副本`,
        );
      } else {
        finishToast(id, "success", "扫描完成", `扫描 ${res.scanned} 个文件，未发现重复文件`);
      }
    } catch (e) {
      if (e instanceof ApiError && (e.status === 501 || /only available/i.test(e.message))) {
        finishToast(id, "warning", "当前部署不支持重复文件扫描");
      } else {
        finishToast(id, "danger", "扫描失败", errMessage(e, "扫描失败"));
      }
    } finally {
      setBusy(null);
    }
  }

  async function cleanupExpiry() {
    setBusy("expiry");
    const id = startToast("正在清理过期文件…");
    try {
      const res = await api.runExpiryCleanup();
      const deleted = res.cleanup?.deleted ?? 0;
      const failed = res.cleanup?.failed ?? 0;
      finishToast(id, "success", `已清理 ${deleted} 个过期文件`, failed ? `失败 ${failed} 个` : undefined);
      onRefresh();
    } catch (e) {
      finishToast(id, "danger", "清理失败", errMessage(e, "清理失败"));
    } finally {
      setBusy(null);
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
    <SettingsSection stacked title="系统维护">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => {
          const Icon = card.icon;
          const disabled = busy !== null;
          return (
            <Card key={card.key} className="flex-row items-center justify-between gap-3 px-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-default/30 text-muted">
                  <Icon className="size-4" />
                </span>
                <span className="truncate text-sm font-medium">{card.title}</span>
              </span>
              {card.key === "rebuild" || card.key === "expiry" ? (
                <AlertDialog>
                  <Button size="sm" variant={card.key === "rebuild" ? "primary" : "secondary"} isDisabled={disabled}>
                    {card.action}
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
                              ? "重建期间索引会短暂不可用。"
                              : "将立即删除所有已过期文件。"}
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
                  {card.action}
                </Button>
              )}
            </Card>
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

      {dedup && (
        <Modal state={dedupState}>
          <Modal.Backdrop>
            <Modal.Container size="lg">
              <Modal.Dialog>
                <Modal.CloseTrigger />
                <Modal.Header>
                  <Modal.Heading>重复文件扫描</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <div className="max-h-[60vh] overflow-y-auto pr-1">
                    <DedupReport key={scanSeq} report={dedup} onDeleted={onRefresh} />
                  </div>
                </Modal.Body>
              </Modal.Dialog>
            </Modal.Container>
          </Modal.Backdrop>
        </Modal>
      )}
    </SettingsSection>
  );
}