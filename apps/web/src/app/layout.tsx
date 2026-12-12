import { getThemeInitScript } from "@starter/ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "../providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "Full-Stack SaaS Starter (PC + H5)",
  description:
    "AI-Native Full-Stack TypeScript SaaS Monorepo Template (Fastify 5 + Drizzle + Next.js 16 + Tailwind 4 + Vite 8 Admin)",
};

const THEME_INIT_SCRIPT = getThemeInitScript("starter:theme");

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static inline theme bootstrap to prevent dark-mode FOUC */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen overflow-x-clip bg-canvas text-ink antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
