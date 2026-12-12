"use client";

import { DEFAULT_LOCALE, isLocale, type Locale, t } from "@starter/i18n";
import { getThemeInitScript } from "@starter/ui";
import { useEffect, useState } from "react";
import "./globals.css";

const THEME_INIT_SCRIPT = getThemeInitScript("starter:theme");

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const saved = window.localStorage.getItem("starter:locale");
    if (isLocale(saved)) setLocale(saved);
    console.error("[GlobalError]", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang={locale === "zh" ? "zh-CN" : locale} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static inline theme bootstrap to prevent dark-mode FOUC */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-ink antialiased">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface p-6 text-center shadow-xs">
          <h1 className="text-lg font-bold text-ink">{t(locale, "errorPage.title")}</h1>
          <p className="text-xs leading-relaxed text-ink-muted">{t(locale, "errorPage.desc")}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-brand px-4 text-xs font-medium text-brand-foreground transition-colors hover:bg-brand-hover"
            >
              {t(locale, "errorPage.retry")}
            </button>
            <a
              href="/"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-line-strong bg-surface px-4 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              {t(locale, "common.returnHome")}
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
