"use client";

import { Button, Card } from "@heroui/react";
import { Check, Link2, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { UploadItem, type UploadEntry } from "./upload-item";
import { buildLink, type LinkFormat, type LinkOptions } from "@/lib/links";
import { useI18n } from "@/lib/i18n";

interface Props {
  items: UploadEntry[];
  linkOpts: LinkOptions;
  defaultFormat: LinkFormat;
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
  onClearDone: () => void;
  onCopied: () => void;
}

export function UploadQueue({ items, linkOpts, defaultFormat, onRemove, onRetry, onClearDone, onCopied }: Props) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  if (!items.length) return null;
  const done = items.filter((i) => i.status === "done" && i.fileId);
  const failed = items.filter((i) => i.status === "error");

  async function copyAll() {
    const text = done.map((d) => buildLink(d.fileId!, d.name, defaultFormat, linkOpts)).join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
    onCopied();
  }

  return (
    <Card>
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-2 text-left">
        <Card.Title className="text-sm font-semibold">
          {t("upload.queue")}
          <span className="ml-1.5 text-xs font-normal text-muted">
            {items.length} 项{done.length ? ` · ${done.length} 完成` : ""}
          </span>
          {failed.length > 0 && <span className="ml-2 text-xs font-normal text-danger">{t("upload.failed", { n: failed.length })}</span>}
        </Card.Title>
        <div className="flex flex-wrap items-center gap-1">
          {failed.length > 0 && (
            <Button size="sm" variant="secondary" onPress={() => failed.forEach((f) => onRetry(f.key))}>
              <RotateCcw className="size-3.5" /> {t("upload.retryFailed")}
            </Button>
          )}
          {done.length > 0 && (
            <Button size="sm" variant="primary" onPress={() => void copyAll()}>
              {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
              {copied ? t("common.copied") : t("upload.copyAll")}
            </Button>
          )}
          <Button size="sm" variant="ghost" isDisabled={done.length === 0} onPress={onClearDone} className="text-muted">
            <Trash2 className="size-3.5" /> {t("upload.clearDone")}
          </Button>
        </div>
      </Card.Header>
      <Card.Content className="p-0">
        <ul className="divide-y divide-separator">
          {items.map((it) => (
            <UploadItem key={it.key} item={it} linkOpts={linkOpts} defaultFormat={defaultFormat} onRemove={() => onRemove(it.key)} />
          ))}
        </ul>
      </Card.Content>
    </Card>
  );
}