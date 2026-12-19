"use client";

import { ImageOff } from "lucide-react";
import { useState } from "react";
import { Modal } from "./feedback.js";
import { cn } from "./primitives.js";

export interface ImagePreviewProps {
  src?: string | null;
  alt: string;
  closeLabel: string;
  className?: string;
  thumbnailClassName?: string;
}

export function ImagePreview({
  src,
  alt,
  closeLabel,
  className,
  thumbnailClassName,
}: ImagePreviewProps) {
  const [open, setOpen] = useState(false);

  if (!src) {
    return (
      <span
        role="img"
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-ink-subtle",
          className,
        )}
        aria-label={alt}
      >
        <ImageOff className="h-4 w-4" />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className={cn("block cursor-zoom-in overflow-hidden rounded-lg", className)}
        onClick={() => setOpen(true)}
      >
        <img
          src={src}
          alt={alt}
          className={cn("h-9 w-9 rounded-lg object-cover", thumbnailClassName)}
        />
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={alt}
        closeLabel={closeLabel}
        maxWidthClassName="max-w-3xl"
      >
        <img src={src} alt={alt} className="max-h-[70vh] w-full rounded-lg object-contain" />
      </Modal>
    </>
  );
}
