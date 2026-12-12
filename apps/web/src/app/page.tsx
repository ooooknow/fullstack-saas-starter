"use client";

import { Badge, Button, Card, LocaleSwitcher, ThemeSwitcher, useTheme } from "@starter/ui";
import Link from "next/link";
import { LOCALE_OPTIONS, useI18n } from "../providers/LocaleProvider";

export default function HomePage() {
  const { locale, setLocale, t } = useI18n();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-8 md:px-8">
      <header className="flex items-center justify-between gap-2 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-ink">{t("app.title")}</span>
          <Badge variant="info">{t("app.platformBadge")}</Badge>
        </div>
        <div className="flex items-center gap-2">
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
          <Link href="/login">
            <Button variant="ghost" size="sm">
              {t("auth.login")}
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">{t("auth.register")}</Button>
          </Link>
        </div>
      </header>

      <section className="my-12 grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t("app.tagline")}</h1>
          <p className="text-sm text-ink-muted">{t("app.subtitle")}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard">
              <Button size="sm">{t("home.enterDashboard")}</Button>
            </Link>
            <Link href="/login">
              <Button variant="secondary" size="sm">
                {t("home.demoLogin")}
              </Button>
            </Link>
          </div>
        </Card>
        <Card>
          <h2 className="text-base font-semibold text-ink">{t("home.stackTitle")}</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-muted">
            <li>• {t("home.stackItem1")}</li>
            <li>• {t("home.stackItem2")}</li>
            <li>• {t("home.stackItem3")}</li>
            <li>• {t("home.stackItem4")}</li>
          </ul>
        </Card>
      </section>

      <footer className="border-t border-line pt-4 text-center text-xs text-ink-subtle">
        {t("app.footer")}
      </footer>
    </main>
  );
}
