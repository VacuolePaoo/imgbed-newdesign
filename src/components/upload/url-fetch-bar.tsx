"use client";

import { Button, Input } from "@heroui/react";
import { Link2 } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";

interface Props {
  onSubmit: (url: string) => Promise<void>;
}

/** 通过 URL 抓取远程文件并加入上传队列 */
export function UrlFetchBar({ onSubmit }: Props) {
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const { t } = useI18n();

  async function submit() {
    if (!url.trim() || pending) return;
    setPending(true);
    try {
      await onSubmit(url.trim());
      setUrl("");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label={t("upload.fetchAria")}
        placeholder={t("upload.fetchPlaceholder")}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
        }}
        className="flex-1"
      />
      <Button variant="secondary" isPending={pending} onPress={submit}>
        <Link2 className="size-4" />
        {t("upload.fetch")}
      </Button>
    </div>
  );
}
