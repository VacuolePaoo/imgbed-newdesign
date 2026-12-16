"use client";

import { Button, InputGroup, Label, TextField, toast } from "@heroui/react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useState } from "react";

/** 密钥输入框：可切换明文；仅明文状态下允许复制 */
export function SecretField({
  label,
  value,
  onChange,
  placeholder,
  className,
  isDisabled,
  autoComplete = "new-password",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  isDisabled?: boolean;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!visible || !value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("已复制");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.danger("复制失败");
    }
  }

  return (
    <TextField value={value} onChange={onChange} type={visible ? "text" : "password"} className={className} isDisabled={isDisabled}>
      <Label>{label}</Label>
      <InputGroup>
        <InputGroup.Input
          placeholder={placeholder}
          autoComplete={autoComplete}
          spellCheck={false}
          className={visible ? undefined : "select-none"}
          onCopy={(e) => {
            if (!visible) {
              e.preventDefault();
              toast.warning("请先显示明文后再复制");
            }
          }}
          onCut={(e) => {
            if (!visible) e.preventDefault();
          }}
          onContextMenu={(e) => {
            if (!visible) e.preventDefault();
          }}
        />
        <InputGroup.Suffix className="flex items-center gap-0.5 pr-1">
          {visible && (
            <Button
              type="button"
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label={copied ? "已复制" : "复制"}
              isDisabled={!value}
              onPress={() => void copy()}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </Button>
          )}
          <Button
            type="button"
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={visible ? "隐藏内容" : "显示内容"}
            onPress={() => setVisible((v) => !v)}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </Button>
        </InputGroup.Suffix>
      </InputGroup>
    </TextField>
  );
}