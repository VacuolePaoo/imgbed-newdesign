"use client";

import { Button, Chip, Modal, ProgressBar, Spinner, toast } from "@heroui/react";
import { Sparkles, Tags } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { overlayBridge } from "@/lib/overlay";
import { aiErrorText, applyTagSuggestions, generateTagSuggestions, type ApplyResult, type TagSuggestion } from "@/lib/ai-tags";
import type { FileItem } from "@/types/api";

interface Row {
  fileId: string;
  tags: string[];
  selected: string[];
  error?: string;
  saveError?: string;
  sourceIdentity?: string;
  applied?: boolean;
  indexPending?: boolean;
}

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  files: FileItem[];
  onApplied: () => void;
}

/** AI 打标面板：生成标签建议 → 勾选 → 应用写回 */
export function AITagPanel({ isOpen, onOpenChange, files, onApplied }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [batchSize, setBatchSize] = useState(3);
  const [rows, setRows] = useState<Row[]>([]);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [done, setDone] = useState(0);
  const controller = useRef<AbortController | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const cfg = await api.aiTagConfig();
      setEnabled(cfg.enabled);
      setBatchSize(cfg.maxBatchSize || 3);
    } catch {
      setEnabled(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadConfig();
      setRows([]);
      setDone(0);
    }
  }, [isOpen, loadConfig]);

  useEffect(() => () => controller.current?.abort(), []);

  async function generate() {
    if (!files.length) return;
    const ac = new AbortController();
    controller.current = ac;
    setGenerating(true);
    setRows([]);
    setDone(0);
    try {
      await generateTagSuggestions(files, {
        signal: ac.signal,
        batchSize,
        onResult: (r: TagSuggestion) => {
          setDone((n) => n + 1);
          setRows((prev) => {
            const row: Row = r.error
              ? { fileId: r.fileId, tags: [], selected: [], error: aiErrorText(r.error) }
              : { fileId: r.fileId, tags: r.tags || [], selected: [...(r.tags || [])], sourceIdentity: r.sourceIdentity };
            const idx = prev.findIndex((x) => x.fileId === r.fileId);
            if (idx === -1) return [...prev, row];
            const next = [...prev];
            next[idx] = row;
            return next;
          });
        },
      });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.danger(aiErrorText(e));
    } finally {
      setGenerating(false);
    }
  }

  async function apply() {
    const pending = rows.filter((r) => !r.error && !r.applied && r.selected.length);
    if (!pending.length) return;
    setApplying(true);
    try {
      await applyTagSuggestions(
        pending.map((r) => ({ fileId: r.fileId, tags: r.selected, sourceIdentity: r.sourceIdentity })),
        (result: ApplyResult) => {
          setRows((prev) =>
            prev.map((r) => {
              if (r.fileId !== result.fileId) return r;
              if (!result.saved) return { ...r, saveError: aiErrorText(result.error) };
              const applied = new Set((result.tags || []).map((t) => t.toLowerCase()));
              const rest = r.tags.filter((t) => !applied.has(t.toLowerCase()));
              return { ...r, tags: rest, selected: r.selected.filter((t) => rest.includes(t)), applied: !rest.length, indexPending: result.indexPending };
            }),
          );
        },
      );
      toast.success("标签已写入");
      onApplied();
    } finally {
      setApplying(false);
    }
  }

  const selectedCount = rows.reduce((n, r) => n + r.selected.length, 0);
  const active = rows.filter((r) => !r.applied);

  const overlay = overlayBridge(isOpen, onOpenChange);
  if (!overlay.mounted) return null;

  return (
    <Modal.Backdrop {...overlay.props}>
      <Modal.Container size="lg">
        <Modal.Dialog>
          <Modal.CloseTrigger />
          <Modal.Header>
            <div>
              <Modal.Heading>AI 打标</Modal.Heading>
              <p className="mt-1 text-xs text-muted">先本地压缩再上传给模型识别，生成结果需你确认后才会写入</p>
            </div>
          </Modal.Header>
          <Modal.Body className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto">
            {enabled === null ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : enabled === false ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <Tags className="size-8 text-muted" />
                <p className="text-sm text-muted">AI 打标未启用，请到「设置 → AI 设置」中配置 Provider、模型并开启</p>
                <a href="/settings#ai" className="text-sm text-accent underline">
                  前往 AI 设置
                </a>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip size="sm" variant="soft" color="accent">
                    已选 {files.length} 个文件
                  </Chip>
                  <Button size="sm" variant="primary" isPending={generating} isDisabled={!files.length} onPress={() => void generate()}>
                    <Sparkles className="size-4" /> 生成标签
                  </Button>
                  {generating && (
                    <>
                      <Button size="sm" variant="tertiary" onPress={() => controller.current?.abort()}>
                        取消
                      </Button>
                      <span className="text-xs text-muted">
                        {done}/{files.length}
                      </span>
                    </>
                  )}
                </div>
                {generating && (
                  <ProgressBar aria-label="打标进度" value={files.length ? Math.round((done / files.length) * 100) : 0} size="sm">
                    <ProgressBar.Track>
                      <ProgressBar.Fill />
                    </ProgressBar.Track>
                  </ProgressBar>
                )}

                {!rows.length && !generating && <p className="py-6 text-center text-sm text-muted">点击「生成标签」开始识别</p>}

                {active.map((row) => (
                  <div key={row.fileId} className="rounded-lg border border-border p-3">
                    <p className="truncate text-sm font-medium" title={row.fileId}>
                      {files.find((f) => f.name === row.fileId)?.metadata.FileName ?? row.fileId}
                    </p>
                    {row.error ? (
                      <p className="mt-1 text-xs text-danger">{row.error}</p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.tags.length === 0 && <span className="text-xs text-muted">没有生成标签</span>}
                        {row.tags.map((tag) => {
                          const checked = row.selected.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.fileId === row.fileId
                                      ? { ...r, selected: checked ? r.selected.filter((t) => t !== tag) : [...r.selected, tag] }
                                      : r,
                                  ),
                                )
                              }
                              className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                                checked ? "border-accent bg-accent/15 text-accent" : "border-border text-muted hover:text-foreground"
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {row.saveError && <p className="mt-1 text-xs text-warning">{row.saveError}</p>}
                  </div>
                ))}
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <span className="mr-auto text-xs text-muted">已选 {selectedCount} 个标签</span>
            <Button slot="close" variant="tertiary">
              关闭
            </Button>
            <Button variant="primary" isPending={applying} isDisabled={!selectedCount || generating} onPress={() => void apply()}>
              应用标签
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}