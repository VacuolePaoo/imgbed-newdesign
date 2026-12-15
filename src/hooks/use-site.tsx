"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { UserConfig } from "@/types/api";

interface SiteContextValue {
  config: UserConfig | null;
  loading: boolean;
  /** 浏览器标题（siteTitle） */
  title: string;
  /** 站点署名（ownerName > siteTitle），用于页脚、登录页与品牌区 */
  ownerName: string;
  /** 品牌图：logoUrl 优先，其次 siteIcon；都没有时为空串（由调用方决定占位） */
  logo: string;
  /** Logo 跳转链接（logoLink，未配置时为空） */
  logoLink: string;
  refresh: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | null>(null);

const FALLBACK_TITLE = "ImgBed";

function ensureLink(rel: string): HTMLLinkElement {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  return link;
}

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setConfig(await api.userConfig());
    } catch {
      setConfig({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** 同步 document.title / favicon：站点图标与 Logo 都要真正生效 */
  useEffect(() => {
    if (!config) return;
    const title = config.siteTitle || config.ownerName || FALLBACK_TITLE;
    document.title = title;
    const icon = config.siteIcon || config.logoUrl;
    if (icon) {
      ensureLink("icon").href = icon;
      ensureLink("apple-touch-icon").href = icon;
    }
  }, [config]);

  const value = useMemo<SiteContextValue>(() => {
    const title = config?.siteTitle || FALLBACK_TITLE;
    return {
      config,
      loading,
      title,
      ownerName: config?.ownerName || title,
      logo: config?.logoUrl || config?.siteIcon || "",
      logoLink: config?.logoLink || "",
      refresh: load,
    };
  }, [config, loading, load]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite 必须在 SiteProvider 内使用");
  return ctx;
}