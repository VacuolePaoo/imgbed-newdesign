"use client";

import { Button, Card, TextArea } from "@heroui/react";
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
    <Card>

      <Card.Content className="flex flex-col gap-3">
        <TextArea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="https://example.com/a.png"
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
      </Card.Content>
    </Card>
  );
}