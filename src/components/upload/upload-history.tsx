"use client";

import { Button, Disclosure, DisclosureGroup, Modal, Tooltip } from "@heroui/react";
import { Clock, Copy, ExternalLink, Maximize2, Trash2 } from "lucide-react";
import { useState } from "react";
import type { HistoryItem } from "@/hooks/use-uploader";
import { formatDate } from "@/lib/api";
import { overlayBridge } from "@/lib/overlay";
import { useI18n } from "@/lib/i18n";

interface Props {
  history: HistoryItem[];
  onClear: () => void;
  onCopy: (text: string) => void;
}

/** 最近上传记录（localStorage），可折叠，支持全屏查看 */
export function UploadHistory({ history, onClear, onCopy }: Props) {
  const [full, setFull] = useState(false);
  const { t } = useI18n();
  const overlay = overlayBridge(full, setFull);
  if (!history.length) return null;

  const rows = (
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
  );

  return (
    <>
      <Disclosure>
        <Disclosure.Trigger>
          <span className="flex items-center gap-2">
            <Clock className="size-4" />
            {t("upload.history")} <span className="text-muted">({history.length})</span>
          </span>
        </Disclosure.Trigger>
        <Disclosure.Content>
          {rows}
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="tertiary" onPress={() => setFull(true)}>
              <Maximize2 className="size-3.5" /> {t("upload.fullscreen")}
            </Button>
            <Button size="sm" variant="tertiary" onPress={onClear}>
              <Trash2 className="size-3.5" /> {t("upload.clearHistory")}
            </Button>
          </div>
        </Disclosure.Content>
      </Disclosure>

      {overlay.mounted && (
      <Modal.Backdrop {...overlay.props}>
        <Modal.Container size="lg">
          <Modal.Dialog>
            <Modal.CloseTrigger onPress={() => setFull(false)} />
            <Modal.Header>
              <Modal.Heading>{t("upload.historyTitle", { n: history.length })}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="max-h-[65vh] overflow-y-auto">
              <div className="flex flex-col divide-y divide-separator">
                {history.map((h, i) => (
                  <div key={`${h.time}-${i}`} className="flex items-center gap-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate" title={h.name}>
                        {h.name}
                      </p>
                      <p className="truncate font-mono text-xs text-muted" title={h.url}>
                        {h.url}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{formatDate(h.time)}</span>
                    <Button isIconOnly size="sm" variant="ghost" aria-label="复制" onPress={() => onCopy(h.url)}>
                      <Copy className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => { onClear(); setFull(false); }}>
                <Trash2 className="size-3.5" /> {t("upload.clearHistory")}
              </Button>
              <Button variant="primary" onPress={() => setFull(false)}>
                {t("common.close")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      )}
    </>
  );
}