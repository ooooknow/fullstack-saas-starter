import { Button, cn } from "./primitives.js";

export interface PaginationLabels {
  total: string;
  page: string;
  previous: string;
  next: string;
}

export interface PaginationProps {
  page: number;
  totalPages: number;
  hasNext: boolean;
  onPageChange: (page: number) => void;
  labels: PaginationLabels;
  className?: string;
}

/** Admin/Web 通用分页条：页码按钮带可读 aria-label，自动夹取边界。 */
export function Pagination({
  page,
  totalPages,
  hasNext,
  onPageChange,
  labels,
  className,
}: PaginationProps) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <p className="text-xs tabular-nums text-ink-subtle">{labels.total}</p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          aria-label={labels.previous}
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          ‹
        </Button>
        <span className="text-xs tabular-nums text-ink-muted">{labels.page}</span>
        <Button
          size="sm"
          variant="secondary"
          aria-label={labels.next}
          disabled={!hasNext}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          ›
        </Button>
      </div>
    </div>
  );
}
