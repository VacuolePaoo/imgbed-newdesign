"use client";

import { Button } from "@heroui/react";
import { Ban, Home, ArrowLeft, RefreshCw, Upload } from "lucide-react";

export default function BlockImagePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-4 text-center">
      <span className="relative">
        <Ban className="size-16 text-danger" />
      </span>
      <h1 className="text-2xl font-semibold">图片访问被禁止</h1>
      <p className="max-w-sm text-sm text-muted">
        抱歉，当前图片已被禁止访问。
        <br />
        <i>Sorry, current image is prohibited from being accessed.</i>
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
      <div className="mt-2 flex flex-wrap justify-center gap-2 text-sm">
        <a href="/" className="text-muted hover:text-foreground">
          <Upload className="mr-1 inline size-3.5" />
          图片上传
        </a>
        <span className="text-separator">|</span>
        <button type="button" className="text-muted hover:text-foreground" onClick={() => window.location.reload()}>
          <RefreshCw className="mr-1 inline size-3.5" />
          刷新页面
        </button>
      </div>
    </main>
  );
}
