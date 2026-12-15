"use client";

import { Button, Input, Label, TextField, toast } from "@heroui/react";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/hooks/use-session";
import { ApiError } from "@/lib/api";

export function AdminLoginForm() {
  const { loginAdmin } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    try {
      await loginAdmin(username, password);
      toast.success("已登录管理后台");
      window.location.href = "/dashboard";
    } catch (e) {
      toast.danger(e instanceof ApiError && e.status === 401 ? "用户名或密码错误" : "登录失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6 shadow-surface">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h1 className="text-lg font-semibold">管理员登录</h1>
          <p className="text-sm text-muted">管理文件、系统设置与访问控制</p>
        </div>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TextField value={username} onChange={setUsername} isRequired autoFocus>
          <Label>用户名</Label>
          <Input placeholder="admin" autoComplete="username" />
        </TextField>
        <TextField value={password} onChange={setPassword} isRequired type="password">
          <Label>密码</Label>
          <Input placeholder="••••••••" autoComplete="current-password" />
        </TextField>
        <Button type="submit" variant="primary" isPending={pending} className="mt-1 w-full">
          登录
        </Button>
      </form>
    </section>
  );
}
