import type { AdminAuthEventItem, AdminAuthEventsListResponse } from "@app/contract";
import {
  Badge,
  Button,
  DataTable,
  type DataTableColumn,
  ErrorState,
  FilterForm,
  Input,
  Pagination,
  Select,
} from "@app/ui";
import { useState } from "react";
import { apiClient, formatDateTime, getErrorMessage } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { useI18n } from "../providers/I18nProvider";

const PAGE_SIZE = 20;

export function SecurityView() {
  const { t, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [resultFilter, setResultFilter] = useState<"ALL" | "SUCCESS" | "FAILURE">("ALL");
  const [reasonDraft, setReasonDraft] = useState("");
  const [reason, setReason] = useState("");
  const events = useApiResource<AdminAuthEventsListResponse>(
    `admin:auth-events:${resultFilter}:${reason}:${page}`,
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (resultFilter !== "ALL") params.set("result", resultFilter);
      if (reason) params.set("reason", reason);
      return apiClient.request<AdminAuthEventsListResponse>(
        `/api/v1/admin/auth-events?${params.toString()}`,
      );
    },
  );

  function applyFilters() {
    setPage(1);
    setReason(reasonDraft.trim());
  }

  const columns: DataTableColumn<AdminAuthEventItem>[] = [
    {
      key: "time",
      header: t("adminSecurity.time"),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-xs text-ink-muted">
          {formatDateTime(row.createdAt, locale)}
        </span>
      ),
    },
    {
      key: "result",
      header: t("adminSecurity.result"),
      render: (row) => (
        <Badge variant={row.result === "SUCCESS" ? "success" : "danger"}>
          {t(
            row.result === "SUCCESS"
              ? "adminSecurity.resultSuccess"
              : "adminSecurity.resultFailure",
          )}
        </Badge>
      ),
    },
    {
      key: "reason",
      header: t("adminSecurity.reason"),
      render: (row) => <span className="font-mono text-xs text-ink">{row.reason ?? "—"}</span>,
    },
    {
      key: "user",
      header: t("adminSecurity.user"),
      render: (row) => (
        <span className="block max-w-[200px] truncate font-mono text-[11px] text-ink-subtle">
          {row.userId ?? row.emailHash ?? "—"}
        </span>
      ),
    },
    {
      key: "ip",
      header: t("adminSecurity.ip"),
      render: (row) => (
        <span className="font-mono text-[11px] text-ink-subtle">{row.ip ?? "—"}</span>
      ),
    },
  ];

  const meta = events.data?.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink">{t("adminSecurity.title")}</h2>
          <p className="text-xs text-ink-subtle">{t("adminSecurity.desc")}</p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          loading={events.status === "loading"}
          onClick={events.reload}
        >
          {t("adminCommon.refresh")}
        </Button>
      </header>

      <FilterForm onSubmit={applyFilters}>
        <Select
          aria-label={t("adminSecurity.result")}
          value={resultFilter}
          onChange={(event) => {
            setPage(1);
            setResultFilter(event.target.value as "ALL" | "SUCCESS" | "FAILURE");
          }}
        >
          <option value="ALL">{t("adminCommon.all")}</option>
          <option value="SUCCESS">{t("adminSecurity.resultSuccess")}</option>
          <option value="FAILURE">{t("adminSecurity.resultFailure")}</option>
        </Select>
        <Input
          className="h-9 w-full min-w-0 sm:w-56"
          aria-label={t("adminSecurity.reason")}
          placeholder={t("adminSecurity.reason")}
          value={reasonDraft}
          onChange={(event) => setReasonDraft(event.target.value)}
        />
        <Button type="submit" size="sm" variant="secondary">
          {t("adminUsers.search")}
        </Button>
      </FilterForm>

      {events.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(events.error, t("adminCommon.error"), t)}
          onRetry={events.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={events.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={events.status === "loading" && !events.data}
          emptyTitle={t("adminSecurity.empty")}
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
    </section>
  );
}
