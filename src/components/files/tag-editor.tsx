"use client";

import { Button, Chip, Input, Spinner, toast } from "@heroui/react";
import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";

interface Props {
  fileId: string;
  tags: string[];
  onChanged: (tags: string[]) => void;
}

/** 文件标签编辑：查看/添加/删除，带自动补全 */
export function TagEditor({ fileId, tags, onChanged }: Props) {
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!input.trim()) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(() => {
      void api
        .autocompleteTags(input.trim(), 10)
        .then((r) => setSuggestions((r.tags || []).filter((t) => !tags.includes(t))))
        .catch(() => setSuggestions([]));
    }, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  async function mutate(action: "add" | "remove", tag: string) {
    setBusy(true);
    try {
      const r = await api.setFileTags(fileId, action, [tag]);
      onChanged(r.tags || []);
      if (action === "add") setInput("");
    } catch (e) {
      toast.danger(e instanceof ApiError ? e.message : "标签操作失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.length === 0 && <span className="text-sm text-muted">暂无标签</span>}
        {tags.map((t) => (
          <Chip key={t} size="sm" variant="soft" color="accent">
            {t}
            <button
              type="button"
              aria-label={`移除标签 ${t}`}
              className="ml-1 opacity-70 hover:opacity-100"
              onClick={() => void mutate("remove", t)}
              disabled={busy}
            >
              <X className="size-3" />
            </button>
          </Chip>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          aria-label="添加标签"
          placeholder="输入标签后回车"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && input.trim()) {
              e.preventDefault();
              void mutate("add", input.trim());
            }
          }}
          className="flex-1"
        />
        <Button
          size="sm"
          variant="secondary"
          aria-label="添加标签"
          isDisabled={!input.trim() || busy}
          onPress={() => input.trim() && void mutate("add", input.trim())}
        >
          {busy ? <Spinner className="size-4" /> : <Plus className="size-4" />}
        </Button>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {suggestions.slice(0, 8).map((s) => (
            <button
              key={s}
              type="button"
              className="rounded-full bg-surface-secondary px-2 py-0.5 text-xs text-muted hover:text-foreground"
              onClick={() => void mutate("add", s)}
              disabled={busy}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
