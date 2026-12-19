"use client";

import type { QuotaSnapshotResponse } from "@app/contract";
import {
  AppSidebarLayout,
  Badge,
  Button,
  DataTable,
  ErrorState,
  LocaleSwitcher,
  MetricStat,
  ProgressBar,
  ThemeSwitcher,
  UserMenu,
  useTheme,
  useToast,
} from "@app/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Crown,
  Gauge,
  Home,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { apiClient, getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/query-keys";
import { RequireAuth, useAuth } from "../../providers/AuthProvider";
import { LOCALE_OPTIONS, useI18n } from "../../providers/LocaleProvider";

function DashboardInner() {
  const { user, logout } = useAuth();
  const { pushToast } = useToast();
  const { locale, setLocale, t } = useI18n();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const queryClient = useQueryClient();
  const router = useRouter();

  const quotaQuery = useQuery({
    queryKey: queryKeys.quota.me,
    queryFn: () => apiClient.request<QuotaSnapshotResponse>("/api/v1/quota/me"),
  });

  const quotas = quotaQuery.data?.quotas ?? [];
  const totalUsed = quotas.reduce((sum, item) => sum + item.used, 0);

  return (
    <AppSidebarLayout
      storageKey="app:sidebar:collapsed"
      labels={{
        collapseSidebar: t("common.collapseSidebar"),
        expandSidebar: t("common.expandSidebar"),
        openMenu: t("common.openMenu"),
        closeMenu: t("common.closeMenu"),
        closeBackdrop: t("common.closeBackdrop"),
        primaryNav: t("common.primaryNav"),
      }}
      brand={
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-sm font-bold tracking-tight text-ink">
            {t("app.brand")}
          </span>
        </div>
      }
      brandCompact={
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
          <Sparkles className="h-4 w-4" />
        </span>
      }
      navItems={[
        {
          key: "dashboard",
          label: t("nav.dashboard"),
          icon: <LayoutDashboard className="h-4 w-4" />,
          active: true,
          onClick: () => router.push("/dashboard"),
        },
        {
          key: "home",
          label: t("nav.home"),
          icon: <Home className="h-4 w-4" />,
          onClick: () => router.push("/"),
        },
      ]}
      headerLeft={
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <LayoutDashboard className="h-4 w-4 text-ink-subtle" />
          <span className="font-semibold text-ink">{t("dashboard.workspaceOverview")}</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-2">
          <Badge variant={user?.planTier === "PRO" ? "success" : "info"}>
            {user?.planTier === "PRO" ? t("plan.PRO") : t("plan.FREE")}
          </Badge>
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
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: queryKeys.quota.me });
              pushToast({ title: t("dashboard.refreshedToast"), variant: "success" });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("common.refresh")}</span>
          </Button>
        </div>
      }
      sidebarFooter={
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-line bg-surface-subtle p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Crown className="h-3.5 w-3.5 text-warning" />
                {user?.planTier === "PRO"
                  ? t("dashboard.proPlanTitle")
                  : t("dashboard.dailyQuotasTitle")}
              </span>
            </div>
            {user?.planTier === "PRO" ? (
              <p className="text-[11px] text-ink-muted">{t("dashboard.proUnlimitedDesc")}</p>
            ) : (
              <div className="space-y-2">
                {quotas
                  .slice(0, 2)
                  .map((q) =>
                    q.limit !== null ? (
                      <ProgressBar
                        key={q.scope}
                        label={q.scope}
                        value={q.used}
                        max={q.limit}
                        valueLabel={`${q.used}/${q.limit}`}
                        tone={q.remaining === 0 ? "danger" : "accent"}
                      />
                    ) : null,
                  )}
              </div>
            )}
          </div>

          <UserMenu
            name={user?.nickname ?? t("dashboard.defaultMember")}
            subtitle={user?.email}
            badge={user?.planTier === "PRO" ? t("plan.PRO") : t("plan.FREE")}
            items={[
              {
                key: "home",
                label: t("common.returnHome"),
                icon: <Home className="h-3.5 w-3.5" />,
                onClick: () => router.push("/"),
              },
              {
                key: "logout",
                label: t("auth.logout"),
                icon: <LogOut className="h-3.5 w-3.5" />,
                danger: true,
                onClick: () => void logout().then(() => router.replace("/login")),
              },
            ]}
          />
        </div>
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink">
            {t("dashboard.welcome", { name: user?.nickname ?? t("dashboard.defaultMember") })}
          </h1>
          <p className="text-xs text-ink-muted">{t("dashboard.subtitle")}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <MetricStat
            label={t("dashboard.statPlan")}
            value={user?.planTier === "PRO" ? t("plan.PRO") : t("plan.FREE")}
            hint={user?.email}
            icon={<Crown className="h-4 w-4" />}
          />
          <MetricStat
            label={t("dashboard.statRole")}
            value={user?.role === "ADMIN" ? t("role.ADMIN") : t("role.USER")}
            hint={t("dashboard.statRoleHint")}
            icon={<ShieldCheck className="h-4 w-4" />}
          />
          <MetricStat
            label={t("dashboard.statConsumed")}
            value={totalUsed}
            hint={t("dashboard.statScopesHint", { count: quotas.length })}
            icon={<Gauge className="h-4 w-4" />}
          />
        </div>

        {quotaQuery.isError ? (
          <ErrorState
            title={t("common.loadFailed")}
            retryLabel={t("common.retry")}
            message={getErrorMessage(quotaQuery.error, t("common.requestFailed"))}
            onRetry={() => void quotaQuery.refetch()}
          />
        ) : (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Activity className="h-4 w-4 text-ink-muted" />
              <span>{t("dashboard.quotaTableTitle")}</span>
            </div>
            <DataTable
              loading={quotaQuery.isLoading}
              rows={quotas}
              rowKey={(row) => row.scope}
              emptyTitle={t("dashboard.quotaEmpty")}
              columns={[
                { key: "scope", header: t("dashboard.colScope"), render: (row) => row.scope },
                {
                  key: "used",
                  header: t("dashboard.colUsed"),
                  className: "tabular-nums",
                  render: (row) => String(row.used),
                },
                {
                  key: "remaining",
                  header: t("dashboard.colRemaining"),
                  className: "tabular-nums",
                  render: (row) =>
                    row.remaining === null ? t("dashboard.unlimited") : String(row.remaining),
                },
              ]}
            />
          </section>
        )}
      </div>
    </AppSidebarLayout>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardInner />
    </RequireAuth>
  );
}
