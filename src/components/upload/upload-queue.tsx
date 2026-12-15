"use client";

import { Button } from "@heroui/react";
import { Link2, RotateCcw, Trash2 } from "lucide-react";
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
  if (!items.length) return null;
  const done = items.filter((i) => i.status === "done" && i.fileId);
  const failed = items.filter((i) => i.status === "error");

  async function copyAll() {
    const text = done
      .map((d) =>
        buildLink(d.fileId!, d.name, defaultFormat, linkOpts),
      )
      .join("\n");
    await navigator.clipboard.writeText(text);
    onCopied();
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">
          {t("upload.queue")} <span className="text-muted">· {t("upload.items", { n: items.length })}</span>
          {failed.length > 0 && <span className="ml-2 text-danger">{t("upload.failed", { n: failed.length })}</span>}
        </h2>
        <div className="flex gap-1">
          {done.length > 0 && (
            <Button size="sm" variant="tertiary" onPress={() => void copyAll()}>
              <Link2 className="size-3.5" /> {t("upload.copyAll")}
            </Button>
          )}
          {failed.length > 0 && (
            <Button size="sm" variant="tertiary" onPress={() => failed.forEach((f) => onRetry(f.key))}>
              <RotateCcw className="size-3.5" /> {t("upload.retryFailed")}
            </Button>
          )}
          <Button size="sm" variant="tertiary" isDisabled={done.length === 0} onPress={onClearDone}>
            <Trash2 className="size-3.5" /> {t("upload.clearDone")}
          </Button>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((it) => (
          <UploadItem key={it.key} item={it} linkOpts={linkOpts} defaultFormat={defaultFormat} onRemove={() => onRemove(it.key)} />
        ))}
      </ul>
    </section>
  );
}
