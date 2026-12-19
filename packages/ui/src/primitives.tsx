import { type ClassValue, clsx } from "clsx";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  const variantStyles = {
    primary: "bg-brand text-brand-foreground hover:bg-brand-hover shadow-xs",
    secondary: "border border-line bg-surface text-ink hover:bg-surface-muted",
    ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
    danger: "bg-danger text-danger-solid-foreground hover:bg-danger-hover shadow-xs",
  }[variant];

  const sizeStyles = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
  }[size];

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50",
        variantStyles,
        sizeStyles,
        className,
      )}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      {children}
    </button>
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-xl border border-line bg-surface p-5 shadow-xs", className)}
      {...props}
    />
  );
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info";
}

export function Badge({ variant = "default", className, ...props }: BadgeProps) {
  const styles = {
    default: "bg-surface-muted text-ink-muted",
    success: "bg-success-soft text-success-foreground ring-1 ring-success-line",
    warning: "bg-warning-soft text-warning-foreground ring-1 ring-warning-line",
    danger: "bg-danger-soft text-danger-foreground ring-1 ring-danger-line",
    info: "bg-accent-soft text-accent-foreground ring-1 ring-accent-line",
  }[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        styles,
        className,
      )}
      {...props}
    />
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function Input({ hasError = false, className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:outline-none focus:ring-2",
        hasError
          ? "border-danger focus:border-danger focus:ring-danger-line"
          : "border-line focus:border-brand focus:ring-line-strong",
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function Textarea({ hasError = false, className, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:outline-none focus:ring-2",
        hasError
          ? "border-danger focus:border-danger focus:ring-danger-line"
          : "border-line focus:border-brand focus:ring-line-strong",
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-line-strong disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}

export interface FilterFormProps {
  children: ReactNode;
  onSubmit: () => void;
  className?: string;
}

/** 统一筛选表单：负责 preventDefault 与响应式换行，避免每个页面重复。 */
export function FilterForm({ children, onSubmit, className }: FilterFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {children}
    </form>
  );
}

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
        {required ? <span className="ml-0.5 text-danger">*</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger-foreground">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-surface-muted", className)}
      {...props}
    />
  );
}

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  tone?: "default" | "accent" | "success" | "warning" | "danger";
  size?: "sm" | "md";
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  tone = "default",
  size = "sm",
  className,
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const percent = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  const fillColor = {
    default: "bg-brand",
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  }[tone];

  return (
    <div className={cn("space-y-1.5", className)}>
      {label || valueLabel ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="truncate text-ink-muted">{label}</span> : <span />}
          {valueLabel ? (
            <span className="shrink-0 font-medium tabular-nums text-ink">{valueLabel}</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full overflow-hidden rounded-full bg-surface-muted",
          size === "sm" ? "h-1.5" : "h-2",
        )}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-out", fillColor)}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export interface MetricStatProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  className?: string;
}

export function MetricStat({ label, value, hint, icon, className }: MetricStatProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-xs",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <p className="truncate text-xs font-medium text-ink-subtle">{label}</p>
        <p className="truncate text-2xl font-bold tracking-tight tabular-nums text-ink">{value}</p>
        {hint ? <p className="truncate text-xs text-ink-subtle">{hint}</p> : null}
      </div>
      {icon ? (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-muted">
          {icon}
        </div>
      ) : null}
    </div>
  );
}
