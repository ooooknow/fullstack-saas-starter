"use client";

import type { ReactNode } from "react";
import { type AppShellNavItem, type AppSidebarLabels, AppSidebarLayout } from "./app-sidebar.js";

export interface AppShellProps {
  brand: ReactNode;
  navItems: readonly AppShellNavItem[];
  labels: AppSidebarLabels;
  headerRight?: ReactNode;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

export function AppShell(props: AppShellProps) {
  return <AppSidebarLayout {...props} />;
}
