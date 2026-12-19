"use client";

import type {
  AuthSessionResponse,
  LoginInput,
  MeResponse,
  RegisterInput,
  UserProfile,
} from "@app/contract";
import { Skeleton } from "@app/ui";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiClient, setAccessToken, subscribeUnauthorized } from "../lib/api";

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PUBLIC_PATHS = new Set(["/", "/login", "/register"]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(() => !PUBLIC_PATHS.has(pathname));

  const refreshMe = useCallback(async () => {
    try {
      const res = await apiClient.request<MeResponse>("/api/v1/auth/me");
      setUser(res.user);
      return res.user;
    } catch {
      setUser(null);
      setAccessToken(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!PUBLIC_PATHS.has(pathname) && !user) {
      setIsLoading(true);
      void refreshMe();
    } else if (PUBLIC_PATHS.has(pathname)) {
      setIsLoading(false);
    }
  }, [pathname, user, refreshMe]);

  useEffect(() => {
    return subscribeUnauthorized(() => {
      setUser(null);
      queryClient.clear();
    });
  }, [queryClient]);

  const login = useCallback(
    async (input: LoginInput) => {
      const session = await apiClient.request<AuthSessionResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
        skipAuthRefresh: true,
      });
      setAccessToken(session.tokens.accessToken);
      setUser(session.user);
      queryClient.clear();
      return session.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const session = await apiClient.request<AuthSessionResponse>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
        skipAuthRefresh: true,
      });
      setAccessToken(session.tokens.accessToken);
      setUser(session.user);
      queryClient.clear();
      return session.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.request("/api/v1/auth/logout", {
        method: "POST",
        body: JSON.stringify({}),
        skipAuthRefresh: true,
      });
    } catch {
      // ensure local cleanup regardless of network failure
    } finally {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, refreshMe }),
    [user, isLoading, login, register, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return <>{children}</>;
}
