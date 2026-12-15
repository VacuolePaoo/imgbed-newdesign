"use client";

import { Button, Card, Modal, Tooltip } from "@heroui/react";
import { Check, Copy, ExternalLink, Trash2 } from "lucide-react";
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

/** 最近上传记录（localStorage）：默认展开，可直接复制/打开，支持全屏查看 */
export function UploadHistory({ history, onClear, onCopy }: Props) {
  const [full, setFull] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { t } = useI18n();
  const overlay = overlayBridge(full, setFull);
  if (!history.length) return null;

  function copy(key: string, url: string) {
    onCopy(url);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
  }

  const rows = (
    <ul className="divide-y divide-separator">
      {history.slice(0, 8).map((h, i) => {
        const key = `${h.time}-${i}`;
        return (
          <li key={key} className="flex items-center gap-3 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate" title={h.url}>
                {h.name}
              </p>
              <p className="truncate font-mono text-[11px] tabular-nums text-muted" title={h.url}>
                {h.url}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs tabular-nums text-muted">{formatDate(h.time)}</span>
            <div className="flex shrink-0 items-center gap-0.5">
              <Tooltip>
                <Tooltip.Trigger>
                  <Button isIconOnly size="sm" variant="ghost" aria-label={t("common.copyLink")} onPress={() => copy(key, h.url)}>
                    {copiedKey === key ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                  </Button>
                </Tooltip.Trigger>
                <Tooltip.Content>{copiedKey === key ? t("common.copied") : t("common.copyLink")}</Tooltip.Content>
              </Tooltip>
              <Tooltip>
                <Tooltip.Trigger>
                  <Button isIconOnly size="sm" variant="ghost" aria-label={t("common.open")} onPress={() => window.open(h.url, "_blank")}>
                    <ExternalLink className="size-3.5" />
                  </Button>
                </Tooltip.Trigger>
                <Tooltip.Content>{t("common.open")}</Tooltip.Content>
              </Tooltip>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <Card>
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-2 text-left">
        <Card.Title className="text-sm font-semibold">
          {t("upload.history")}
          <span className="ml-1.5 font-mono text-xs font-normal tabular-nums text-muted">{history.length}</span>
        </Card.Title>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onPress={() => setFull(true)}>
            {history.length > 8 ? t("upload.historyOpen") : t("upload.fullscreen")}
          </Button>
          <Button size="sm" variant="ghost" className="text-muted hover:text-danger" onPress={onClear}>
            <Trash2 className="size-3.5" /> {t("upload.clearHistory")}
          </Button>
        </div>
      </Card.Header>
      <Card.Content className="px-4 pb-2">{rows}</Card.Content>
    </Card>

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
                        <p className="truncate font-mono text-[11px] tabular-nums text-muted" title={h.url}>
                          {h.url}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted">{formatDate(h.time)}</span>
                      <Button isIconOnly size="sm" variant="ghost" aria-label={t("common.copyLink")} onPress={() => onCopy(h.url)}>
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