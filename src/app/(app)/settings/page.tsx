"use client";

import { Spinner, Tabs, type Key } from "@heroui/react";
import { CloudUpload, Gauge, Globe, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, SiteHeader } from "@/components/shell";
import { AISettingsTab } from "@/components/settings/ai-tab";
import { OthersSettingsTab } from "@/components/settings/others-tab";
import { PageSettingsTab } from "@/components/settings/page-tab";
import { SecuritySettingsTab } from "@/components/settings/security-tab";
import { StatusSettingsTab } from "@/components/settings/status-tab";
import { UploadSettingsTab } from "@/components/settings/upload-tab";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/lib/i18n";

const TABS = [
  { key: "status", labelKey: "settings.status", icon: Gauge },
  { key: "upload", labelKey: "settings.upload", icon: CloudUpload },
  { key: "security", labelKey: "settings.security", icon: ShieldCheck },
  { key: "page", labelKey: "settings.page", icon: Globe },
  { key: "ai", labelKey: "settings.ai", icon: Sparkles },
  { key: "others", labelKey: "settings.others", icon: Settings2 },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const KEYS = TABS.map((t) => t.key) as readonly string[];

function readHash(): TabKey {
  if (typeof window === "undefined") return "status";
  const hash = window.location.hash.replace(/^#/, "");
  return (KEYS.includes(hash) ? hash : "status") as TabKey;
}

export default function SettingsPage() {
  const { isAdmin, loading } = useSession();
  const { t } = useI18n();
  const [tab, setTab] = useState<TabKey>("status");
  const [vertical, setVertical] = useState(false);

  useEffect(() => {
    if (!loading && !isAdmin) window.location.href = "/login";
  }, [isAdmin, loading]);

  useEffect(() => {
    setTab(readHash());
    const onHash = () => setTab(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setVertical(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const onSelect = useCallback((key: Key) => {
    const next = String(key) as TabKey;
    setTab(next);
    if (window.location.hash !== `#${next}`) {
      history.replaceState(null, "", `${window.location.pathname}#${next}`);
    }
  }, []);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-[60vh] items-center justify-center">
          <Spinner size="lg" />
        </main>
      </>
    );
  }

  if (!isAdmin) return null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <PageHeader title={t("settings.title")} description={t("settings.desc")} />

        <Tabs
          orientation={vertical ? "vertical" : "horizontal"}
          selectedKey={tab}
          onSelectionChange={onSelect}
          className="w-full"
        >
          <Tabs.ListContainer className={vertical ? "w-56 shrink-0 self-start" : "w-full max-w-full"}>
            <Tabs.List aria-label="设置分组">
              {TABS.map((item) => {
                const Icon = item.icon;
                return (
                  <Tabs.Tab key={item.key} id={item.key}>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <Icon className="size-4" />
                      {t(item.labelKey)}
                    </span>
                    <Tabs.Indicator />
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="status" className="min-w-0">
            <StatusSettingsTab />
          </Tabs.Panel>
          <Tabs.Panel id="upload" className="min-w-0">
            <UploadSettingsTab />
          </Tabs.Panel>
          <Tabs.Panel id="security" className="min-w-0">
            <SecuritySettingsTab />
          </Tabs.Panel>
          <Tabs.Panel id="page" className="min-w-0">
            <PageSettingsTab />
          </Tabs.Panel>
          <Tabs.Panel id="ai" className="min-w-0">
            <AISettingsTab />
          </Tabs.Panel>
          <Tabs.Panel id="others" className="min-w-0">
            <OthersSettingsTab />
          </Tabs.Panel>
        </Tabs>
      </main>
    </>
  );
}