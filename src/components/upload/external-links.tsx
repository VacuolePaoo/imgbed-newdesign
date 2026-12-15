"use client";

import { Button, TextArea } from "@heroui/react";
import { Link2 } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";

interface Props {
  onAdd: (urls: string[]) => void;
}

/** 外链模式：粘贴链接直接入库，不下载任何文件内容 */
export function ExternalLinks({ onAdd }: Props) {
  const [text, setText] = useState("");
  const { t } = useI18n();
  const urls = text
    .split(/[\s\n]+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\/\S+$/.test(s));

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Link2 className="size-4 text-accent" />
        {t("upload.external")}
        <span className="text-xs font-normal text-muted">{t("upload.externalDesc")}</span>
      </div>
      <TextArea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"每行一个链接，例如：\nhttps://example.com/a.png\nhttps://example.com/b.jpg"}
        aria-label="外链地址"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{t("upload.linksFound", { n: urls.length })}</span>
        <Button
          variant="primary"
          size="sm"
          isDisabled={!urls.length}
          onPress={() => {
            onAdd(urls);
            setText("");
          }}
        >
          {t("upload.addToQueue")}
        </Button>
      </div>
    </section>
  );
}