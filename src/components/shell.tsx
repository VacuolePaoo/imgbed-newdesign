"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Chip, Dropdown, Tooltip } from "@heroui/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { CloudUpload, Files, LogOut, Moon, Settings, Sun, SunMoon } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";

const NAV = [
  { href: "/", label: "上传", icon: CloudUpload, match: (p: string) => p === "/" },
  { href: "/dashboard", label: "文件", icon: Files, match: (p: string) => p.startsWith("/dashboard") },
  { href: "/settings", label: "设置", icon: Settings, match: (p: string) => p.startsWith("/settings") },
];

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const label = theme === "system" ? "跟随系统" : theme === "light" ? "浅色" : "深色";

  return (
    <Tooltip>
      <Tooltip.Trigger>
        <Button
          isIconOnly
          variant="ghost"
          aria-label="切换主题"
          onPress={() => setTheme(next)}
          className="text-muted hover:text-foreground"
        >
          {!mounted ? <SunMoon className="size-4" /> : resolvedTheme === "dark" ? <Moon className="size-4" /> : theme === "system" ? <SunMoon className="size-4" /> : <Sun className="size-4" />}
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Content>主题：{label}</Tooltip.Content>
    </Tooltip>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, logout } = useSession();
  const { title, config } = useSite();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          {config?.siteIcon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.siteIcon} alt="" className="size-7 rounded-lg object-contain" />
          ) : (
            <span className="flex size-7 items-center justify-center rounded-lg bg-accent text-accent-foreground text-sm font-bold">
              {title.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="hidden sm:inline">{title}</span>
        </Link>

        <nav className="ml-4 flex items-center gap-1">
          {NAV.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  active ? "bg-surface text-foreground font-medium" : "text-muted hover:text-foreground hover:bg-surface/60"
                }`}
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          {isAdmin && <Chip variant="secondary" size="sm" color="accent">管理员</Chip>}
          <ThemeToggle />
          {isAdmin && (
            <Dropdown>
              <Button isIconOnly variant="ghost" aria-label="账户菜单">
                <LogOut className="size-4" />
              </Button>
              <Dropdown.Popover>
                <Dropdown.Menu
                  onAction={() => {
                    void logout().then(() => router.push("/"));
                  }}
                >
                  <Dropdown.Item id="logout" textValue="退出登录" className="text-danger">
                    <LogOut className="size-4" />
                    退出登录
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          )}
        </div>
      </div>
    </header>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
