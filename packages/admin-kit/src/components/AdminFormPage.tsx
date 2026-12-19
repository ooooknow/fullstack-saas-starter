import { FormActions } from "@app/ui";
import type { FormEvent, ReactNode } from "react";
import { AdminPage } from "./AdminPage.js";

export interface AdminFormPageProps {
  title: string;
  description?: string;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  cancelLabel?: string;
  onCancel?: () => void;
  loading?: boolean;
  disabled?: boolean;
  error?: string | null;
}

export function AdminFormPage({
  title,
  description,
  children,
  onSubmit,
  submitLabel,
  cancelLabel,
  onCancel,
  loading,
  disabled,
  error,
}: AdminFormPageProps) {
  return (
    <AdminPage title={title} description={description}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-xs text-danger-foreground"
          >
            {error}
          </p>
        ) : null}
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">{children}</div>
        <FormActions
          submitLabel={submitLabel}
          cancelLabel={cancelLabel}
          onCancel={onCancel}
          loading={loading}
          disabled={disabled}
        />
      </form>
    </AdminPage>
  );
}
