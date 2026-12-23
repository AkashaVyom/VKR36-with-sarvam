"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, type ActiveWorkspaceContext, type AuthUser } from "@/lib/api/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  workspace: ActiveWorkspaceContext | null;
  reloadSession: () => Promise<void>;
  setWorkspace: (ws: ActiveWorkspaceContext | null) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  hasTenantPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  status: "loading",
  user: null,
  workspace: null,
  reloadSession: async () => {},
  setWorkspace: () => {},
  logout: async () => {},
  logoutAll: async () => {},
  hasTenantPermission: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<ActiveWorkspaceContext | null>(null);

  const reloadSession = useCallback(async () => {
    try {
      const meRes = await authApi.me();
      setUser(meRes.data);
      setStatus("authenticated");
      try {
        const wsRes = await authApi.workspaceContext();
        setWorkspace(wsRes.data.workspace);
      } catch {
        setWorkspace(null);
      }
    } catch {
      setUser(null);
      setWorkspace(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    void reloadSession();
  }, [reloadSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setWorkspace(null);
      setStatus("unauthenticated");
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      setUser(null);
      setWorkspace(null);
      setStatus("unauthenticated");
    }
  }, []);

  const hasTenantPermission = useCallback(
    (perm: string) => {
      return workspace?.permissions.includes(perm) ?? false;
    },
    [workspace]
  );

  return (
    <AuthContext.Provider
      value={{ status, user, workspace, reloadSession, setWorkspace, logout, logoutAll, hasTenantPermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

