import type {
  AdminUserItem,
  AdminUsersListResponse,
  PlanTier,
  UserRole,
  UserStatus,
} from "@app/contract";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  ErrorState,
  FilterForm,
  Input,
  Pagination,
  Select,
  useToast,
} from "@app/ui";
import { useState } from "react";
import { UserDetailModal } from "../components/UserDetailModal";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { PLAN_KEY, USER_ROLE_KEY, USER_STATUS_KEY, USER_STATUS_VARIANT } from "../lib/labels";
import { useApiResource } from "../lib/use-api";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider";
import { useI18n } from "../providers/I18nProvider";

const PAGE_SIZE = 10;

type PendingAction =
  | { kind: "role"; user: AdminUserItem; nextRole: UserRole }
  | { kind: "plan"; user: AdminUserItem; nextPlan: PlanTier }
  | { kind: "status"; user: AdminUserItem; nextStatus: UserStatus }
  | { kind: "logout"; user: AdminUserItem }
  | null;

/** 用户治理：搜索 + 角色/套餐/状态筛选 + 角色与套餐调整/禁用/软删除/强制下线。 */
export function UsersView() {
  const { t, locale } = useI18n();
  const { pushToast } = useToast();
  const { user: adminUser, runWithMfaStepUp } = useAdminAuth();

  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "ALL">("ALL");
  const [planFilter, setPlanFilter] = useState<PlanTier | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<PendingAction>(null);
  const [detailTarget, setDetailTarget] = useState<AdminUserItem | null>(null);
  const [saving, setSaving] = useState(false);

  const users = useApiResource<AdminUsersListResponse>(
    `admin:users:${search}:${roleFilter}:${planFilter}:${statusFilter}:${page}`,
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search) params.set("search", search);
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (planFilter !== "ALL") params.set("planTier", planFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      return apiClient.request<AdminUsersListResponse>(`/api/v1/admin/users?${params.toString()}`);
    },
  );

  function handleSearch() {
    setPage(1);
    setSearch(searchDraft.trim());
  }

  async function confirmAction() {
    if (!pending) return;
    setSaving(true);
    try {
      if (pending.kind === "role") {
        await runWithMfaStepUp(() =>
          apiClient.request(`/api/v1/admin/users/${encodeURIComponent(pending.user.id)}/role`, {
            method: "PATCH",
            body: JSON.stringify({ role: pending.nextRole }),
          }),
        );
        pushToast({
          title: t("adminUsers.roleUpdated"),
          description: pending.user.email,
          variant: "success",
        });
      } else if (pending.kind === "plan") {
        await runWithMfaStepUp(() =>
          apiClient.request(`/api/v1/admin/users/${encodeURIComponent(pending.user.id)}/plan`, {
            method: "PATCH",
            body: JSON.stringify({ planTier: pending.nextPlan }),
          }),
        );
        pushToast({
          title: t("adminUsers.updated"),
          description: pending.user.email,
          variant: "success",
        });
      } else if (pending.kind === "status") {
        await runWithMfaStepUp(() =>
          apiClient.request(`/api/v1/admin/users/${encodeURIComponent(pending.user.id)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: pending.nextStatus }),
          }),
        );
        pushToast({
          title: t("adminUsers.statusUpdated"),
          description: pending.user.email,
          variant: "success",
        });
      } else {
        await runWithMfaStepUp(() =>
          apiClient.request(
            `/api/v1/admin/users/${encodeURIComponent(pending.user.id)}/force-logout`,
            { method: "POST" },
          ),
        );
        pushToast({
          title: t("adminUsers.forceLoggedOut"),
          description: pending.user.email,
          variant: "info",
        });
      }
      setPending(null);
      users.reload();
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const isSelf = (row: AdminUserItem) => row.id === adminUser?.id;

  const columns: DataTableColumn<AdminUserItem>[] = [
    {
      key: "email",
      header: t("auth.emailLabel"),
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{row.email}</p>
          <p className="text-[11px] tabular-nums text-ink-subtle">
            {formatDateTime(row.createdAt, locale)}
          </p>
        </div>
      ),
    },
    {
      key: "nickname",
      header: t("auth.nicknameLabel"),
      render: (row) => <span className="truncate">{row.nickname}</span>,
    },
    {
      key: "role",
      header: t("adminUsers.roleFilter"),
      render: (row) => (
        <Badge variant={row.role === "ADMIN" ? "success" : "default"}>
          {t(USER_ROLE_KEY[row.role])}
        </Badge>
      ),
    },
    {
      key: "status",
      header: t("adminUsers.accountStatus"),
      render: (row) => (
        <Badge variant={USER_STATUS_VARIANT[row.status]}>{t(USER_STATUS_KEY[row.status])}</Badge>
      ),
    },
    {
      key: "plan",
      header: t("adminUsers.plan"),
      render: (row) => (
        <Badge variant={row.planTier === "PRO" ? "success" : "default"}>
          {t(PLAN_KEY[row.planTier])}
        </Badge>
      ),
    },
    {
      key: "lastLogin",
      header: t("adminUsers.lastLogin"),
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink-muted">
          {row.lastLoginAt ? formatDateTime(row.lastLoginAt, locale) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("adminUsers.actions"),
      render: (row) => {
        const self = isSelf(row);
        const nextRole: UserRole = row.role === "ADMIN" ? "USER" : "ADMIN";
        const nextStatus: UserStatus =
          row.status === "ACTIVE" ? "DISABLED" : row.status === "DISABLED" ? "ACTIVE" : "ACTIVE";
        return (
          <div className="flex min-w-[220px] flex-wrap items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setDetailTarget(row)}>
              {t("adminUsers.detail")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={self}
              onClick={() => setPending({ kind: "role", user: row, nextRole })}
            >
              {row.role === "ADMIN" ? t("adminUsers.demote") : t("adminUsers.promote")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={self}
              onClick={() =>
                setPending({
                  kind: "plan",
                  user: row,
                  nextPlan: row.planTier === "PRO" ? "FREE" : "PRO",
                })
              }
            >
              {row.planTier === "PRO" ? t("adminUsers.revokePro") : t("adminUsers.grantPro")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={self}
              onClick={() => setPending({ kind: "status", user: row, nextStatus })}
            >
              {row.status === "ACTIVE"
                ? t("adminUsers.disable")
                : row.status === "DISABLED"
                  ? t("adminUsers.enable")
                  : t("adminUsers.restore")}
            </Button>
            {row.status !== "DELETED" ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={self}
                className="text-danger-foreground"
                onClick={() => setPending({ kind: "status", user: row, nextStatus: "DELETED" })}
              >
                {t("adminUsers.softDelete")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              disabled={self}
              onClick={() => setPending({ kind: "logout", user: row })}
            >
              {t("adminUsers.forceLogout")}
            </Button>
          </div>
        );
      },
    },
  ];

  const meta = users.data?.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t("admin.users")}</h2>
        <FilterForm onSubmit={handleSearch} className="w-full min-w-0 sm:w-auto">
          <Input
            className="h-9 min-w-0 flex-1 sm:w-56"
            type="search"
            aria-label={t("adminUsers.search")}
            placeholder={t("adminUsers.search")}
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          <Button type="submit" size="sm" variant="secondary">
            {t("adminUsers.search")}
          </Button>
        </FilterForm>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="admin-role-filter" className="text-xs text-ink-subtle">
          {t("adminUsers.roleFilter")}
        </label>
        <Select
          id="admin-role-filter"
          value={roleFilter}
          onChange={(event) => {
            setPage(1);
            setRoleFilter(event.target.value as UserRole | "ALL");
          }}
        >
          <option value="ALL">{t("adminUsers.allRoles")}</option>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </Select>
        <label htmlFor="admin-plan-filter" className="ml-2 text-xs text-ink-subtle">
          {t("adminUsers.plan")}
        </label>
        <Select
          id="admin-plan-filter"
          value={planFilter}
          onChange={(event) => {
            setPage(1);
            setPlanFilter(event.target.value as PlanTier | "ALL");
          }}
        >
          <option value="ALL">{t("adminCommon.all")}</option>
          <option value="FREE">{t("pricing.freeName")}</option>
          <option value="PRO">{t("pricing.proName")}</option>
        </Select>
        <label htmlFor="admin-status-filter" className="ml-2 text-xs text-ink-subtle">
          {t("adminUsers.statusFilter")}
        </label>
        <Select
          id="admin-status-filter"
          value={statusFilter}
          onChange={(event) => {
            setPage(1);
            setStatusFilter(event.target.value as UserStatus | "ALL");
          }}
        >
          <option value="ALL">{t("adminUsers.allStatus")}</option>
          <option value="ACTIVE">{t("userStatus.ACTIVE")}</option>
          <option value="DISABLED">{t("userStatus.DISABLED")}</option>
          <option value="DELETED">{t("userStatus.DELETED")}</option>
        </Select>
      </div>

      {users.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(users.error, t("adminCommon.error"), t)}
          onRetry={users.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={users.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={users.status === "loading" && !users.data}
          emptyTitle={t("adminUsers.empty")}
        />
      )}

      {meta ? (
        <Pagination
          page={page}
          totalPages={totalPages}
          hasNext={meta.hasNext}
          onPageChange={setPage}
          labels={{
            total: t("adminCommon.total", { total: meta.total }),
            page: t("adminCommon.page", { page: meta.page, totalPages }),
            previous: t("adminCommon.previousPage"),
            next: t("adminCommon.nextPage"),
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmAction()}
        title={
          pending?.kind === "role"
            ? t("adminUsers.confirmRole")
            : pending?.kind === "plan"
              ? t(
                  pending.nextPlan === "PRO"
                    ? "adminUsers.confirmGrant"
                    : "adminUsers.confirmRevoke",
                )
              : pending?.kind === "status"
                ? t("adminUsers.confirmStatus")
                : t("adminUsers.confirmForceLogout")
        }
        description={pending?.user.email ?? ""}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        destructive={pending?.kind === "status" && pending.nextStatus === "DELETED"}
        loading={saving}
      />

      {detailTarget ? (
        <UserDetailModal
          user={detailTarget}
          onClose={() => setDetailTarget(null)}
          onUpdated={users.reload}
        />
      ) : null}
    </section>
  );
}
