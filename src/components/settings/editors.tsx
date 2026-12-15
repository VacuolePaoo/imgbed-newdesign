"use client";

import { Button, Chip, Input, TextField, toast } from "@heroui/react";
import { Plus, X } from "lucide-react";
import { useState } from "react";

/** 标签列表编辑器：输入 + 添加按钮 + 可移除 Chip，支持回车与预设快捷添加 */
export function ChipListEditor({
  values,
  onChange,
  placeholder,
  max,
  validate,
  quickAdd,
  addLabel = "添加",
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  max?: number;
  validate?: (v: string) => string | null;
  quickAdd?: { label: string; items: string[] }[];
  addLabel?: string;
}) {
  const [input, setInput] = useState("");

  function add(raw: string) {
    const v = raw.trim();
    if (!v) return;
    if (max && values.length >= max) {
      toast.warning(`最多允许 ${max} 项`);
      return;
    }
    const err = validate?.(v);
    if (err) {
      toast.warning(err);
      return;
    }
    if (values.includes(v)) {
      toast.info("该项已存在");
      return;
    }
    onChange([...values, v]);
    setInput("");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <TextField
          value={input}
          onChange={setInput}
          className="flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(input);
            }
          }}
        >
          <Input placeholder={placeholder} />
        </TextField>
        <Button variant="secondary" onPress={() => add(input)}>
          <Plus className="size-4" />
          {addLabel}
        </Button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <Chip key={v} variant="secondary" size="sm">
              <span className="flex items-center gap-1">
                {v}
                <button
                  type="button"
                  aria-label={`移除 ${v}`}
                  className="text-muted hover:text-danger"
                  onClick={() => onChange(values.filter((x) => x !== v))}
                >
                  <X className="size-3" />
                </button>
              </span>
            </Chip>
          ))}
        </div>
      )}
      {quickAdd && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">快捷添加：</span>
          {quickAdd.map((g) => (
            <button
              key={g.label}
              type="button"
              className="rounded-md border border-border px-1.5 py-0.5 text-xs text-muted transition-colors hover:text-foreground"
              onClick={() => {
                const next = [...values];
                for (const item of g.items) if (!next.includes(item)) next.push(item);
                onChange(next);
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** 键值对编辑器：params 行（key / value + 移除），底部添加 */
export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = "参数名",
  valuePlaceholder = "参数值",
}: {
  rows: { key: string; value: string }[];
  onChange: (v: { key: string; value: string }[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <TextField value={row.key} onChange={(v) => onChange(rows.map((r, j) => (j === i ? { ...r, key: v } : r)))} className="flex-1">
            <Input placeholder={keyPlaceholder} />
          </TextField>
          <TextField
            value={row.value}
            onChange={(v) => onChange(rows.map((r, j) => (j === i ? { ...r, value: v } : r)))}
            className="flex-1"
          >
            <Input placeholder={valuePlaceholder} />
          </TextField>
          <Button isIconOnly variant="ghost" size="sm" aria-label="移除此行" onPress={() => onChange(rows.filter((_, j) => j !== i))}>
            <X className="size-4" />
          </Button>
        </div>
      ))}
      <div>
        <Button variant="secondary" size="sm" onPress={() => onChange([...rows, { key: "", value: "" }])}>
          <Plus className="size-4" />
          添加参数
        </Button>
      </div>
    </div>
  );
}
