"use client";

import { Button, Modal, UploadField } from "@app/ui";
import { useState } from "react";
import { csvToRecords } from "../lib/csv.js";

export interface ImportDialogLabels {
  title: string;
  choose: string;
  drag: string;
  hint: string;
  invalidType: string;
  tooLarge: string;
  preview: string;
  empty: string;
  confirm: string;
  cancel: string;
  close: string;
}

export interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  labels: ImportDialogLabels;
  onImport: (rows: Record<string, string>[]) => void | Promise<void>;
}

export function ImportDialog({ open, onClose, labels, onImport }: ImportDialogProps) {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [loading, setLoading] = useState(false);

  async function handleFile(file: File) {
    const text = await file.text();
    setRows(csvToRecords(text));
  }

  const headers = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.title}
      closeLabel={labels.close}
      maxWidthClassName="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button
            size="sm"
            loading={loading}
            disabled={rows.length === 0}
            onClick={async () => {
              setLoading(true);
              try {
                await onImport(rows);
                setRows([]);
                onClose();
              } finally {
                setLoading(false);
              }
            }}
          >
            {labels.confirm}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <UploadField
          labels={labels}
          accept=".csv,text/csv"
          maxSizeBytes={2 * 1024 * 1024}
          onSelect={(file) => void handleFile(file)}
        />
        {rows.length === 0 ? (
          <p className="text-xs text-ink-subtle">{labels.empty}</p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink">{labels.preview}</p>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead className="border-b border-line bg-surface-subtle text-ink-muted">
                  <tr>
                    {headers.map((header) => (
                      <th key={header} className="px-2 py-2">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.slice(0, 5).map((row) => (
                    <tr key={JSON.stringify(row)}>
                      {headers.map((header) => (
                        <td key={header} className="px-2 py-2 text-ink-muted">
                          {row[header]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
