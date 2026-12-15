"use client";

import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { UserLoginForm } from "@/components/auth/user-login-form";
import { useSession } from "@/hooks/use-session";
import { SiteHeader } from "@/components/shell";

export default function LoginPage() {
  const { state } = useSession();
  const adminRequired = state?.adminRequired ?? true;
  const userRequired = state?.userRequired ?? false;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-sm flex-col justify-center gap-6 px-4 py-20">
        {adminRequired && <AdminLoginForm />}
        {userRequired && <UserLoginForm />}
        {!adminRequired && !userRequired && (
          <p className="text-center text-sm text-muted">当前未启用登录验证，可直接访问所有功能。</p>
        )}
      </main>
    </>
  );
}
