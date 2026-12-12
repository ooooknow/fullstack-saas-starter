import { getThemeInitScript } from "@starter/ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "../providers/AppProviders";
import "./globals.css";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3100";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "Full-Stack SaaS Starter (PC + H5)",
    template: "%s | Full-Stack SaaS Starter",
  },
  description:
    "AI-Native Full-Stack TypeScript SaaS Monorepo Template (Fastify 5 + Drizzle + Next.js 16 + Tailwind 4 + Vite 8 Admin)",
  openGraph: {
    type: "website",
    siteName: "Full-Stack SaaS Starter",
    title: "Full-Stack SaaS Starter — Commercial SaaS Baseline",
    description:
      "Production-ready TypeScript monorepo sharing Zod 4 contracts across Next.js 16, Fastify 5, Drizzle ORM, and Vite 8 Admin.",
    url: APP_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Full-Stack SaaS Starter — Commercial SaaS Baseline",
    description:
      "AI-Native full-stack SaaS baseline with unified contracts, auth, quotas, i18n, and themes.",
  },
  robots: {
    index: true,
    follow: true,
  },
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
