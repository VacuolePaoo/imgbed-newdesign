"use client";

import { Button } from "@heroui/react";
import { ShieldCheck, Home, ArrowLeft } from "lucide-react";

export default function WhiteListOnPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-3xl bg-success-soft">
        <ShieldCheck className="size-8 text-success" />
      </span>
      <h1 className="text-2xl font-semibold">白名单模式已启用</h1>
      <p className="max-w-sm text-sm text-muted">
        当前站点开启了白名单模式，仅白名单内的访问者可以上传或访问文件。请在管理面板中调整访问控制设置。
      </p>
      <div className="flex gap-3">
        <Button variant="primary" onPress={() => (window.location.href = "/")}>
          <Home className="size-4" /> 返回首页
        </Button>
        <Button
          variant="secondary"
          onPress={() => {
            window.location.href = document.referrer || "/";
          }}
        >
          <ArrowLeft className="size-4" /> 返回上页
        </Button>
      </div>
    </main>
  );
}
