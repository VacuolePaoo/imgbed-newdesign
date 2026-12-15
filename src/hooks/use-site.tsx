"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { UserConfig } from "@/types/api";

interface SiteContextValue {
  config: UserConfig | null;
  loading: boolean;
  title: string;
  refresh: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | null>(null);

const FALLBACK_TITLE = "ImgBed";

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

  /** 同步到 document.title / favicon，并广播给其它标签页 */
  useEffect(() => {
    if (!config) return;
    const title = config.siteTitle || FALLBACK_TITLE;
    document.title = title;
    if (config.siteIcon) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = config.siteIcon;
    }
  }, [config]);

  const value = useMemo<SiteContextValue>(
    () => ({
      config,
      loading,
      title: config?.siteTitle || FALLBACK_TITLE,
      refresh: load,
    }),
    [config, loading, load],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite 必须在 SiteProvider 内使用");
  return ctx;
}
