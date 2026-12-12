import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "../providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "Full-Stack SaaS Starter (PC + H5)",
  description:
    "AI-Native Full-Stack TypeScript SaaS Monorepo Template (Fastify 5 + Drizzle + Next.js 16 + Tailwind 4 + Vite 8 Admin)",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
