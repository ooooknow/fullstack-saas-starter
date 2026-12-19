import { Skeleton, ThemeProvider, ToastProvider } from "@app/ui";
import { type ComponentType, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminErrorBoundary } from "./components/AdminErrorBoundary";
import { AdminShell, type AdminViewKey } from "./components/AdminShell";
import { useHashView } from "./lib/use-hash-view";
import { AdminAuthProvider, useAdminAuth } from "./providers/AdminAuthProvider";
import { I18nProvider, useI18n } from "./providers/I18nProvider";
import { AuditView } from "./views/AuditView";
import { FeedbackView } from "./views/FeedbackView";
import { LoginView } from "./views/LoginView";
import { MetricsView } from "./views/MetricsView";
import { OverviewView } from "./views/OverviewView";
import { PaymentEventsView } from "./views/PaymentEventsView";
import { QueuesView } from "./views/QueuesView";
import { SecurityView } from "./views/SecurityView";
import { SettingsView } from "./views/SettingsView";
import { UsersView } from "./views/UsersView";
import "./index.css";

const VIEWS: Record<AdminViewKey, ComponentType> = {
  overview: OverviewView,
  users: UsersView,
  feedback: FeedbackView,
  payments: PaymentEventsView,
  queues: QueuesView,
  audit: AuditView,
  settings: SettingsView,
  metrics: MetricsView,
  security: SecurityView,
};

function BootSkeleton() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6" aria-busy="true">
      <div className="w-full max-w-md space-y-3">
        <span className="sr-only">{t("adminCommon.loading")}</span>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

function AdminToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return <ToastProvider dismissLabel={t("common.dismissNotification")}>{children}</ToastProvider>;
}

function AdminConsole() {
  const { status } = useAdminAuth();
  const [view, setView] = useHashView();

  if (status === "checking") return <BootSkeleton />;
  if (status !== "authenticated") return <LoginView />;

  const ActiveView = VIEWS[view];

  return (
    <AdminShell active={view} onChange={setView}>
      <ActiveView />
    </AdminShell>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ThemeProvider storageKey="app:admin:theme">
        <I18nProvider>
          <AdminToastProvider>
            <AdminErrorBoundary>
              <AdminAuthProvider>
                <AdminConsole />
              </AdminAuthProvider>
            </AdminErrorBoundary>
          </AdminToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </StrictMode>,
  );
}
