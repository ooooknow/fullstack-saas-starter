import { PageHeader } from "@app/ui";
import type { ReactNode } from "react";

export interface AdminPageProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function AdminPage({ title, description, actions, children, className }: AdminPageProps) {
  return (
    <section className={className ?? "space-y-4"}>
      <PageHeader title={title} description={description} actions={actions} />
      {children}
    </section>
  );
}
