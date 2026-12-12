"use client";

import { RegisterInputSchema } from "@starter/contract";
import {
  Button,
  Card,
  FormField,
  Input,
  LocaleSwitcher,
  ThemeSwitcher,
  useTheme,
  useToast,
} from "@starter/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { getErrorMessage } from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";
import { LOCALE_OPTIONS, useI18n } from "../../providers/LocaleProvider";

export default function RegisterPage() {
  const { register } = useAuth();
  const { pushToast } = useToast();
  const { locale, setLocale, t } = useI18n();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const router = useRouter();

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    nickname?: string;
    email?: string;
    password?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = RegisterInputSchema.safeParse({
      email,
      password,
      nickname: nickname.trim() || undefined,
    });
    if (!parsed.success) {
      const nextErrors: { nickname?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = t("auth.invalidEmail");
        if (issue.path[0] === "password") nextErrors.password = t("auth.invalidPasswordRange");
        if (issue.path[0] === "nickname") nextErrors.nickname = t("auth.invalidNickname");
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
      pushToast({ title: t("auth.registerSuccess"), variant: "success" });
      router.replace("/dashboard");
    } catch (error) {
      setSubmitError(getErrorMessage(error, t("auth.registerFailed")));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md space-y-6 p-6">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="text-xs font-medium text-ink-muted hover:text-ink">
              {t("common.backHome")}
            </Link>
            <div className="flex items-center gap-1.5">
              <ThemeSwitcher
                mode={themeMode}
                onChange={setThemeMode}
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
          <h1 className="text-xl font-bold tracking-tight text-ink">{t("auth.registerTitle")}</h1>
          <p className="text-xs text-ink-muted">{t("auth.registerSubtitle")}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField
            label={t("auth.nicknameLabel")}
            htmlFor="reg-nickname"
            hint={t("auth.nicknameHint")}
            error={fieldErrors.nickname}
          >
            <Input
              id="reg-nickname"
              type="text"
              placeholder={t("auth.nicknamePlaceholder")}
              value={nickname}
              hasError={Boolean(fieldErrors.nickname)}
              onChange={(e) => setNickname(e.target.value)}
            />
          </FormField>

          <FormField
            label={t("auth.emailLabel")}
            htmlFor="reg-email"
            required
            error={fieldErrors.email}
          >
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              hasError={Boolean(fieldErrors.email)}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField
            label={t("auth.passwordLabel")}
            htmlFor="reg-password"
            required
            error={fieldErrors.password}
          >
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder={t("auth.passwordPlaceholder")}
              value={password}
              hasError={Boolean(fieldErrors.password)}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          {submitError ? (
            <p
              role="alert"
              className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-xs text-danger-foreground"
            >
              {submitError}
            </p>
          ) : null}

          <Button type="submit" loading={submitting} className="w-full">
            {t("auth.registerSubmit")}
          </Button>
        </form>

        <div className="border-t border-line pt-4 text-xs text-ink-muted">
          {t("auth.hasAccount")}{" "}
          <Link href="/login" className="font-medium text-ink underline">
            {t("auth.goLogin")}
          </Link>
        </div>
      </Card>
    </main>
  );
}
