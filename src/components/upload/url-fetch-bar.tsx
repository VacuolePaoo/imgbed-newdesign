"use client";

import { Button, Input } from "@heroui/react";
import { Link2 } from "lucide-react";
import { useState } from "react";

interface Props {
  onSubmit: (url: string) => Promise<void>;
}

/** 通过 URL 抓取远程文件并加入上传队列 */
export function UrlFetchBar({ onSubmit }: Props) {
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);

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
        aria-label="通过链接上传"
        placeholder="粘贴图片链接，回车抓取"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
        }}
        className="flex-1"
      />
      <Button variant="secondary" isPending={pending} onPress={submit}>
        <Link2 className="size-4" />
        抓取
      </Button>
    </div>
  );
}
