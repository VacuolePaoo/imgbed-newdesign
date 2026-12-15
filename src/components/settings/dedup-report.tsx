"use client";

import { AlertDialog, Button, Chip, toast, useOverlayState } from "@heroui/react";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { api, ApiError, formatBytes } from "@/lib/api";

export interface DedupFile {
  id: string;
  name?: string;
  size?: number;
}

export interface DedupGroup {
  sha256: string;
  count: number;
  keep: DedupFile;
  duplicates: DedupFile[];
}

export interface DedupResult {
  complete: boolean;
  supported?: boolean;
  scanned: number;
  totalGroups: number;
  redundantCopies: number;
  duplicateGroups: DedupGroup[];
}

/** 重复文件扫描结果：按哈希分组，可删除冗余副本 */
export function DedupReport({ report, onDeleted }: { report: DedupResult; onDeleted: () => void }) {
  const [groups, setGroups] = useState<DedupGroup[]>(report.duplicateGroups || []);
  const [pending, setPending] = useState<DedupFile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const state = useOverlayState();

  async function remove(file: DedupFile) {
    setBusy(file.id);
    try {
      await api.deleteBatch([file.id]);
      setGroups((prev) =>
        prev
          .map((g) => ({ ...g, duplicates: g.duplicates.filter((d) => d.id !== file.id) }))
          .filter((g) => g.duplicates.length > 0),
      );
      toast.success("已删除副本");
      onDeleted();
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "删除失败");
    } finally {
      setBusy(null);
      setPending(null);
    }
  }

  if (!groups.length) {
    return <p className="text-sm text-muted">未发现重复文件。</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        共 {groups.length} 组重复，建议每组仅保留一个文件。删除的是存储副本，不影响已保留文件的访问。
      </p>
      {groups.map((group) => (
        <div key={group.sha256} className="rounded-xl border border-border p-3">
          <div className="mb-2 flex items-center gap-2">
            <Chip size="sm" variant="soft" color="warning">
              {group.duplicates.length + 1} 个副本
            </Chip>
            <span className="truncate font-mono text-[11px] text-muted">{group.sha256.slice(0, 16)}…</span>
          </div>
          <FileRow file={group.keep} tag="保留" onDelete={null} />
          {group.duplicates.map((d) => (
            <FileRow
              key={d.id}
              file={d}
              tag="副本"
              busy={busy === d.id}
              onDelete={() => {
                setPending(d);
                state.open();
              }}
            />
          ))}
        </div>
      ))}

      {state.isOpen && (
      <AlertDialog.Backdrop defaultOpen onOpenChange={(open) => { if (!open) state.close(); }}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-[420px]">
            <AlertDialog.CloseTrigger onPress={() => state.close()} />
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>删除这个副本？</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p className="break-all font-mono text-xs">{pending?.id}</p>
              <p className="mt-2">该操作会永久删除文件内容，不可恢复。</p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="tertiary" onPress={() => state.close()}>
                取消
              </Button>
              <Button variant="danger" isPending={!!busy} onPress={() => pending && void remove(pending)}>
                删除副本
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
      )}
    </div>
  );
}

function FileRow({
  file,
  tag,
  onDelete,
  busy,
}: {
  file: DedupFile;
  tag: string;
  onDelete: (() => void) | null;
  busy?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 border-t border-border py-1.5 first:border-t-0">
      <Chip size="sm" variant="soft" color={tag === "保留" ? "success" : "default"}>
        {tag}
      </Chip>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs">{file.name || file.id}</p>
        <p className="truncate text-[11px] text-muted">
          {formatBytes(file.size)} · {file.id}
        </p>
      </div>
      {onDelete && (
        <Button size="sm" variant="ghost" isDisabled={busy} onPress={onDelete} aria-label="删除副本">
          <Trash2 className="size-4 text-danger" />
        </Button>
      )}
    </div>
  );
}