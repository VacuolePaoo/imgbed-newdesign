"use client";

import { Card } from "@heroui/react";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { UserLoginForm } from "@/components/auth/user-login-form";
import { SiteFooter, SiteHeader } from "@/components/shell";
import { BackgroundLayer } from "@/components/upload/background-layer";
import { useSession } from "@/hooks/use-session";
import { useSite } from "@/hooks/use-site";

export default function LoginPage() {
  const { state } = useSession();
  const { config, ownerName } = useSite();
  const adminRequired = state?.adminRequired ?? true;
  const userRequired = state?.userRequired ?? false;
  const both = adminRequired && userRequired;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <BackgroundLayer
        value={adminRequired ? config?.adminLoginBkImg || config?.loginBkImg : config?.loginBkImg}
        interval={config?.bkInterval}
        opacity={config?.bkOpacity}
      />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 px-4 py-16">
        <div>
          <p className="text-xs text-muted">{ownerName}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">登录</h1>
        </div>

        {adminRequired && (
          <Card className="p-5">
            {both && (
              <h2 className="mb-3 flex items-center gap-2 text-sm font-medium">
                <ShieldCheck className="size-4 text-accent" /> 管理员
              </h2>
            )}
            <AdminLoginForm />
          </Card>
        )}

        {userRequired && (
          <Card className="p-5">
            {both && <h2 className="mb-3 text-sm font-medium">访客访问码</h2>}
            <UserLoginForm />
          </Card>
        )}

        {!adminRequired && !userRequired && (
          <p className="text-sm text-muted">当前未启用登录验证，可以直接使用全部公开功能。</p>
        )}

        <Link href="/" className="inline-flex items-center gap-1.5 self-start text-sm text-muted hover:text-foreground">
          <span aria-hidden>←</span> 返回上传页
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}