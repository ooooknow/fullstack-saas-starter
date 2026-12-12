import {
  DEFAULT_LOCALE,
  HTML_LANG_MAP,
  isLocale,
  LOCALE_LABELS,
  type Locale,
  type MessageKey,
  SUPPORTED_LOCALES,
  t,
} from "@starter/i18n";
import {
  Badge,
  Button,
  Card,
  LocaleSwitcher,
  ThemeProvider,
  ThemeSwitcher,
  useTheme,
} from "@starter/ui";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const STORAGE_KEY = "starter:admin:locale";

const LOCALE_OPTIONS = SUPPORTED_LOCALES.map((value) => ({
  value,
  label: LOCALE_LABELS[value],
}));

const MODULES: readonly { key: MessageKey; descKey: MessageKey }[] = [
  { key: "admin.users", descKey: "admin.usersDesc" },
  { key: "admin.billing", descKey: "admin.billingDesc" },
  { key: "admin.queues", descKey: "admin.queuesDesc" },
];

function AdminApp() {
  const [active, setActive] = useState<MessageKey>("admin.users");
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(saved) ? saved : DEFAULT_LOCALE;
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = HTML_LANG_MAP[locale];
    document.title = t(locale, "app.adminDocumentTitle");
  }, [locale]);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <aside className="w-60 border-r border-line bg-surface p-4">
        <div className="mb-6 flex items-center justify-between gap-2">
          <span className="truncate font-bold text-ink">{t(locale, "admin.title")}</span>
          <Badge className="shrink-0">{t(locale, "admin.badge")}</Badge>
        </div>
        <nav className="space-y-1">
          {MODULES.map((m) => (
            <Button
              key={m.key}
              variant={active === m.key ? "primary" : "ghost"}
              className="w-full justify-start"
              onClick={() => setActive(m.key)}
            >
              {t(locale, m.key)}
            </Button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">
        <div className="mb-4 flex justify-end gap-2">
          <ThemeSwitcher
            mode={themeMode}
            onChange={setThemeMode}
            labels={{
              light: t(locale, "theme.light"),
              dark: t(locale, "theme.dark"),
              system: t(locale, "theme.system"),
              ariaLabel: t(locale, "theme.switch"),
            }}
          />
          <LocaleSwitcher
            locale={locale}
            options={LOCALE_OPTIONS}
            onChange={setLocale}
            ariaLabel={t(locale, "common.switchLanguage")}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {MODULES.map((m) => (
            <Card key={m.key}>
              <h2 className="font-semibold text-ink">{t(locale, m.key)}</h2>
              <p className="mt-2 text-sm text-ink-muted">{t(locale, m.descKey)}</p>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ThemeProvider storageKey="starter:admin:theme">
        <AdminApp />
      </ThemeProvider>
    </StrictMode>,
  );
}
