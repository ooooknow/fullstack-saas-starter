import type { MessageKey } from "@app/i18n";
import { DataTable, type DataTableColumn, StatusBadge } from "@app/ui";
import { Check, X } from "lucide-react";
import { AdminPage } from "../components/AdminPage";
import { type AdminPermission, ROLE_PERMISSIONS } from "../lib/permissions";
import { useI18n } from "../providers/I18nProvider";

const PERMISSIONS: AdminPermission[] = [
  "users.read",
  "users.write",
  "feedback.write",
  "settings.write",
  "queues.write",
  "metrics.read",
  "audit.read",
  "security.read",
  "payments.read",
];

const PERMISSION_KEY: Record<AdminPermission, MessageKey> = {
  "users.read": "adminPermissions.users.read",
  "users.write": "adminPermissions.users.write",
  "feedback.write": "adminPermissions.feedback.write",
  "settings.write": "adminPermissions.settings.write",
  "queues.write": "adminPermissions.queues.write",
  "metrics.read": "adminPermissions.metrics.read",
  "audit.read": "adminPermissions.audit.read",
  "security.read": "adminPermissions.security.read",
  "payments.read": "adminPermissions.payments.read",
};

function PermissionMark({ allowed, label }: { allowed: boolean; label: string }) {
  return (
    <StatusBadge
      tone={allowed ? "success" : "default"}
      label={
        allowed ? (
          <Check className="h-3.5 w-3.5" aria-label={label} />
        ) : (
          <X className="h-3.5 w-3.5" aria-label={label} />
        )
      }
    />
  );
}

export function PermissionMatrixView() {
  const { t } = useI18n();
  const columns: DataTableColumn<AdminPermission>[] = [
    {
      key: "permission",
      header: t("adminPermissions.permission"),
      render: (permission) => t(PERMISSION_KEY[permission]),
    },
    {
      key: "USER",
      header: t("role.USER"),
      render: (permission) => (
        <PermissionMark
          allowed={ROLE_PERMISSIONS.USER.includes(permission)}
          label={t("role.USER")}
        />
      ),
    },
    {
      key: "ADMIN",
      header: t("role.ADMIN"),
      render: (permission) => (
        <PermissionMark
          allowed={ROLE_PERMISSIONS.ADMIN.includes(permission)}
          label={t("role.ADMIN")}
        />
      ),
    },
  ];

  return (
    <AdminPage title={t("admin.permissions")} description={t("admin.permissionsDesc")}>
      <DataTable
        columns={columns}
        rows={PERMISSIONS}
        rowKey={(permission) => permission}
        emptyTitle={t("adminPermissions.permission")}
      />
    </AdminPage>
  );
}
