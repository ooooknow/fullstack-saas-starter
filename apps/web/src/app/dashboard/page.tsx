"use client";

import type { QuotaSnapshotResponse } from "@starter/contract";
import {
  AppSidebarLayout,
  Badge,
  Button,
  DataTable,
  ErrorState,
  MetricStat,
  ProgressBar,
  UserMenu,
  useToast,
} from "@starter/ui";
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

function DashboardInner() {
  const { user, logout } = useAuth();
  const { pushToast } = useToast();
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
      storageKey="starter:sidebar:collapsed"
      brand={
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-sm font-bold tracking-tight text-slate-900">
            SaaS Starter
          </span>
        </div>
      }
      brandCompact={
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
          <Sparkles className="h-4 w-4" />
        </span>
      }
      navItems={[
        {
          key: "dashboard",
          label: "Dashboard",
          icon: <LayoutDashboard className="h-4 w-4" />,
          active: true,
          onClick: () => router.push("/dashboard"),
        },
        {
          key: "home",
          label: "Landing Home",
          icon: <Home className="h-4 w-4" />,
          onClick: () => router.push("/"),
        },
      ]}
      headerLeft={
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <LayoutDashboard className="h-4 w-4 text-slate-400" />
          <span className="font-semibold text-slate-900">Workspace Overview</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-2">
          <Badge variant={user?.planTier === "PRO" ? "success" : "info"}>
            {user?.planTier ?? "FREE"}
          </Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: queryKeys.quota.me });
              pushToast({ title: "Quota metrics refreshed", variant: "success" });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      }
      sidebarFooter={
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Crown className="h-3.5 w-3.5 text-amber-500" />
                {user?.planTier === "PRO" ? "PRO Plan" : "Daily Quotas"}
              </span>
            </div>
            {user?.planTier === "PRO" ? (
              <p className="text-[11px] text-slate-500">
                Unlimited quotas active on this workspace.
              </p>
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
            name={user?.nickname ?? "Member"}
            subtitle={user?.email}
            badge={user?.planTier}
            items={[
              {
                key: "home",
                label: "Back to home",
                icon: <Home className="h-3.5 w-3.5" />,
                onClick: () => router.push("/"),
              },
              {
                key: "logout",
                label: "Sign out",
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.nickname}
          </h1>
          <p className="text-xs text-slate-500">
            Unified Tailwind v4 Design Tokens, collapsible sidebar shell, and atomic Redis quota
            snapshot.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <MetricStat
            label="Active Plan"
            value={user?.planTier ?? "FREE"}
            hint={user?.email}
            icon={<Crown className="h-4 w-4" />}
          />
          <MetricStat
            label="Access Role"
            value={user?.role ?? "USER"}
            hint="RBAC protected workspace"
            icon={<ShieldCheck className="h-4 w-4" />}
          />
          <MetricStat
            label="Quota Consumed Today"
            value={totalUsed}
            hint={`${quotas.length} active quota scopes`}
            icon={<Gauge className="h-4 w-4" />}
          />
        </div>

        {quotaQuery.isError ? (
          <ErrorState
            message={getErrorMessage(quotaQuery.error)}
            onRetry={() => void quotaQuery.refetch()}
          />
        ) : (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Activity className="h-4 w-4 text-slate-500" />
              <span>Daily Quota Policies</span>
            </div>
            <DataTable
              loading={quotaQuery.isLoading}
              rows={quotas}
              rowKey={(row) => row.scope}
              emptyTitle="No quota policies configured"
              columns={[
                { key: "scope", header: "Scope", render: (row) => row.scope },
                {
                  key: "used",
                  header: "Used",
                  className: "tabular-nums",
                  render: (row) => String(row.used),
                },
                {
                  key: "remaining",
                  header: "Remaining",
                  className: "tabular-nums",
                  render: (row) => (row.remaining === null ? "Unlimited" : String(row.remaining)),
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
