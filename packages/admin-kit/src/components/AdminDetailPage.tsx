import type { ReactNode } from "react";
import { AdminPage } from "./AdminPage.js";

export interface AdminDetailPageProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AdminDetailPage({ title, description, actions, children }: AdminDetailPageProps) {
  return (
    <AdminPage title={title} description={description} actions={actions}>
      {children}
    </AdminPage>
  );
}
