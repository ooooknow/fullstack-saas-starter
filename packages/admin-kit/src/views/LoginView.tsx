import { LoginInputSchema } from "@app/contract";
import { Button, Card, FormField, Input, LocaleSwitcher, ThemeSwitcher, useTheme } from "@app/ui";
import { type FormEvent, useState } from "react";
import { getErrorMessage } from "../lib/api";
import { useAdminAuth } from "../providers/AdminAuthProvider";
import { LOCALE_OPTIONS, useI18n } from "../providers/I18nProvider";

/**
 * 管理员登录页：先过 Zod 契约校验，再走后台专属 AuthProvider。
 * 普通账号即使密码正确也会被吊销会话并展示“无后台权限”提示。
 */
export function LoginView() {
  const { t, locale, setLocale } = useI18n();
  const { mode, setMode } = useTheme();
  const { login, verifyMfa, forbidden, status, logout } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaSubmitting, setMfaSubmitting] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = LoginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = t("auth.invalidEmail");
        if (issue.path[0] === "password") nextErrors.password = t("auth.invalidPasswordMin");
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(parsed.data);
      if (result === "forbidden") setSubmitError(t("adminLogin.forbidden"));
    } catch (error) {
      setSubmitError(getErrorMessage(error, t("auth.loginFailed"), t));
    } finally {
      setSubmitting(false);
    }
  }

  const errorMessage = forbidden && !submitError ? t("adminLogin.forbidden") : submitError;

  async function handleVerifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMfaError(null);
    setMfaSubmitting(true);
    try {
      await verifyMfa(mfaCode.trim());
    } catch (error) {
      setMfaError(getErrorMessage(error, t("error.INVALID_MFA_CODE"), t));
    } finally {
      setMfaSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 text-ink">
      <Card className="w-full max-w-md space-y-6 p-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
              {t("admin.badge")}
            </span>
            <div className="flex items-center gap-1.5">
              <ThemeSwitcher
                mode={mode}
                onChange={setMode}
                labels={{
                  light: t("theme.light"),
                  dark: t("theme.dark"),
                  system: t("theme.system"),
                  ariaLabel: t("theme.switch"),
                }}
              />
              <LocaleSwitcher
                locale={locale}
                options={LOCALE_OPTIONS}
                onChange={setLocale}
                ariaLabel={t("common.switchLanguage")}
              />
            </div>
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-ink">{t("adminLogin.title")}</h1>
            <p className="text-xs text-ink-subtle">{t("admin.title")}</p>
          </div>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-xs text-danger-foreground"
          >
            {errorMessage}
          </p>
        ) : null}

        {status === "mfa" ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4" noValidate>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">{t("adminMfa.title")}</h2>
              <p className="text-xs text-ink-subtle">{t("adminMfa.desc")}</p>
            </div>
            <FormField label={t("adminSettings.mfaCode")} htmlFor="admin-mfa-code" required>
              <Input
                id="admin-mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value)}
              />
            </FormField>
            {mfaError ? (
              <p role="alert" className="text-xs text-danger-foreground">
                {mfaError}
              </p>
            ) : null}
            <Button type="submit" className="w-full" loading={mfaSubmitting}>
              {t("adminSettings.mfaVerify")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => void logout()}
            >
              {t("adminMfa.backToLogin")}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormField
              label={t("adminLogin.email")}
              htmlFor="admin-email"
              required
              error={fieldErrors.email}
            >
              <Input
                id="admin-email"
                type="email"
                autoComplete="username"
                placeholder={t("auth.emailPlaceholder")}
                value={email}
                hasError={Boolean(fieldErrors.email)}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>

            <FormField
              label={t("adminLogin.password")}
              htmlFor="admin-password"
              required
              error={fieldErrors.password}
            >
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder={t("auth.passwordPlaceholder")}
                value={password}
                hasError={Boolean(fieldErrors.password)}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>

            <Button type="submit" className="w-full" loading={submitting} disabled={submitting}>
              {submitting ? t("adminLogin.loading") : t("adminLogin.submit")}
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
