"use client";

import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "./primitives.js";
import { isThemeMode, type ResolvedTheme, type ThemeMode } from "./theme-script.js";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeClass(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (next: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  storageKey?: string;
  defaultMode?: ThemeMode;
  children: ReactNode;
}

export function ThemeProvider({
  storageKey = "app:theme",
  defaultMode = "system",
  children,
}: ThemeProviderProps) {
  const [mode, setModeState] = useState<ThemeMode>(defaultMode);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    const initial = isThemeMode(stored) ? stored : defaultMode;
    setModeState(initial);
    const nextResolved = initial === "system" ? getSystemTheme() : initial;
    setResolvedTheme(nextResolved);
    applyThemeClass(nextResolved);
    setHydrated(true);
  }, [storageKey, defaultMode]);

  useEffect(() => {
    if (!hydrated) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const nextResolved = mode === "system" ? (media.matches ? "dark" : "light") : mode;
      setResolvedTheme(nextResolved);
      applyThemeClass(nextResolved);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [hydrated, mode]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      window.localStorage.setItem(storageKey, next);
      const nextResolved = next === "system" ? getSystemTheme() : next;
      setResolvedTheme(nextResolved);
      applyThemeClass(nextResolved);
    },
    [storageKey],
  );

  const value = useMemo(() => ({ mode, resolvedTheme, setMode }), [mode, resolvedTheme, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}

export interface ThemeSwitcherLabels {
  light?: string;
  dark?: string;
  system?: string;
  ariaLabel?: string;
}

export interface ThemeSwitcherProps {
  mode: ThemeMode;
  onChange: (next: ThemeMode) => void;
  labels?: ThemeSwitcherLabels;
  className?: string;
}

export function ThemeSwitcher({ mode, onChange, labels, className }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const options: { value: ThemeMode; label: string; icon: ReactNode }[] = [
    { value: "light", label: labels?.light ?? "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { value: "dark", label: labels?.dark ?? "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    {
      value: "system",
      label: labels?.system ?? "System",
      icon: <Monitor className="h-3.5 w-3.5" />,
    },
  ];

  const current = options.find((o) => o.value === mode) ?? options[2];

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={labels?.ariaLabel ?? "Switch color theme"}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="shrink-0 text-ink-subtle">{current?.icon}</span>
        <span className="hidden sm:inline">{current?.label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 shrink-0 text-ink-subtle transition-transform duration-150",
            open ? "rotate-180" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-40 mt-1.5 min-w-[132px] rounded-xl border border-line bg-surface p-1 shadow-lg"
        >
          {options.map((opt) => {
            const active = opt.value === mode;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  onChange(opt.value);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  active
                    ? "bg-surface-muted text-ink"
                    : "text-ink-muted hover:bg-surface-muted/70 hover:text-ink",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="shrink-0 text-ink-subtle">{opt.icon}</span>
                  <span>{opt.label}</span>
                </span>
                {active ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
