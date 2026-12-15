"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SessionState } from "@/types/api";

interface SessionContextValue {
  state: SessionState | null;
  loading: boolean;
  isAdmin: boolean;
  isUser: boolean;
  refresh: () => Promise<void>;
  loginAdmin: (u: string, p: string) => Promise<void>;
  loginUser: (code: string) => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setState(await api.session());
    } catch {
      setState({ valid: false, adminRequired: true, userRequired: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loginAdmin = useCallback(async (u: string, p: string) => {
    await api.adminLogin(u, p);
    await refresh();
  }, [refresh]);

  const loginUser = useCallback(async (code: string) => {
    await api.userLogin(code);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
    }
    await refresh();
  }, [refresh]);

  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      loading,
      // 与后端 checkAdmin 一致：未配置管理员时所有人视为管理员
      isAdmin: !!state && (!state.adminRequired || (state.valid && state.authType === "admin")),
      isUser: !!state && (!state.userRequired || state.valid),
      refresh,
      loginAdmin,
      loginUser,
      logout,
    }),
    [state, loading, refresh, loginAdmin, loginUser, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession 必须在 SessionProvider 内使用");
  return ctx;
}
