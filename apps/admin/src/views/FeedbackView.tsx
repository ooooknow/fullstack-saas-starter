import type {
  AdminFeedbackListResponse,
  FeedbackItem,
  FeedbackStatus,
  FeedbackType,
} from "@app/contract";
import type { MessageKey } from "@app/i18n";
import {
  Badge,
  Button,
  DataTable,
  type DataTableColumn,
  ErrorState,
  Modal,
  Pagination,
  Select,
  Textarea,
  useToast,
} from "@app/ui";
import { useState } from "react";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider";
import { useI18n } from "../providers/I18nProvider";

const PAGE_SIZE = 10;

const TYPE_KEY: Record<FeedbackType, MessageKey> = {
  BUG: "adminFeedback.type.BUG",
  IDEA: "adminFeedback.type.IDEA",
  OTHER: "adminFeedback.type.OTHER",
};
const STATUS_KEY: Record<FeedbackStatus, MessageKey> = {
  OPEN: "adminFeedback.status.OPEN",
  RESOLVED: "adminFeedback.status.RESOLVED",
};

export function FeedbackView() {
  const { t, locale } = useI18n();
  const { pushToast } = useToast();
  const { runWithMfaStepUp } = useAdminAuth();
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | "ALL">("ALL");
  const [typeFilter, setTypeFilter] = useState<FeedbackType | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FeedbackItem | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const feedback = useApiResource<AdminFeedbackListResponse>(
    `admin:feedback:${statusFilter}:${typeFilter}:${page}`,
    () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      return apiClient.request<AdminFeedbackListResponse>(
        `/api/v1/admin/feedback?${params.toString()}`,
      );
    },
  );

  function openUpdate(item: FeedbackItem) {
    setSelected(item);
    setNote(item.adminNote ?? "");
  }

  async function updateStatus(item: FeedbackItem, status: FeedbackStatus) {
    setSaving(true);
    try {
      await runWithMfaStepUp(() =>
        apiClient.request(`/api/v1/admin/feedback/${encodeURIComponent(item.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ status, adminNote: note.trim() || null }),
        }),
      );
      pushToast({ title: t("adminFeedback.updated"), variant: "success" });
      setSelected(null);
      feedback.reload();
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

  const columns: DataTableColumn<FeedbackItem>[] = [
    {
      key: "type",
      header: t("adminFeedback.type"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant={row.type === "BUG" ? "danger" : "info"}>{t(TYPE_KEY[row.type])}</Badge>
          <Badge variant={row.status === "OPEN" ? "warning" : "success"}>
            {t(STATUS_KEY[row.status])}
          </Badge>
        </div>
      ),
    },
    {
      key: "content",
      header: t("adminFeedback.content"),
      render: (row) => (
        <div className="min-w-0">
          <p className="line-clamp-2 max-w-[360px] text-xs text-ink">{row.content}</p>
          <p className="text-[11px] tabular-nums text-ink-subtle">
            {formatDateTime(row.createdAt, locale)}
          </p>
        </div>
      ),
    },
    {
      key: "user",
      header: t("adminFeedback.user"),
      render: (row) => (
        <span className="block max-w-[200px] truncate text-xs">{row.userEmail ?? "—"}</span>
      ),
    },
    {
      key: "actions",
      header: t("adminUsers.actions"),
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => openUpdate(row)}>
          {row.status === "OPEN" ? t("adminFeedback.resolve") : t("adminFeedback.reopen")}
        </Button>
      ),
    },
  ];

  const meta = feedback.data?.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t("adminFeedback.title")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label={t("adminFeedback.status")}
            value={statusFilter}
            onChange={(event) => {
              setPage(1);
              setStatusFilter(event.target.value as FeedbackStatus | "ALL");
            }}
          >
            <option value="ALL">{t("adminUsers.allStatus")}</option>
            <option value="OPEN">{t("adminFeedback.status.OPEN")}</option>
            <option value="RESOLVED">{t("adminFeedback.status.RESOLVED")}</option>
          </Select>
          <Select
            aria-label={t("adminFeedback.type")}
            value={typeFilter}
            onChange={(event) => {
              setPage(1);
              setTypeFilter(event.target.value as FeedbackType | "ALL");
            }}
          >
            <option value="ALL">{t("adminCommon.all")}</option>
            <option value="BUG">{t("adminFeedback.type.BUG")}</option>
            <option value="IDEA">{t("adminFeedback.type.IDEA")}</option>
            <option value="OTHER">{t("adminFeedback.type.OTHER")}</option>
          </Select>
        </div>
      </header>

      {feedback.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(feedback.error, t("adminCommon.error"), t)}
          onRetry={feedback.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={feedback.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={feedback.status === "loading" && !feedback.data}
          emptyTitle={t("adminFeedback.empty")}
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

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={t("adminFeedback.note")}
        closeLabel={t("common.closeDialog")}
        description={selected?.userEmail ?? undefined}
        maxWidthClassName="max-w-lg"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSelected(null)}>
              {t("common.cancel")}
            </Button>
            {selected?.status === "OPEN" ? (
              <Button
                size="sm"
                loading={saving}
                onClick={() => void updateStatus(selected, "RESOLVED")}
              >
                {t("adminFeedback.resolve")}
              </Button>
            ) : selected ? (
              <Button
                size="sm"
                variant="secondary"
                loading={saving}
                onClick={() => void updateStatus(selected, "OPEN")}
              >
                {t("adminFeedback.reopen")}
              </Button>
            ) : null}
          </>
        }
      >
        <div className="space-y-3">
          <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-subtle p-3 text-xs text-ink-muted">
            {selected?.content}
          </p>
          <Textarea
            rows={4}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("adminFeedback.note")}
          />
        </div>
      </Modal>
    </section>
  );
}
