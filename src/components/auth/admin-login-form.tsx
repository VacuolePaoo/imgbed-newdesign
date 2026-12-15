"use client";

import { Button, Input, Label, TextField, toast } from "@heroui/react";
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
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <TextField value={username} onChange={setUsername} isRequired autoFocus>
        <Label>管理员用户名</Label>
        <Input placeholder="admin" autoComplete="username" />
      </TextField>
      <TextField value={password} onChange={setPassword} isRequired type="password">
        <Label>密码</Label>
        <Input placeholder="••••••••" autoComplete="current-password" />
      </TextField>
      <Button type="submit" variant="primary" isPending={pending} className="mt-1 w-full">
        登录管理后台
      </Button>
    </form>
  );
}