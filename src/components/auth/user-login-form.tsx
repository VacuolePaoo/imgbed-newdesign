"use client";

import { Button, Input, Label, TextField, toast } from "@heroui/react";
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
        登录后上传
      </Button>
    </form>
  );
}