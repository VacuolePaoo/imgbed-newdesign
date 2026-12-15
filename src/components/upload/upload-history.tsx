"use client";

import { Button, Disclosure, DisclosureGroup, Tooltip } from "@heroui/react";
import { Clock, Copy, ExternalLink, Trash2 } from "lucide-react";
import type { HistoryItem } from "@/hooks/use-uploader";
import { formatDate } from "@/lib/api";

interface Props {
  history: HistoryItem[];
  onClear: () => void;
  onCopy: (text: string) => void;
}

/** 最近上传记录（localStorage），可折叠 */
export function UploadHistory({ history, onClear, onCopy }: Props) {
  if (!history.length) return null;

  return (
    <Disclosure>
      <Disclosure.Trigger>
        <span className="flex items-center gap-2">
          <Clock className="size-4" />
          最近上传 <span className="text-muted">({history.length})</span>
        </span>
      </Disclosure.Trigger>
      <Disclosure.Content>
        <div className="flex flex-col divide-y divide-separator">
          {history.slice(0, 10).map((h, i) => (
            <div key={`${h.time}-${i}`} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate" title={h.url}>
                {h.name}
              </span>
              <span className="shrink-0 text-xs text-muted">{formatDate(h.time)}</span>
              <div className="flex shrink-0 gap-1">
                <Tooltip>
                  <Tooltip.Trigger>
                    <Button isIconOnly size="sm" variant="ghost" aria-label="复制" onPress={() => onCopy(h.url)}>
                      <Copy className="size-3.5" />
                    </Button>
                  </Tooltip.Trigger>
                  <Tooltip.Content>复制链接</Tooltip.Content>
                </Tooltip>
                <Button isIconOnly size="sm" variant="ghost" aria-label="打开" onPress={() => window.open(h.url, "_blank")}>
                  <ExternalLink className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-end">
          <Button size="sm" variant="tertiary" onPress={onClear}>
            <Trash2 className="size-3.5" /> 清空记录
          </Button>
        </div>
      </Disclosure.Content>
    </Disclosure>
  );
}
