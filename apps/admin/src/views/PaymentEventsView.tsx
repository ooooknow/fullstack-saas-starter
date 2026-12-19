import type { AdminPaymentEventItem, AdminPaymentEventsListResponse } from "@app/contract";
import {
  Badge,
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
import { apiClient, formatDateTime, getErrorMessage, redactPayload } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { useI18n } from "../providers/I18nProvider";

const PAGE_SIZE = 10;

function formatAmount(
  amountTotal: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string {
  if (amountTotal == null) return "—";
  const code = currency?.toUpperCase() || "USD";
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code }).format(
      amountTotal / 100,
    );
  } catch {
    return `${(amountTotal / 100).toFixed(2)} ${code}`;
  }
}

/** 支付幂等日志审计：只读分页表 + 脱敏载荷展开。 */
export function PaymentEventsView() {
  const { t, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminPaymentEventItem | null>(null);
  const [providerFilter, setProviderFilter] = useState("ALL");
  const [eventTypeDraft, setEventTypeDraft] = useState("");
  const [eventType, setEventType] = useState("");

  const events = useApiResource<AdminPaymentEventsListResponse>(
    `admin:payment-events:${providerFilter}:${eventType}:${page}`,
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (providerFilter !== "ALL") params.set("provider", providerFilter);
      if (eventType) params.set("eventType", eventType);
      return apiClient.request<AdminPaymentEventsListResponse>(
        `/api/v1/admin/payment-events?${params.toString()}`,
      );
    },
  );

  function applyFilters() {
    setPage(1);
    setEventType(eventTypeDraft.trim());
  }

  function openPayload(event: AdminPaymentEventItem) {
    setSelected(event);
  }

  const columns: DataTableColumn<AdminPaymentEventItem>[] = [
    {
      key: "provider",
      header: t("adminPaymentEvents.provider"),
      render: (row) => <Badge variant="info">{row.provider}</Badge>,
    },
    {
      key: "eventType",
      header: t("adminPaymentEvents.eventType"),
      render: (row) => <span className="font-medium text-ink">{row.eventType}</span>,
    },
    {
      key: "providerEventId",
      header: t("adminPaymentEvents.providerEventId"),
      render: (row) => (
        <span className="block max-w-[240px] truncate font-mono text-xs text-ink-muted">
          {row.providerEventId}
        </span>
      ),
    },
    {
      key: "customer",
      header: t("adminPaymentEvents.customer"),
      render: (row) => (
        <span className="block max-w-[180px] truncate font-mono text-[11px] text-ink-subtle">
          {row.customerId ?? "—"}
        </span>
      ),
    },
    {
      key: "amount",
      header: t("adminPaymentEvents.amount"),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-xs text-ink-muted">
          {formatAmount(row.amountTotal, row.currency, locale)}
        </span>
      ),
    },
    {
      key: "processedAt",
      header: t("adminPaymentEvents.processedAt"),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDateTime(row.processedAt, locale)}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("adminUsers.actions"),
      render: (row) => (
        <Button size="sm" variant="ghost" onClick={() => openPayload(row)}>
          {t("adminPaymentEvents.payload")}
        </Button>
      ),
    },
  ];

  const meta = events.data?.pagination;
  const totalPages = meta ? Math.max(1, meta.totalPages) : 1;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t("admin.billing")}</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={events.reload}
          loading={events.status === "loading"}
        >
          {t("adminCommon.refresh")}
        </Button>
      </header>

      <FilterForm onSubmit={applyFilters}>
        <Select
          aria-label={t("adminPaymentEvents.provider")}
          value={providerFilter}
          onChange={(event) => {
            setPage(1);
            setProviderFilter(event.target.value);
          }}
        >
          <option value="ALL">{t("adminCommon.all")}</option>
          <option value="stripe">stripe</option>
        </Select>
        <Input
          className="h-9 w-full min-w-0 sm:w-56"
          aria-label={t("adminPaymentEvents.eventType")}
          placeholder={t("adminPaymentEvents.eventType")}
          value={eventTypeDraft}
          onChange={(event) => setEventTypeDraft(event.target.value)}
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
          emptyTitle={t("adminPaymentEvents.empty")}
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
        title={t("adminPaymentEvents.payload")}
        closeLabel={t("common.closeDialog")}
        description={selected ? `${selected.eventType} · ${selected.provider}` : undefined}
        maxWidthClassName="max-w-2xl"
      >
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-surface-muted p-3 font-mono text-xs leading-relaxed text-ink-muted">
          {selected ? JSON.stringify(redactPayload(selected.payload), null, 2) : ""}
        </pre>
      </Modal>
    </section>
  );
}
