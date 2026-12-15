"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Dropdown, Tooltip } from "@heroui/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  Check,
  CloudUpload,
  Files,
  Images,
  Languages,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";
import { useI18n, type Locale } from "@/lib/i18n";

const NAV = [
  { href: "/", labelKey: "nav.upload", match: (p: string) => p === "/", adminOnly: false },
  { href: "/browse", labelKey: "nav.browse", match: (p: string) => p.startsWith("/browse"), adminOnly: false },
  { href: "/dashboard", labelKey: "nav.files", match: (p: string) => p.startsWith("/dashboard"), adminOnly: true },
  { href: "/customerConfig", labelKey: "nav.visitors", match: (p: string) => p.startsWith("/customerConfig"), adminOnly: true },
  { href: "/settings", labelKey: "nav.settings", match: (p: string) => p.startsWith("/settings"), adminOnly: true },
];

/** 站点未配置 Logo / 图标时的默认品牌标（取景器形状，而非字母占位） */
function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" className="size-7 shrink-0 text-accent" aria-hidden fill="none">
      <path d="M7 11V8.5A1.5 1.5 0 0 1 8.5 7H11M17 7h2.5A1.5 1.5 0 0 1 21 8.5V11M21 17v2.5a1.5 1.5 0 0 1-1.5 1.5H17M11 21H8.5A1.5 1.5 0 0 1 7 19.5V17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

const THEMES = [
  { id: "light", labelKey: "theme.light", icon: Sun },
  { id: "dark", labelKey: "theme.dark", icon: Moon },
  { id: "system", labelKey: "theme.system", icon: Monitor },
] as const;

/** 主题选择：HeroUI Dropdown 单选，直接看到三种选项，不再盲切 */
export function ThemeMenu() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const current = (mounted ? theme : "system") || "system";
  const Icon = !mounted ? Monitor : resolvedTheme === "dark" ? Moon : theme === "system" ? Monitor : Sun;

  return (
    <Dropdown>
      <Button isIconOnly variant="ghost" size="sm" aria-label={t("theme.label")} className="text-muted hover:text-foreground">
        <Icon className="size-4" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu selectionMode="single" selectedKeys={[current]} onAction={(key) => setTheme(String(key))}>
          {THEMES.map((item) => {
            const ItemIcon = item.icon;
            return (
              <Dropdown.Item key={item.id} id={item.id} textValue={t(item.labelKey)}>
                <ItemIcon className="size-4" />
                <span className="flex-1">{t(item.labelKey)}</span>
                {current === item.id && <Check className="size-3.5 text-accent" />}
              </Dropdown.Item>
            );
          })}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, logout } = useSession();
  const { ownerName, logo, logoLink } = useSite();
  const { t, locale, setLocale } = useI18n();
  const [loggingOut, setLoggingOut] = useState(false);

  const brand = (
    <>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="size-7 shrink-0 rounded-lg object-contain" />
      ) : (
        <BrandMark />
      )}
      <span className="truncate text-sm font-semibold tracking-tight">{ownerName}</span>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        {logoLink ? (
          <a href={logoLink} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-2.5">
            {brand}
          </a>
        ) : (
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            {brand}
          </Link>
        )}

        <nav className="ml-3 flex items-center gap-1">
          {NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => {
            const active = item.match(pathname);
            const Icon =
              item.href === "/" ? CloudUpload : item.href === "/browse" ? Images : item.href === "/dashboard" ? Files : item.href === "/customerConfig" ? Users : Settings;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                  active ? "bg-surface font-medium text-foreground" : "text-muted hover:bg-surface/60 hover:text-foreground"
                }`}
              >
                <Icon className="size-4 sm:hidden" />
                <span className="hidden sm:inline">{t(item.labelKey)}</span>
                <span className="sr-only sm:hidden">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {isAdmin && (
            <span className="mr-1 hidden items-center gap-1.5 text-xs text-muted sm:inline-flex" title={t("nav.admin")}>
              <span className="size-1.5 rounded-full bg-success" aria-hidden />
              {t("nav.admin")}
            </span>
          )}

          <Dropdown>
            <Button isIconOnly variant="ghost" size="sm" aria-label={t("nav.language")} className="text-muted hover:text-foreground">
              <Languages className="size-4" />
            </Button>
            <Dropdown.Popover placement="bottom end">
              <Dropdown.Menu selectionMode="single" selectedKeys={[locale]} onAction={(key) => setLocale(String(key) as Locale)}>
                <Dropdown.Item id="zh-CN" textValue="简体中文">
                  <span className="flex-1">简体中文</span>
                  {locale === "zh-CN" && <Check className="size-3.5 text-accent" />}
                </Dropdown.Item>
                <Dropdown.Item id="en-US" textValue="English">
                  <span className="flex-1">English</span>
                  {locale === "en-US" && <Check className="size-3.5 text-accent" />}
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>

          <ThemeMenu />

          {isAdmin ? (
            <Button
              size="sm"
              variant="ghost"
              isPending={loggingOut}
              aria-label={t("nav.logout")}
              className="text-muted hover:text-foreground"
              onPress={() => {
                setLoggingOut(true);
                void logout().finally(() => router.push("/"));
              }}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{t("nav.logout")}</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              className="ml-1"
              onPress={() => router.push("/login")}
            >
              <LogIn className="size-4" />
              {t("nav.login")}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { config, ownerName } = useSite();
  const { t } = useI18n();
  if (config?.disableFooter) return null;
  const link = config?.footerLink || "https://github.com/MarSeventh/CloudFlare-ImgBed";
  return (
    <footer className="mt-auto border-t border-separator">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted">
        <span>
          © {new Date().getFullYear()} {ownerName}
        </span>
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-foreground">
          {t("footer.more")}
          <span aria-hidden>↗</span>
        </a>
      </div>
    </footer>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-surface text-muted">{icon}</div>
      <p className="text-base font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}