"use client";

import { Link, Spinner } from "@heroui/react";
import { useEffect } from "react";

/** 旧版 /adminLogin 入口兼容：登录页已合并到 /login */
export default function AdminLoginCompatPage() {
  useEffect(() => {
    const next = new URLSearchParams(window.location.search).toString();
    window.location.replace(`/login${next ? `?${next}` : ""}`);
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm text-muted">
        正在跳转到登录页…如果没有自动跳转，请<Link href="/login" className="font-medium">点此进入</Link>
      </p>
    </main>
  );
}