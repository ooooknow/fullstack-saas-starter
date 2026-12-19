"use client";

import { ImagePlus, UploadCloud } from "lucide-react";
import { useId, useRef, useState } from "react";
import { cn } from "./primitives.js";

export interface UploadFieldLabels {
  choose: string;
  drag: string;
  hint: string;
  invalidType: string;
  tooLarge: string;
}

export interface UploadFieldProps {
  labels: UploadFieldLabels;
  accept?: string;
  maxSizeBytes?: number;
  disabled?: boolean;
  loading?: boolean;
  previewUrl?: string | null;
  previewAlt?: string;
  onSelect: (file: File) => void;
  className?: string;
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  return accept.split(",").some((raw) => {
    const rule = raw.trim().toLowerCase();
    if (!rule) return false;
    if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith("/*")) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
    return file.type.toLowerCase() === rule;
  });
}

export function UploadField({
  labels,
  accept,
  maxSizeBytes,
  disabled = false,
  loading = false,
  previewUrl,
  previewAlt,
  onSelect,
  className,
}: UploadFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const busy = disabled || loading;

  function pick(file: File | undefined) {
    if (!file || busy) return;
    setLocalError(null);
    if (!matchesAccept(file, accept)) {
      setLocalError(labels.invalidType);
      return;
    }
    if (maxSizeBytes && file.size > maxSizeBytes) {
      setLocalError(labels.tooLarge);
      return;
    }
    onSelect(file);
  }

  return (
    <div className={cn("space-y-2", className)}>
      <label
        htmlFor={inputId}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface-subtle px-4 py-6 text-center transition-colors",
          dragOver && "border-brand bg-brand-soft",
          busy && "cursor-not-allowed opacity-60",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          pick(event.dataTransfer.files?.[0]);
        }}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={previewAlt ?? ""}
            className="h-20 w-20 rounded-lg object-cover"
          />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-ink-muted">
            {accept?.includes("image") ? (
              <ImagePlus className="h-5 w-5" />
            ) : (
              <UploadCloud className="h-5 w-5" />
            )}
          </span>
        )}
        <span className="text-xs font-medium text-ink">{labels.choose}</span>
        <span className="text-[11px] text-ink-subtle">{labels.drag}</span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          disabled={busy}
          className="sr-only"
          onChange={(event) => {
            pick(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      <p className="text-[11px] text-ink-subtle">{labels.hint}</p>
      {localError ? (
        <p role="alert" className="text-[11px] text-danger-foreground">
          {localError}
        </p>
      ) : null}
    </div>
  );
}
