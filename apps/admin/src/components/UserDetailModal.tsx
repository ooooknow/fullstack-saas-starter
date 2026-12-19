import type { AdminQuotaOverrides, AdminUserDetail, AdminUserItem } from "@app/contract";
import { Badge, Button, ConfirmDialog, Input, Modal, Skeleton, useToast } from "@app/ui";
import { useEffect, useState } from "react";
import { apiClient, getErrorMessage } from "../lib/api";
import {
  QUOTA_SCOPE_KEY,
  USER_ROLE_KEY,
  USER_STATUS_KEY,
  USER_STATUS_VARIANT,
} from "../lib/labels";
import { useApiResource } from "../lib/use-api";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider";
import { useI18n } from "../providers/I18nProvider";

const QUOTA_SCOPES = ["api_action"] as const;
type QuotaScopeKey = (typeof QUOTA_SCOPES)[number];

function toQuotaStrings(overrides: AdminQuotaOverrides | undefined) {
  return Object.fromEntries(
    QUOTA_SCOPES.map((scope) => [scope, overrides?.[scope]?.toString() ?? ""]),
  ) as Record<QuotaScopeKey, string>;
}

export function UserDetailModal({
  user,
  onClose,
  onUpdated,
}: {
  user: AdminUserItem | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { runWithMfaStepUp } = useAdminAuth();
  const [quotaDraft, setQuotaDraft] = useState<Record<QuotaScopeKey, string>>(
    toQuotaStrings(undefined),
  );
  const [saving, setSaving] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const detail = useApiResource<AdminUserDetail>(`admin:user-detail:${user?.id ?? "none"}`, () =>
    apiClient.request<AdminUserDetail>(`/api/v1/admin/users/${encodeURIComponent(user?.id ?? "")}`),
  );
  const detailReady = detail.status === "success" && Boolean(detail.data);

  useEffect(() => {
    if (detail.data) setQuotaDraft(toQuotaStrings(detail.data.quotaOverrides));
  }, [detail.data]);

  if (!user) return null;
  const targetUser = user;

  async function saveQuota() {
    if (!detailReady) return;
    setSaving(true);
    try {
      const quotas: AdminQuotaOverrides = {};
      for (const scope of QUOTA_SCOPES) {
        const raw = quotaDraft[scope].trim();
        quotas[scope] = raw === "" ? null : Math.max(0, Number.parseInt(raw, 10) || 0);
      }
      await runWithMfaStepUp(() =>
        apiClient.request(`/api/v1/admin/users/${encodeURIComponent(targetUser.id)}/quota`, {
          method: "PUT",
          body: JSON.stringify({ quotas }),
        }),
      );
      pushToast({ title: t("adminUserDetail.quotaSaved"), variant: "success" });
      detail.reload();
      onUpdated();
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

  async function triggerReset() {
    try {
      await runWithMfaStepUp(() =>
        apiClient.request(
          `/api/v1/admin/users/${encodeURIComponent(targetUser.id)}/password-reset`,
          {
            method: "POST",
          },
        ),
      );
      pushToast({ title: t("adminUserDetail.resetSent"), variant: "success" });
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    }
  }

  const counts = detail.data?.counts;

  return (
    <>
      <Modal
        open={Boolean(user)}
        onClose={onClose}
        title={t("adminUserDetail.title")}
        closeLabel={t("common.closeDialog")}
        description={user.email}
        maxWidthClassName="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              size="sm"
              loading={saving}
              disabled={!detailReady}
              onClick={() => void saveQuota()}
            >
              {t("adminUserDetail.saveQuota")}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user.role === "ADMIN" ? "success" : "default"}>
              {t(USER_ROLE_KEY[user.role])}
            </Badge>
            <Badge variant={USER_STATUS_VARIANT[user.status]}>
              {t(USER_STATUS_KEY[user.status])}
            </Badge>
            <span className="text-xs text-ink-subtle">{user.nickname}</span>
            <Button size="sm" variant="ghost" onClick={() => setResetConfirmOpen(true)}>
              {t("adminUserDetail.resetPassword")}
            </Button>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t("adminUserDetail.counts")}</h3>
            {detail.status === "error" ? (
              <div
                role="alert"
                className="space-y-2 rounded-lg border border-danger-line bg-danger-soft p-3 text-xs text-danger-foreground"
              >
                <p>{getErrorMessage(detail.error, t("adminCommon.error"), t)}</p>
                <Button size="sm" variant="secondary" onClick={detail.reload}>
                  {t("adminCommon.retry")}
                </Button>
              </div>
            ) : detail.status === "loading" && !counts ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {Object.keys(counts ?? {}).length === 0 ? (
                  <p className="text-xs text-ink-subtle">—</p>
                ) : (
                  Object.entries(counts ?? {}).map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-line bg-surface-subtle p-2.5"
                    >
                      <p className="truncate text-[11px] text-ink-subtle">{key}</p>
                      <p className="text-lg font-semibold tabular-nums text-ink">{value}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t("adminUserDetail.quota")}</h3>
            <p className="text-[11px] text-ink-subtle">{t("adminUserDetail.quotaHint")}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {QUOTA_SCOPES.map((scope) => (
                <div key={scope} className="space-y-1 text-xs text-ink-muted">
                  <label htmlFor={`quota-${scope}`}>{t(QUOTA_SCOPE_KEY[scope])}</label>
                  <Input
                    id={`quota-${scope}`}
                    type="number"
                    min={0}
                    disabled={!detailReady}
                    value={quotaDraft[scope]}
                    onChange={(event) =>
                      setQuotaDraft((prev) => ({ ...prev, [scope]: event.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          setResetConfirmOpen(false);
          void triggerReset();
        }}
        title={t("adminUserDetail.resetPassword")}
        description={t("adminUserDetail.confirmReset")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
      />
    </>
  );
}
