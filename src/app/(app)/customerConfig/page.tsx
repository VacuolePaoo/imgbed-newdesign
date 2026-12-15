"use client";

import { Button, Card, Spinner, Switch, toast } from "@heroui/react";
import { ChevronDown, ChevronRight, Users } from "lucide-react";
import { Fragment, useCallback, useEffect, useState } from "react";
import { EmptyState, PageHeader, SiteFooter, SiteHeader } from "@/components/shell";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileThumb } from "@/components/files/file-thumb";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { api, formatDate } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { FileItem, IpStat } from "@/types/api";

const PAGE_SIZE = 20;

/** 访客 IP 管理：按 IP 统计上传量，支持拉黑 / 放行与查看该 IP 上传的文件 */
export default function CustomerConfigPage() {
  const { isAdmin, loading: sessionLoading } = useSession();
  const { config } = useSite();
  const { t } = useI18n();
  const [pendingBlock, setPendingBlock] = useState<IpStat | null>(null);
  const [rows, setRows] = useState<IpStat[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<string, FileItem[]>>({});
  const [filesLoading, setFilesLoading] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && !isAdmin) window.location.href = "/login";
  }, [isAdmin, sessionLoading]);

  const load = useCallback(async (start: number) => {
    if (start === 0) setLoading(true);
    else setLoadingMore(true);
    try {
      const page = await api.ipStats(start, PAGE_SIZE);
      setRows((prev) => (start === 0 ? page : [...prev, ...page]));
      setHasMore(page.length >= PAGE_SIZE);
    } catch {
      toast.danger("加载 IP 统计失败");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void load(0);
    void api
      .blockIpList()
      .then((list) => setBlocked(new Set(list)))
      .catch(() => setBlocked(new Set()));
  }, [isAdmin, load]);

  async function toggleAllow(row: IpStat, allow: boolean) {
    if (!allow) {
      setPendingBlock(row);
      return;
    }
    setSwitching(row.ip);
    try {
      await api.whiteIp(row.ip);
      setBlocked((prev) => {
        const next = new Set(prev);
        next.delete(row.ip);
        return next;
      });
      toast.success(`已允许 ${row.ip} 上传`);
    } catch {
      toast.danger("更新上传权限失败");
    } finally {
      setSwitching(null);
    }
  }

  async function confirmBlock() {
    const row = pendingBlock;
    setPendingBlock(null);
    if (!row) return;
    setSwitching(row.ip);
    try {
      await api.blockIp(row.ip);
      setBlocked((prev) => new Set(prev).add(row.ip));
      toast.success(`已禁止 ${row.ip} 上传`);
    } catch {
      toast.danger("更新上传权限失败");
    } finally {
      setSwitching(null);
    }
  }

  async function toggleExpand(row: IpStat) {
    if (expanded === row.ip) {
      setExpanded(null);
      return;
    }
    setExpanded(row.ip);
    if (files[row.ip]) return;
    setFilesLoading(true);
    try {
      const res = await api.filesByIp(row.ip, 0, 100);
      setFiles((prev) => ({ ...prev, [row.ip]: res.data || [] }));
    } catch {
      toast.danger("加载该 IP 的文件失败");
    } finally {
      setFilesLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex min-h-[60vh] flex-1 items-center justify-center">
          <Spinner size="lg" />
        </main>
      </div>
    );
  }
  if (!isAdmin) return null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <BackgroundLayer value={config?.adminBkImg} interval={config?.bkInterval} opacity={config?.bkOpacity} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <PageHeader
          title={t("visitors.title")}
          description={t("visitors.desc")}
          actions={<span className="font-mono text-xs tabular-nums text-muted">{blocked.size > 0 ? `已禁止 ${blocked.size} 个 IP` : "暂无禁止的 IP"}</span>}
        />

        {loading ? (
          <div className="flex justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Users className="size-6" />} title="暂无上传记录" description="有用户上传后，这里会显示对应 IP 的统计" />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-separator text-left text-xs text-muted">
                  <th className="w-8 px-2 py-2" />
                  <th className="px-3 py-2 font-medium">{t("visitors.ip")}</th>
                  <th className="px-3 py-2 font-medium">{t("visitors.address")}</th>
                  <th className="px-3 py-2 font-medium tabular-nums">{t("visitors.count")}</th>
                  <th className="px-3 py-2 font-medium">{t("visitors.allow")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isOpen = expanded === row.ip;
                  return (
                    <Fragment key={row.ip}>
                      <tr className="border-b border-border last:border-0">
                        <td className="px-2 py-2 align-middle">
                          <Button
                            isIconOnly
                            size="sm"
                            variant="ghost"
                            aria-label={isOpen ? "收起文件列表" : "展开文件列表"}
                            onPress={() => void toggleExpand(row)}
                          >
                            {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                          </Button>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs tabular-nums">{row.ip}</td>
                        <td className="px-3 py-2 text-muted">{row.address || "—"}</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{row.count}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Switch
                              isSelected={!blocked.has(row.ip)}
                              isDisabled={switching === row.ip}
                              onChange={(v) => void toggleAllow(row, v)}
                              aria-label={`允许 ${row.ip} 上传`}
                            >
                              <Switch.Content>
                                <Switch.Control>
                                  <Switch.Thumb />
                                </Switch.Control>
                              </Switch.Content>
                            </Switch>
                            <span className={`text-xs ${blocked.has(row.ip) ? "text-danger" : "text-muted"}`}>
                              {blocked.has(row.ip) ? "已禁止" : "允许"}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${row.ip}-files`} className="border-b border-border bg-surface-secondary/60">
                          <td colSpan={5} className="px-4 py-3">
                            {filesLoading && !files[row.ip] ? (
                              <div className="flex justify-center py-6">
                                <Spinner />
                              </div>
                            ) : (files[row.ip] || []).length === 0 ? (
                              <p className="py-4 text-center text-sm text-muted">该 IP 暂无文件记录</p>
                            ) : (
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                                {(files[row.ip] || []).slice(0, 24).map((f) => (
                                  <figure key={f.name} className="overflow-hidden rounded-lg border border-border bg-surface">
                                    <div className="flex h-20 items-center justify-center overflow-hidden bg-surface-secondary">
                                      <FileThumb id={f.name} meta={f.metadata} className="size-full object-cover" />
                                    </div>
                                    <figcaption className="truncate px-2 py-1 text-[11px] text-muted" title={f.metadata.FileName ?? f.name}>
                                      {formatDate(f.metadata.TimeStamp)}
                                    </figcaption>
                                  </figure>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}

        {hasMore && !loading && (
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" isPending={loadingMore} onPress={() => void load(rows.length)}>
              加载更多
            </Button>
          </div>
        )}

        <ConfirmDialog
          isOpen={pendingBlock !== null}
          onOpenChange={(open) => !open && setPendingBlock(null)}
          title="禁止该 IP 上传？"
          description={`${pendingBlock?.ip ?? ""} 将无法再上传文件，已上传的文件不受影响，可随时恢复。`}
          confirmLabel="禁止上传"
          onConfirm={() => void confirmBlock()}
        />
      </main>
      <SiteFooter />
    </div>
  );
}