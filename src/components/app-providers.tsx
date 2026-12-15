"use client";

import { ToastProvider } from "@heroui/react";
import { I18nProvider } from "@/lib/i18n";
import { SessionProvider } from "@/hooks/use-session";
import { SiteProvider } from "@/hooks/use-site";

/**
 * 应用级 Provider 聚合：站点配置、会话状态、多语言、全局 Toast
 * HeroUI v3 不需要通用 Provider，但 Toast 需要一个 Provider 来渲染队列
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SiteProvider>
      <SessionProvider>
        <I18nProvider>
          {children}
          <ToastProvider placement="bottom end" />
        </I18nProvider>
      </SessionProvider>
    </SiteProvider>
  );
}
