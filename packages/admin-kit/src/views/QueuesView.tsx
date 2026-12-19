import type {
  AdminQueueBulkRetryResponse,
  AdminQueueJob,
  AdminQueueJobDetail,
  AdminQueueListResponse,
  AdminQueueSnapshot,
} from "@app/contract";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  EmptyState,
  ErrorState,
  MetricStat,
  Modal,
  Select,
  Skeleton,
  useToast,
} from "@app/ui";
import { useEffect, useState } from "react";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider";
import { useI18n } from "../providers/I18nProvider";

function QueuePanel({ name, onChanged }: { name: string; onChanged: () => void }) {
  const { t, locale } = useI18n();
  const { pushToast } = useToast();
  const { runWithMfaStepUp } = useAdminAuth();
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<AdminQueueJobDetail | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const snapshot = useApiResource<AdminQueueSnapshot>(`admin:queue:${name}`, () =>
    apiClient.request<AdminQueueSnapshot>(`/api/v1/admin/queues/${encodeURIComponent(name)}`),
  );

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => snapshot.reload(), 15_000);
    return () => clearInterval(timer);
  }, [autoRefresh, snapshot.reload]);

  async function pauseOrResume() {
    if (!snapshot.data) return;
    const { paused } = snapshot.data;
    setBusy(true);
    try {
      await runWithMfaStepUp(() =>
        apiClient.request(
          `/api/v1/admin/queues/${encodeURIComponent(name)}/${paused ? "resume" : "pause"}`,
          { method: "POST" },
        ),
      );
      snapshot.reload();
      onChanged();
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function bulkRetry() {
    setBusy(true);
    try {
      const result = await runWithMfaStepUp(() =>
        apiClient.request<AdminQueueBulkRetryResponse>(
          `/api/v1/admin/queues/${encodeURIComponent(name)}/jobs/retry-failed`,
          { method: "POST" },
        ),
      );
      pushToast({
        title: t("adminQueues.bulkRetried", { count: result.retried }),
        variant: "success",
      });
      snapshot.reload();
      onChanged();
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function retryJob(job: AdminQueueJob) {
    try {
      await runWithMfaStepUp(() =>
        apiClient.request(
          `/api/v1/admin/queues/${encodeURIComponent(name)}/jobs/${encodeURIComponent(job.id)}/retry`,
          { method: "POST" },
        ),
      );
      pushToast({ title: t("adminQueues.retried"), description: job.name, variant: "success" });
      snapshot.reload();
      onChanged();
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    }
  }

  async function openDetail(job: AdminQueueJob) {
    try {
      const result = await apiClient.request<AdminQueueJobDetail>(
        `/api/v1/admin/queues/${encodeURIComponent(name)}/jobs/${encodeURIComponent(job.id)}`,
      );
      setDetail(result);
    } catch (error) {
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    }
  }

  const columns: DataTableColumn<AdminQueueJob>[] = [
    {
      key: "job",
      header: t("adminQueues.failed"),
      render: (row) => (
        <div className="min-w-0 space-y-0.5">
          <p className="truncate font-medium text-ink">{row.name}</p>
          <p className="max-w-[360px] truncate text-xs text-danger-foreground">
            {row.failedReason}
          </p>
          <p className="text-[11px] tabular-nums text-ink-subtle">
            {formatDateTime(row.createdAt, locale)} · #{row.attemptsMade}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: t("adminUsers.actions"),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => void retryJob(row)}>
            {t("adminQueues.retry")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void openDetail(row)}>
            {t("adminQueues.jobDetail")}
          </Button>
        </div>
      ),
    },
  ];

  const data = snapshot.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={data?.paused ? "warning" : "success"}>
            {data?.paused ? t("adminQueues.paused") : t("adminQueues.active")}
          </Badge>
          <span className="text-xs text-ink-subtle">{name}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void pauseOrResume()}>
            {data?.paused ? t("adminQueues.resume") : t("adminQueues.pause")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={busy}
            onClick={() => setBulkConfirmOpen(true)}
          >
            {t("adminQueues.bulkRetry")}
          </Button>
          <Button
            size="sm"
            variant={autoRefresh ? "primary" : "secondary"}
            onClick={() => setAutoRefresh((value) => !value)}
          >
            {autoRefresh ? t("adminCommon.autoRefreshOn") : t("adminCommon.autoRefresh")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={snapshot.reload}
            loading={snapshot.status === "loading"}
          >
            {t("adminCommon.refresh")}
          </Button>
        </div>
      </div>

      {snapshot.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(snapshot.error, t("adminCommon.error"), t)}
          onRetry={snapshot.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : snapshot.status === "loading" && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {["waiting", "active", "completed", "failed"].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </div>
      ) : data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricStat label={t("adminQueues.waiting")} value={data.waiting} />
          <MetricStat label={t("adminQueues.active")} value={data.active} />
          <MetricStat label={t("adminQueues.completed")} value={data.completed} />
          <MetricStat label={t("adminQueues.failed")} value={data.failed} />
        </div>
      ) : null}

      {snapshot.status !== "error" ? (
        <DataTable
          columns={columns}
          rows={data?.failedJobs ?? []}
          rowKey={(row) => row.id}
          loading={snapshot.status === "loading" && !data}
          emptyTitle={t("adminQueues.emptyFailed")}
        />
      ) : null}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={t("adminQueues.jobDetail")}
        closeLabel={t("common.closeDialog")}
        description={detail ? `${detail.id} · ${detail.state}` : undefined}
        maxWidthClassName="max-w-2xl"
      >
        <div className="space-y-3">
          <p className="text-xs text-ink-muted">
            {t("adminQueues.state")}: {detail?.state ?? "—"} · #{detail?.attemptsMade ?? 0}
          </p>
          <pre className="max-h-[50vh] overflow-auto rounded-lg bg-surface-muted p-3 font-mono text-xs text-ink-muted">
            {detail ? JSON.stringify(detail.data, null, 2) : ""}
          </pre>
        </div>
      </Modal>
      <ConfirmDialog
        open={bulkConfirmOpen}
        onClose={() => setBulkConfirmOpen(false)}
        onConfirm={() => {
          setBulkConfirmOpen(false);
          void bulkRetry();
        }}
        title={t("adminQueues.bulkRetry")}
        description={t("adminQueues.confirmBulkRetry")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
      />
    </div>
  );
}

export function QueuesView() {
  const { t } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const queues = useApiResource<AdminQueueListResponse>("admin:queues", () =>
    apiClient.request<AdminQueueListResponse>("/api/v1/admin/queues"),
  );
  const active = selected ?? queues.data?.items[0]?.name ?? null;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t("admin.queues")}</h2>
        <div className="flex items-center gap-2">
          <label htmlFor="admin-queue-select" className="text-xs text-ink-subtle">
            {t("adminQueues.selectQueue")}
          </label>
          <Select
            id="admin-queue-select"
            value={active ?? ""}
            onChange={(event) => setSelected(event.target.value)}
          >
            {(queues.data?.items ?? []).map((queue) => (
              <option key={queue.name} value={queue.name}>
                {queue.name} ({queue.failed})
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              queues.reload();
              setRefreshTick((value) => value + 1);
            }}
            loading={queues.status === "loading"}
          >
            {t("adminCommon.refresh")}
          </Button>
        </div>
      </header>

      {queues.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(queues.error, t("adminCommon.error"), t)}
          onRetry={queues.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : active ? (
        <QueuePanel key={`${active}#${refreshTick}`} name={active} onChanged={queues.reload} />
      ) : queues.status === "success" ? (
        <EmptyState title={t("adminQueues.empty")} />
      ) : (
        <Skeleton className="h-24 w-full" />
      )}
    </section>
  );
}
