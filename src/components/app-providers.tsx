"use client";

import { ToastProvider } from "@heroui/react";
import { SessionProvider } from "@/hooks/use-session";
import { SiteProvider } from "@/hooks/use-site";

/**
 * 应用级 Provider 聚合：站点配置、会话状态、全局 Toast
 * HeroUI v3 不需要通用 Provider，但 Toast 需要一个 Provider 来渲染队列
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SiteProvider>
      <SessionProvider>
        {children}
        <ToastProvider placement="bottom end" />
      </SessionProvider>
    </SiteProvider>
  );
}
