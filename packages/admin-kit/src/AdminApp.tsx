import { Skeleton, ThemeProvider, ToastProvider } from "@app/ui";
import { type ComponentType, type ReactNode, useRef } from "react";
import { AdminErrorBoundary } from "./components/AdminErrorBoundary";
import { AdminShell, type AdminViewKey } from "./components/AdminShell";
import { configureAdminApi } from "./lib/api";
import { useHashView } from "./lib/use-hash-view";
import { AdminAuthProvider, useAdminAuth } from "./providers/AdminAuthProvider";
import { I18nProvider, useI18n } from "./providers/I18nProvider";
import { AuditView } from "./views/AuditView";
import { FeedbackView } from "./views/FeedbackView";
import { LoginView } from "./views/LoginView";
import { MetricsView } from "./views/MetricsView";
import { OverviewView } from "./views/OverviewView";
import { PaymentEventsView } from "./views/PaymentEventsView";
import { PermissionMatrixView } from "./views/PermissionMatrixView";
import { QueuesView } from "./views/QueuesView";
import { SecurityView } from "./views/SecurityView";
import { SettingsView } from "./views/SettingsView";
import { UsersView } from "./views/UsersView";

const VIEWS: Record<AdminViewKey, ComponentType> = {
  overview: OverviewView,
  users: UsersView,
  feedback: FeedbackView,
  payments: PaymentEventsView,
  queues: QueuesView,
  audit: AuditView,
  settings: SettingsView,
  permissions: PermissionMatrixView,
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

export interface AdminAppProps {
  /** 默认 http://localhost:4100；其他产品可注入自己的 API 地址 */
  apiBaseUrl?: string;
}

export function AdminApp({ apiBaseUrl }: AdminAppProps = {}) {
  const configuredRef = useRef(false);
  if (!configuredRef.current) {
    configureAdminApi({ baseUrl: apiBaseUrl });
    configuredRef.current = true;
  }

  return (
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
  );
}
