import type {
  AdminFeedbackListResponse,
  FeedbackItem,
  FeedbackStatus,
  FeedbackType,
} from "@app/contract";
import type { MessageKey } from "@app/i18n";
import { Button, type DataTableColumn, Modal, Select, StatusBadge, Textarea } from "@app/ui";
import { useState } from "react";
import { AdminListPage } from "../components/AdminListPage";
import { BulkActionBar } from "../components/BulkActionBar";
import { ExportButton } from "../components/ExportButton";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import type { ExportColumn } from "../lib/export";
import { PermissionGate } from "../lib/permissions";
import { useAdminList } from "../lib/use-admin-list";
import { useAdminMutation } from "../lib/use-admin-mutation";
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
  const [selected, setSelected] = useState<FeedbackItem | null>(null);
  const [note, setNote] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const feedback = useAdminList<
    { status: FeedbackStatus | "ALL"; type: FeedbackType | "ALL" },
    AdminFeedbackListResponse
  >({
    queryKey: "admin:feedback",
    initialFilters: { status: "ALL", type: "ALL" },
    pageSize: PAGE_SIZE,
    request: ({ filters, page, pageSize }) => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (filters.status !== "ALL") params.set("status", filters.status);
      if (filters.type !== "ALL") params.set("type", filters.type);
      return apiClient.request<AdminFeedbackListResponse>(
        `/api/v1/admin/feedback?${params.toString()}`,
      );
    },
  });

  const update = useAdminMutation<{ item: FeedbackItem; status: FeedbackStatus }, void>({
    request: ({ item, status }) =>
      apiClient.request(`/api/v1/admin/feedback/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status, adminNote: note.trim() || null }),
      }),
    successTitle: t("adminFeedback.updated"),
    errorFallback: t("adminCommon.error"),
    onSuccess: () => {
      setSelected(null);
      feedback.reload();
    },
  });

  const bulkResolve = useAdminMutation<FeedbackItem[], number>({
    request: async (items) => {
      for (const item of items) {
        await apiClient.request(`/api/v1/admin/feedback/${encodeURIComponent(item.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "RESOLVED", adminNote: item.adminNote ?? null }),
        });
      }
      return items.length;
    },
    successTitle: (count) => t("adminFeedback.bulkResolved", { count }),
    onSuccess: () => {
      setSelectedKeys(new Set());
      feedback.reload();
    },
  });

  function openUpdate(item: FeedbackItem) {
    setSelected(item);
    setNote(item.adminNote ?? "");
  }

  const columns: DataTableColumn<FeedbackItem>[] = [
    {
      key: "type",
      header: t("adminFeedback.type"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <StatusBadge
            label={t(TYPE_KEY[row.type])}
            tone={row.type === "BUG" ? "danger" : row.type === "IDEA" ? "info" : "default"}
          />
          <StatusBadge
            label={t(STATUS_KEY[row.status])}
            tone={row.status === "OPEN" ? "warning" : "success"}
          />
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
        <PermissionGate permission="feedback.write" fallback={<span>—</span>}>
          <Button size="sm" variant="secondary" onClick={() => openUpdate(row)}>
            {row.status === "OPEN" ? t("adminFeedback.resolve") : t("adminFeedback.reopen")}
          </Button>
        </PermissionGate>
      ),
    },
  ];

  const exportColumns: ExportColumn<FeedbackItem>[] = [
    { key: "id", header: "ID", value: (row) => row.id },
    { key: "type", header: t("adminFeedback.type"), value: (row) => t(TYPE_KEY[row.type]) },
    {
      key: "status",
      header: t("adminFeedback.status"),
      value: (row) => t(STATUS_KEY[row.status]),
    },
    { key: "content", header: t("adminFeedback.content"), value: (row) => row.content },
    { key: "userEmail", header: t("adminFeedback.user"), value: (row) => row.userEmail ?? "" },
    { key: "createdAt", header: "Created", value: (row) => row.createdAt },
    { key: "adminNote", header: t("adminFeedback.note"), value: (row) => row.adminNote ?? "" },
  ];

  const meta = feedback.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <>
      <AdminListPage
        title={t("adminFeedback.title")}
        actions={
          <>
            <Select
              aria-label={t("adminFeedback.status")}
              value={feedback.filters.status}
              onChange={(event) =>
                feedback.setFilter("status", event.target.value as FeedbackStatus | "ALL")
              }
            >
              <option value="ALL">{t("adminUsers.allStatus")}</option>
              <option value="OPEN">{t("adminFeedback.status.OPEN")}</option>
              <option value="RESOLVED">{t("adminFeedback.status.RESOLVED")}</option>
            </Select>
            <Select
              aria-label={t("adminFeedback.type")}
              value={feedback.filters.type}
              onChange={(event) =>
                feedback.setFilter("type", event.target.value as FeedbackType | "ALL")
              }
            >
              <option value="ALL">{t("adminCommon.all")}</option>
              <option value="BUG">{t("adminFeedback.type.BUG")}</option>
              <option value="IDEA">{t("adminFeedback.type.IDEA")}</option>
              <option value="OTHER">{t("adminFeedback.type.OTHER")}</option>
            </Select>
            <ExportButton
              rows={feedback.data?.items ?? []}
              columns={exportColumns}
              filename="feedback.csv"
              label={t("adminFeedback.export")}
            />
          </>
        }
        columns={columns}
        rows={feedback.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={feedback.status === "loading" && !feedback.data}
        emptyTitle={t("adminFeedback.empty")}
        error={feedback.status === "error" ? feedback.error : null}
        errorTitle={t("common.loadFailed")}
        errorMessage={getErrorMessage(feedback.error, t("adminCommon.error"), t)}
        onRetry={feedback.reload}
        retryLabel={t("adminCommon.retry")}
        pagination={meta}
        onPageChange={feedback.setPage}
        paginationLabels={
          meta
            ? {
                total: t("adminCommon.total", { total: meta.total }),
                page: t("adminCommon.page", { page: meta.page, totalPages }),
                previous: t("adminCommon.previousPage"),
                next: t("adminCommon.nextPage"),
              }
            : undefined
        }
        selection={{
          selectedKeys,
          onChange: setSelectedKeys,
          selectAllLabel: t("adminFeedback.selectAll"),
          selectRowLabel: (row) => t("adminFeedback.selectRow", { id: (row as FeedbackItem).id }),
        }}
        bulkActions={
          <BulkActionBar
            selectedCount={selectedKeys.size}
            selectedLabel={t("adminFeedback.selectedCount", { count: selectedKeys.size })}
            totalLabel={t("adminFeedback.totalCount", { total: feedback.data?.items.length ?? 0 })}
            clearLabel={t("adminFeedback.clearSelection")}
            onClear={() => setSelectedKeys(new Set())}
          >
            <Button
              size="sm"
              loading={bulkResolve.loading}
              onClick={() => {
                const items = (feedback.data?.items ?? []).filter((item) =>
                  selectedKeys.has(item.id),
                );
                if (items.length > 0) void bulkResolve.mutate(items);
              }}
            >
              {t("adminFeedback.bulkResolve")}
            </Button>
          </BulkActionBar>
        }
      />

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
            <PermissionGate permission="feedback.write">
              {selected?.status === "OPEN" ? (
                <Button
                  size="sm"
                  loading={update.loading}
                  onClick={() =>
                    selected && void update.mutate({ item: selected, status: "RESOLVED" })
                  }
                >
                  {t("adminFeedback.resolve")}
                </Button>
              ) : selected ? (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={update.loading}
                  onClick={() => void update.mutate({ item: selected, status: "OPEN" })}
                >
                  {t("adminFeedback.reopen")}
                </Button>
              ) : null}
            </PermissionGate>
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
            aria-label={t("adminFeedback.note")}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </Modal>
    </>
  );
}
