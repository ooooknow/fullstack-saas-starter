import type { AdminAuditLogItem, AdminAuditLogsListResponse } from "@app/contract";
import {
  Button,
  DataTable,
  type DataTableColumn,
  ErrorState,
  FilterForm,
  Input,
  Modal,
  Pagination,
  Select,
} from "@app/ui";
import { useState } from "react";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { useI18n } from "../providers/I18nProvider";

const PAGE_SIZE = 20;

/** Admin 操作审计：只读分页 + 详情 JSON 展开。 */
export function AuditView() {
  const { t, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminAuditLogItem | null>(null);
  const [actionDraft, setActionDraft] = useState("");
  const [actorEmailDraft, setActorEmailDraft] = useState("");
  const [targetType, setTargetType] = useState("ALL");
  const [action, setAction] = useState("");
  const [actorEmail, setActorEmail] = useState("");

  const logs = useApiResource<AdminAuditLogsListResponse>(
    `admin:audit:${action}:${actorEmail}:${targetType}:${page}`,
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (action) params.set("action", action);
      if (actorEmail) params.set("actorEmail", actorEmail);
      if (targetType !== "ALL") params.set("targetType", targetType);
      return apiClient.request<AdminAuditLogsListResponse>(
        `/api/v1/admin/audit-logs?${params.toString()}`,
      );
    },
  );

  function applyFilters() {
    setPage(1);
    setAction(actionDraft.trim());
    setActorEmail(actorEmailDraft.trim());
  }

  const columns: DataTableColumn<AdminAuditLogItem>[] = [
    {
      key: "time",
      header: t("adminAudit.time"),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-xs text-ink-muted">
          {formatDateTime(row.createdAt, locale)}
        </span>
      ),
    },
    {
      key: "actor",
      header: t("adminAudit.actor"),
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-ink">{row.actorEmail}</p>
          <p className="truncate text-[11px] text-ink-subtle">{row.actorId ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: t("adminAudit.action"),
      render: (row) => <span className="font-mono text-xs text-ink">{row.action}</span>,
    },
    {
      key: "target",
      header: t("adminAudit.target"),
      render: (row) => (
        <span className="block max-w-[220px] truncate font-mono text-xs text-ink-muted">
          {row.targetType}:{row.targetId}
        </span>
      ),
    },
    {
      key: "requestId",
      header: t("adminAudit.requestId"),
      render: (row) => (
        <span className="block max-w-[180px] truncate font-mono text-[11px] text-ink-subtle">
          {row.requestId ?? "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("adminAudit.metadata"),
      render: (row) => (
        <Button size="sm" variant="ghost" onClick={() => setSelected(row)}>
          {t("adminAudit.metadata")}
        </Button>
      ),
    },
  ];

  const meta = logs.data?.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink">{t("adminAudit.title")}</h2>
          <p className="text-xs text-ink-subtle">{t("adminAudit.desc")}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={logs.reload}
          loading={logs.status === "loading"}
        >
          {t("adminCommon.refresh")}
        </Button>
      </header>

      <FilterForm onSubmit={applyFilters}>
        <Input
          className="h-9 w-full min-w-0 sm:w-48"
          aria-label={t("adminAudit.action")}
          placeholder={t("adminAudit.action")}
          value={actionDraft}
          onChange={(event) => setActionDraft(event.target.value)}
        />
        <Input
          className="h-9 w-full min-w-0 sm:w-56"
          type="search"
          aria-label={t("adminAudit.actor")}
          placeholder={t("adminAudit.actor")}
          value={actorEmailDraft}
          onChange={(event) => setActorEmailDraft(event.target.value)}
        />
        <Select
          aria-label={t("adminAudit.target")}
          value={targetType}
          onChange={(event) => {
            setPage(1);
            setTargetType(event.target.value);
          }}
        >
          <option value="ALL">{t("adminCommon.all")}</option>
          <option value="user">user</option>
          <option value="content">content</option>
          <option value="feedback">feedback</option>
          <option value="queue">queue</option>
          <option value="settings">settings</option>
        </Select>
        <Button type="submit" size="sm" variant="secondary">
          {t("adminUsers.search")}
        </Button>
      </FilterForm>

      {logs.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(logs.error, t("adminCommon.error"), t)}
          onRetry={logs.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={logs.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={logs.status === "loading" && !logs.data}
          emptyTitle={t("adminAudit.empty")}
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
        title={t("adminAudit.metadata")}
        closeLabel={t("common.closeDialog")}
        description={
          selected ? `${selected.action} · ${selected.targetType}:${selected.targetId}` : undefined
        }
        maxWidthClassName="max-w-2xl"
      >
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-surface-muted p-3 font-mono text-xs leading-relaxed text-ink-muted">
          {selected ? JSON.stringify(selected.metadata, null, 2) : ""}
        </pre>
      </Modal>
    </section>
  );
}
