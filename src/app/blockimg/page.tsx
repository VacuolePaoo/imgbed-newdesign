"use client";

import { Button, Link } from "@heroui/react";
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
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted">
          <Upload className="size-3.5" />
          图片上传
        </Link>
        <span className="text-separator">|</span>
        <Button size="sm" variant="ghost" className="text-muted" onPress={() => window.location.reload()}>
          <RefreshCw className="size-3.5" />
          刷新页面
        </Button>
      </div>
    </main>
  );
}
