import type { MessageKey } from "@app/i18n";
import type { TabOption } from "@app/ui";
import {
  AppSidebarLayout,
  Button,
  LocaleSwitcher,
  Tabs,
  ThemeSwitcher,
  UserMenu,
  useTheme,
} from "@app/ui";
import { Search } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAdminAuth } from "../providers/AdminAuthProvider";
import { LOCALE_OPTIONS, useI18n } from "../providers/I18nProvider";
import { AdminCommandPalette } from "./AdminCommandPalette";
import {
  AuditIcon,
  BrandMark,
  FeedbackIcon,
  MetricsIcon,
  OverviewIcon,
  PaymentIcon,
  PermissionsIcon,
  QueueIcon,
  SecurityIcon,
  SettingsIcon,
  UsersIcon,
} from "./icons";

export type AdminViewKey =
  | "overview"
  | "users"
  | "feedback"
  | "payments"
  | "queues"
  | "audit"
  | "settings"
  | "permissions"
  | "metrics"
  | "security";

export const ADMIN_VIEW_ORDER: readonly AdminViewKey[] = [
  "overview",
  "users",
  "feedback",
  "payments",
  "queues",
  "audit",
  "settings",
  "permissions",
  "metrics",
  "security",
];

/**
 * 视图标题直接使用 admin.* i18n 键（运营总览 / 学员 / 支付 / 队列）。
 */
function viewLabelKey(view: AdminViewKey): MessageKey {
  switch (view) {
    case "overview":
      return "admin.overview";
    case "users":
      return "admin.users";
    case "feedback":
      return "admin.feedback";
    case "payments":
      return "admin.billing";
    case "queues":
      return "admin.queues";
    case "audit":
      return "admin.audit";
    case "settings":
      return "admin.settings";
    case "permissions":
      return "admin.permissions";
    case "metrics":
      return "admin.metrics";
    case "security":
      return "admin.security";
  }
}

function viewIcon(view: AdminViewKey): ReactNode {
  const className = "h-4 w-4";
  switch (view) {
    case "overview":
      return <OverviewIcon className={className} />;
    case "users":
      return <UsersIcon className={className} />;
    case "feedback":
      return <FeedbackIcon className={className} />;
    case "payments":
      return <PaymentIcon className={className} />;
    case "queues":
      return <QueueIcon className={className} />;
    case "audit":
      return <AuditIcon className={className} />;
    case "settings":
      return <SettingsIcon className={className} />;
    case "permissions":
      return <PermissionsIcon className={className} />;
    case "metrics":
      return <MetricsIcon className={className} />;
    case "security":
      return <SecurityIcon className={className} />;
  }
}

export interface AdminShellProps {
  active: AdminViewKey;
  onChange: (next: AdminViewKey) => void;
  children: ReactNode;
}

/**
 * 运营后台外壳：复用 @app/ui 的 AppSidebarLayout（桌面折叠侧栏 + 移动抽屉），
 * 窄屏额外提供 Tabs 快捷切换，保证 PC 与 H5 均无横向溢出。
 */
export function AdminShell({ active, onChange, children }: AdminShellProps) {
  const { t, locale, setLocale } = useI18n();
  const { user, logout } = useAdminAuth();
  const { mode, setMode } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navItems = ADMIN_VIEW_ORDER.map((view) => ({
    key: view,
    label: t(viewLabelKey(view)),
    icon: viewIcon(view),
    active: view === active,
    onClick: () => onChange(view),
  }));

  const tabItems: TabOption<AdminViewKey>[] = ADMIN_VIEW_ORDER.map((view) => ({
    value: view,
    label: t(viewLabelKey(view)),
  }));

  const brand = (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
        <BrandMark className="h-4 w-4" />
      </span>
      <span className="min-w-0 truncate text-sm font-semibold text-ink">{t("admin.title")}</span>
    </span>
  );

  return (
    <>
      <AppSidebarLayout
        brand={brand}
        brandCompact={
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <BrandMark className="h-4 w-4" />
          </span>
        }
        navItems={navItems}
        headerLeft={
          <h1 className="truncate text-sm font-semibold text-ink">{t(viewLabelKey(active))}</h1>
        }
        headerRight={
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("adminSearch.open")}
              onClick={() => setPaletteOpen(true)}
            >
              <Search className="h-4 w-4" />
            </Button>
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
            <UserMenu
              className="hidden w-60 sm:block"
              name={user?.nickname ?? user?.email ?? ""}
              subtitle={user?.email}
              badge={
                user
                  ? t(user.planTier === "PRO" ? "pricing.proName" : "pricing.freeName")
                  : undefined
              }
              items={[
                {
                  key: "logout",
                  label: t("auth.logout"),
                  danger: true,
                  onClick: () => void logout(),
                },
              ]}
            />
          </>
        }
        sidebarFooter={
          <div className="space-y-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink">{user?.nickname ?? "—"}</p>
              <p className="truncate text-[11px] text-ink-subtle">{user?.email ?? ""}</p>
            </div>
            <Button variant="secondary" size="sm" className="w-full" onClick={() => void logout()}>
              {t("auth.logout")}
            </Button>
          </div>
        }
        labels={{
          collapseSidebar: t("common.collapseSidebar"),
          expandSidebar: t("common.expandSidebar"),
          openMenu: t("common.openMenu"),
          closeMenu: t("common.closeMenu"),
          closeBackdrop: t("common.closeBackdrop"),
          primaryNav: t("admin.badge"),
        }}
        storageKey="app:admin:sidebar"
      >
        <div className="mx-auto w-full max-w-6xl space-y-4">
          <Tabs items={tabItems} value={active} onChange={onChange} className="w-full lg:hidden" />
          {children}
        </div>
      </AppSidebarLayout>
      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={onChange}
      />
    </>
  );
}
