import { Button, Card } from "@app/ui";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportClientError } from "../lib/telemetry.js";
import { useI18n } from "../providers/I18nProvider";

interface BoundaryLabels {
  title: string;
  description: string;
  reload: string;
}

class Boundary extends Component<
  { labels: BoundaryLabels; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportClientError({
      message: error.message,
      stack: error.stack,
      source: "AdminErrorBoundary",
      view: typeof window === "undefined" ? undefined : window.location.hash,
    });
    console.error("Admin view crashed", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
        <Card className="w-full max-w-md space-y-3 text-center">
          <h1 className="text-base font-semibold text-ink">{this.props.labels.title}</h1>
          <p className="text-xs text-ink-subtle">{this.props.labels.description}</p>
          <Button size="sm" onClick={() => window.location.reload()}>
            {this.props.labels.reload}
          </Button>
        </Card>
      </div>
    );
  }
}

export function AdminErrorBoundary({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Boundary
      labels={{
        title: t("adminCommon.errorBoundaryTitle"),
        description: t("adminCommon.errorBoundaryDesc"),
        reload: t("adminCommon.reload"),
      }}
    >
      {children}
    </Boundary>
  );
}
