import type { AdminMetricsResponse } from "@app/contract";
import { Badge, Button, Card, ErrorState, MetricStat, Skeleton, useToast } from "@app/ui";
import { useEffect, useState } from "react";
import { apiClient, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { useI18n } from "../providers/I18nProvider";

const RANGES = [7, 30, 90] as const;

function dayLabel(date: string): string {
  return date.slice(5);
}

export function MetricsView() {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [exporting, setExporting] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const metrics = useApiResource<AdminMetricsResponse>(`admin:metrics:${days}`, () =>
    apiClient.request<AdminMetricsResponse>(`/api/v1/admin/metrics?days=${days}`),
  );

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => metrics.reload(), 15_000);
    return () => clearInterval(timer);
  }, [autoRefresh, metrics.reload]);

  async function exportCsv() {
    setExporting(true);
    try {
      const result = await apiClient.requestText(`/api/v1/admin/metrics/export?days=${days}`);
      const blob = new Blob([result.text], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `admin-metrics-${days}d.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  const data = metrics.data;
  const maxUsers = Math.max(
    1,
    ...(data?.daily.map((p) => Math.max(p.newUsers, p.activeUsers)) ?? []),
  );
  const eventTotals = (data?.eventDefinitions ?? []).map((definition) => ({
    ...definition,
    total: data?.daily.reduce((sum, point) => sum + (point.events[definition.key] ?? 0), 0) ?? 0,
  }));
  const retentionKeys = (["d1", "d7", "d30"] as const).filter((key) => {
    if (key === "d1") return days >= 3;
    if (key === "d7") return days >= 9;
    return days >= 32;
  });

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink">{t("adminMetrics.title")}</h2>
          <p className="text-xs text-ink-subtle">{t("admin.metricsDesc")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map((range) => (
            <Button
              key={range}
              size="sm"
              variant={days === range ? "primary" : "secondary"}
              onClick={() => setDays(range)}
            >
              {t(`adminMetrics.range${range}` as "adminMetrics.range30")}
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            loading={exporting}
            onClick={() => void exportCsv()}
          >
            {t("adminMetrics.export")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={metrics.status === "loading"}
            onClick={metrics.reload}
          >
            {t("adminCommon.refresh")}
          </Button>
          <Button
            size="sm"
            variant={autoRefresh ? "primary" : "secondary"}
            onClick={() => setAutoRefresh((value) => !value)}
          >
            {autoRefresh ? t("adminCommon.autoRefreshOn") : t("adminCommon.autoRefresh")}
          </Button>
        </div>
      </header>

      {metrics.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(metrics.error, t("adminCommon.error"), t)}
          onRetry={metrics.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : metrics.status === "loading" && !data ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <MetricStat label={t("adminMetrics.newUsers")} value={data.totals.newUsers} />
            <MetricStat label={t("adminMetrics.activeUsers")} value={data.totals.activeUsers} />
            <MetricStat label={t("adminMetrics.events")} value={data.totals.events} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card className="min-w-0 space-y-3">
              <h3 className="text-sm font-semibold text-ink">{t("adminMetrics.dailyTrend")}</h3>
              {data.daily.length === 0 ? (
                <p className="text-xs text-ink-subtle">{t("adminMetrics.noData")}</p>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {data.daily.map((point) => (
                    <div key={point.date} className="flex items-center gap-2 text-[11px]">
                      <span className="w-12 shrink-0 tabular-nums text-ink-subtle">
                        {dayLabel(point.date)}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center gap-1">
                          <div
                            className="h-1.5 rounded-full bg-brand"
                            style={{ width: `${(point.newUsers / maxUsers) * 100}%` }}
                          />
                          <span className="tabular-nums text-ink-muted">{point.newUsers}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <div
                            className="h-1.5 rounded-full bg-accent"
                            style={{ width: `${(point.activeUsers / maxUsers) * 100}%` }}
                          />
                          <span className="tabular-nums text-ink-subtle">{point.activeUsers}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-3 text-[11px] text-ink-subtle">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  {t("adminMetrics.newUsers")}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  {t("adminMetrics.activeUsers")}
                </span>
              </div>
            </Card>

            <div className="space-y-4">
              <Card className="space-y-2">
                <h3 className="text-sm font-semibold text-ink">{t("adminMetrics.events")}</h3>
                {eventTotals.length === 0 ? (
                  <p className="text-xs text-ink-subtle">{t("adminMetrics.noData")}</p>
                ) : (
                  eventTotals.map((definition) => (
                    <div
                      key={definition.key}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="text-ink-muted">
                        {t(definition.labelKey as "adminMetrics.logins")}
                      </span>
                      <span className="tabular-nums text-ink">{definition.total}</span>
                    </div>
                  ))
                )}
              </Card>

              <Card className="space-y-3">
                <h3 className="text-sm font-semibold text-ink">{t("adminMetrics.retention")}</h3>
                <div className="grid grid-cols-3 gap-2">
                  {retentionKeys.map((key) => (
                    <div key={key} className="rounded-lg bg-surface-subtle p-2 text-center">
                      <p className="text-[11px] text-ink-subtle">{t(`adminMetrics.${key}`)}</p>
                      <Badge variant="info">{data.retention[key]}%</Badge>
                    </div>
                  ))}
                </div>
                {retentionKeys.length < 3 ? (
                  <p className="text-[11px] text-ink-subtle">{t("adminMetrics.retentionHint")}</p>
                ) : null}
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
