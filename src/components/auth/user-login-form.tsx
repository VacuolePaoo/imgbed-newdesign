"use client";

import { Button, Input, Label, TextField, toast } from "@heroui/react";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/hooks/use-session";
import { ApiError } from "@/lib/api";

export function UserLoginForm() {
  const { loginUser } = useSession();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    try {
      await loginUser(code);
      toast.success("登录成功");
      window.location.href = "/";
    } catch (e) {
      toast.danger(e instanceof ApiError && e.status === 401 ? "访问码错误" : "登录失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6 shadow-surface">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground">
          <KeyRound className="size-5" />
        </span>
        <div>
          <h1 className="text-lg font-semibold">访问码登录</h1>
          <p className="text-sm text-muted">输入访问码以上传文件</p>
        </div>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TextField value={code} onChange={setCode} isRequired autoFocus>
          <Label>访问码</Label>
          <Input placeholder="请输入访问码" autoComplete="off" />
        </TextField>
        <Button type="submit" variant="primary" isPending={pending} className="mt-1 w-full">
          登录
        </Button>
      </form>
    </section>
  );
}
