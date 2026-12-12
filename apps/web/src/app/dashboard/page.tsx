"use client";

import type { QuotaSnapshotResponse } from "@starter/contract";
import { AppShell, Badge, Button, Card, DataTable, ErrorState } from "@starter/ui";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard, LogOut, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiClient, getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/query-keys";
import { RequireAuth, useAuth } from "../../providers/AuthProvider";

function DashboardInner() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const quotaQuery = useQuery({
    queryKey: queryKeys.quota.me,
    queryFn: () => apiClient.request<QuotaSnapshotResponse>("/api/v1/quota/me"),
  });

  return (
    <AppShell
      brand={
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-slate-900" />
          <span className="text-sm font-bold tracking-tight">SaaS Starter</span>
        </div>
      }
      navItems={[
        {
          key: "dashboard",
          label: "Dashboard",
          icon: <LayoutDashboard className="h-4 w-4" />,
          active: true,
          onClick: () => router.push("/dashboard"),
        },
      ]}
      headerRight={
        <div className="flex items-center gap-2">
          <Badge>{user?.nickname ?? user?.email}</Badge>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Sign out"
            onClick={() => void logout().then(() => router.replace("/login"))}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <Card>
          <h1 className="text-lg font-bold text-slate-900">Welcome, {user?.nickname}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Plan: {user?.planTier} · Role: {user?.role} · Email: {user?.email}
          </p>
        </Card>

        {quotaQuery.isError ? (
          <ErrorState
            message={getErrorMessage(quotaQuery.error)}
            onRetry={() => void quotaQuery.refetch()}
          />
        ) : (
          <DataTable
            loading={quotaQuery.isLoading}
            rows={quotaQuery.data?.quotas ?? []}
            rowKey={(row) => row.scope}
            emptyTitle="No quota policies configured"
            columns={[
              { key: "scope", header: "Scope", render: (row) => row.scope },
              { key: "used", header: "Used", render: (row) => String(row.used) },
              {
                key: "remaining",
                header: "Remaining",
                render: (row) => (row.remaining === null ? "Unlimited" : String(row.remaining)),
              },
            ]}
          />
        )}
      </div>
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardInner />
    </RequireAuth>
  );
}
