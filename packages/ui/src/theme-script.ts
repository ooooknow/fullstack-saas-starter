export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Generates an inline anti-FOUC bootstrap script for `<head>` so dark mode never flashes white on reload.
 * Pure server-safe utility (no `"use client"` boundary) so Next.js Server Components can call it directly.
 */
export function getThemeInitScript(storageKey: string): string {
  const safeKey = JSON.stringify(storageKey);
  return `(function(){try{var m=localStorage.getItem(${safeKey});var d=m==="dark"||(m!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
}
