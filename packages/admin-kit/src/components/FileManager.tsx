import { Button, DataTable, type DataTableColumn, EmptyState, ImagePreview } from "@app/ui";

export interface AdminFileItem {
  id: string;
  name: string;
  url?: string | null;
  sizeBytes?: number | null;
  mimeType?: string | null;
  uploadedAt?: string | null;
}

export interface FileManagerLabels {
  name: string;
  size: string;
  type: string;
  uploadedAt: string;
  preview: string;
  delete: string;
  empty: string;
  close: string;
  actions: string;
}

export interface FileManagerProps {
  files: readonly AdminFileItem[];
  labels: FileManagerLabels;
  onDelete?: (file: AdminFileItem) => void;
  onSelect?: (file: AdminFileItem) => void;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

export function FileManager({ files, labels, onDelete, onSelect }: FileManagerProps) {
  if (files.length === 0) {
    return <EmptyState title={labels.empty} />;
  }

  const columns: DataTableColumn<AdminFileItem>[] = [
    {
      key: "name",
      header: labels.name,
      render: (file) => (
        <div className="flex min-w-0 items-center gap-2">
          {file.url && file.mimeType?.startsWith("image/") ? (
            <ImagePreview src={file.url} alt={file.name} closeLabel={labels.close} />
          ) : null}
          <button
            type="button"
            className="truncate text-left text-xs text-ink hover:underline"
            onClick={() => onSelect?.(file)}
          >
            {file.name}
          </button>
        </div>
      ),
    },
    { key: "size", header: labels.size, render: (file) => formatBytes(file.sizeBytes) },
    { key: "type", header: labels.type, render: (file) => file.mimeType ?? "—" },
    { key: "uploadedAt", header: labels.uploadedAt, render: (file) => file.uploadedAt ?? "—" },
    {
      key: "actions",
      header: labels.actions,
      render: (file) =>
        onDelete ? (
          <Button size="sm" variant="ghost" onClick={() => onDelete(file)}>
            {labels.delete}
          </Button>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={files}
      rowKey={(file) => file.id}
      emptyTitle={labels.empty}
    />
  );
}
