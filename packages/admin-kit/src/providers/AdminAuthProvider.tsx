import { HttpRequestError } from "@app/api-client";
import type {
  AuthSessionResponse,
  LoginInput,
  MeResponse,
  MfaStatusResponse,
  MfaVerifyResponse,
  UserProfile,
} from "@app/contract";
import { Button, FormField, Input, Modal } from "@app/ui";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiClient, getErrorMessage, setAccessToken, subscribeUnauthorized } from "../lib/api";
import { useI18n } from "./I18nProvider";

export type AdminAuthStatus = "checking" | "anonymous" | "mfa" | "authenticated";
/** 登录结果：forbidden 表示账号合法但非管理员，登录态已被主动吊销 */
export type AdminLoginResult = "ok" | "mfa_required" | "forbidden";

export class MfaStepUpCancelledError extends Error {
  constructor() {
    super("MFA step-up cancelled");
    this.name = "MfaStepUpCancelledError";
  }
}

export function isMfaStepUpCancelled(error: unknown): boolean {
  return error instanceof MfaStepUpCancelledError;
}

interface AdminAuthContextValue {
  status: AdminAuthStatus;
  user: UserProfile | null;
  forbidden: boolean;
  login: (input: LoginInput) => Promise<AdminLoginResult>;
  verifyMfa: (code: string) => Promise<void>;
  logout: () => Promise<void>;
  /** 敏感写操作包装：命中 MFA_REQUIRED 时弹出验证框，并在验证成功后重试一次 */
  runWithMfaStepUp: <T>(action: () => Promise<T>) => Promise<T>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

/**
 * 运营后台专属 AuthProvider：
 * - 启动时用 HttpOnly Cookie 探测 /auth/me，仅 ADMIN 角色可进入控制台；
 * - 非管理员登录成功也会立即调用 logout 吊销会话并展示无权限提示；
 * - 登录态过期（任意接口 401）自动回落到登录页。
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<AdminAuthStatus>("checking");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpCode, setStepUpCode] = useState("");
  const [stepUpError, setStepUpError] = useState<string | null>(null);
  const [stepUpBusy, setStepUpBusy] = useState(false);
  const stepUpWaiterRef = useRef<{
    resolve: () => void;
    reject: (error: unknown) => void;
  } | null>(null);

  const logout = useCallback(async () => {
    try {
      await apiClient.request("/api/v1/auth/logout", {
        method: "POST",
        body: JSON.stringify({}),
        skipAuthRefresh: true,
      });
    } catch {
      // 忽略网络错误，本地会话必须无条件清理
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiClient.request<MeResponse>("/api/v1/auth/me").then(
      async (res) => {
        if (cancelled) return;
        if (res.user.role === "ADMIN") {
          setUser(res.user);
          setForbidden(false);
          const mfa = await apiClient
            .request<MfaStatusResponse>("/api/v1/auth/mfa/status")
            .catch(() => null);
          if (cancelled) return;
          if (mfa?.enabled && !mfa.recentlyVerified) {
            setStatus("mfa");
          } else {
            setStatus("authenticated");
          }
        } else {
          setForbidden(true);
          setStatus("anonymous");
        }
      },
      () => {
        if (cancelled) return;
        setAccessToken(null);
        setStatus("anonymous");
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return subscribeUnauthorized(() => {
      setUser(null);
      setStatus("anonymous");
    });
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<AdminLoginResult> => {
    const session = await apiClient.request<AuthSessionResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
      skipAuthRefresh: true,
    });
    setAccessToken(session.tokens.accessToken);

    if (session.user.role !== "ADMIN") {
      try {
        await apiClient.request("/api/v1/auth/logout", {
          method: "POST",
          body: JSON.stringify({}),
          skipAuthRefresh: true,
        });
      } catch {
        // 吊销失败也必须阻断后台进入
      }
      setAccessToken(null);
      setUser(null);
      setForbidden(true);
      setStatus("anonymous");
      return "forbidden";
    }

    if (session.mfaRequired) {
      setForbidden(false);
      setUser(session.user);
      setStatus("mfa");
      return "mfa_required";
    }

    setForbidden(false);
    setUser(session.user);
    setStatus("authenticated");
    return "ok";
  }, []);

  const verifyMfa = useCallback(async (code: string) => {
    const session = await apiClient.request<MfaVerifyResponse>("/api/v1/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ code }),
      skipAuthRefresh: true,
    });
    setAccessToken(session.tokens.accessToken);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const runWithMfaStepUp = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (error) {
      if (!(error instanceof HttpRequestError) || error.code !== "MFA_REQUIRED") throw error;
      if (stepUpWaiterRef.current) throw error;
      await new Promise<void>((resolve, reject) => {
        stepUpWaiterRef.current = { resolve, reject };
        setStepUpOpen(true);
      }).finally(() => {
        stepUpWaiterRef.current = null;
      });
      return action();
    }
  }, []);

  async function verifyStepUp() {
    if (!stepUpWaiterRef.current) return;
    setStepUpBusy(true);
    setStepUpError(null);
    try {
      const session = await apiClient.request<MfaVerifyResponse>("/api/v1/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code: stepUpCode.trim() }),
        skipAuthRefresh: true,
      });
      setAccessToken(session.tokens.accessToken);
      setUser(session.user);
      setStepUpOpen(false);
      setStepUpCode("");
      stepUpWaiterRef.current.resolve();
    } catch (error) {
      setStepUpError(getErrorMessage(error, t("error.INVALID_MFA_CODE"), t));
    } finally {
      setStepUpBusy(false);
    }
  }

  function cancelStepUp() {
    const waiter = stepUpWaiterRef.current;
    setStepUpOpen(false);
    setStepUpCode("");
    setStepUpError(null);
    waiter?.reject(new MfaStepUpCancelledError());
  }

  const value = useMemo(
    () => ({ status, user, forbidden, login, verifyMfa, logout, runWithMfaStepUp }),
    [status, user, forbidden, login, verifyMfa, logout, runWithMfaStepUp],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
      <Modal
        open={stepUpOpen}
        onClose={cancelStepUp}
        title={t("adminMfa.title")}
        closeLabel={t("common.closeDialog")}
        description={t("adminMfa.stepUpDesc")}
        maxWidthClassName="max-w-md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={cancelStepUp} disabled={stepUpBusy}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={stepUpBusy} onClick={() => void verifyStepUp()}>
              {t("adminMfa.continue")}
            </Button>
          </>
        }
      >
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void verifyStepUp();
          }}
        >
          <FormField
            label={t("adminSettings.mfaCode")}
            htmlFor="admin-stepup-code"
            required
            error={stepUpError ?? undefined}
          >
            <Input
              id="admin-stepup-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={stepUpCode}
              hasError={Boolean(stepUpError)}
              onChange={(event) => setStepUpCode(event.target.value)}
            />
          </FormField>
        </form>
      </Modal>
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used within AdminAuthProvider");
  return ctx;
}
