import type { AdminOverviewResponse } from "@app/contract";
import { Button, ErrorState, MetricStat, Skeleton } from "@app/ui";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { useI18n } from "../providers/I18nProvider";

/** 运营总览：四张 KPI 卡片（用户 / PRO / 支付事件 / 失败队列），支持手动刷新。 */
export function OverviewView() {
  const { t, locale } = useI18n();
  const overview = useApiResource<AdminOverviewResponse>("admin:overview", () =>
    apiClient.request<AdminOverviewResponse>("/api/v1/admin/overview"),
  );

  const totals = overview.data?.totals;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t("admin.title")}</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={overview.reload}
          loading={overview.status === "loading"}
        >
          {t("adminCommon.refresh")}
        </Button>
      </header>

      {overview.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(overview.error, t("adminCommon.error"), t)}
          onRetry={overview.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : overview.status === "loading" && !totals ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {["users", "active", "admins", "failed", "pro", "disabled", "payments"].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
      ) : totals ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricStat label={t("adminOverview.totalUsers")} value={totals.users} />
          <MetricStat label={t("adminOverview.activeUsers")} value={totals.activeUsers} />
          <MetricStat label={t("adminOverview.admins")} value={totals.admins} />
          <MetricStat label={t("adminOverview.failedJobs")} value={totals.failedJobs} />
          <MetricStat label={t("adminOverview.proUsers")} value={totals.proUsers} />
          <MetricStat label={t("adminOverview.disabledUsers")} value={totals.disabledUsers} />
          <MetricStat label={t("adminOverview.paymentEvents")} value={totals.paymentEvents} />
        </div>
      ) : null}

      {overview.data ? (
        <p className="text-right text-[11px] tabular-nums text-ink-subtle">
          {formatDateTime(overview.data.generatedAt, locale)}
        </p>
      ) : null}
    </section>
  );
}
