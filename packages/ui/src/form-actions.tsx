import { Button } from "./primitives.js";

export interface FormActionsProps {
  submitLabel: string;
  cancelLabel?: string;
  onCancel?: () => void;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export function FormActions({
  submitLabel,
  cancelLabel,
  onCancel,
  loading = false,
  disabled = false,
  className,
}: FormActionsProps) {
  return (
    <div className={className ?? "flex flex-wrap items-center justify-end gap-2"}>
      {cancelLabel && onCancel ? (
        <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
      ) : null}
      <Button type="submit" size="sm" loading={loading} disabled={disabled}>
        {submitLabel}
      </Button>
    </div>
  );
}
