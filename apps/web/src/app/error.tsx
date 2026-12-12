"use client";

import { Badge, Button, Card } from "@starter/ui";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "../providers/LocaleProvider";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    console.error("[RouteError]", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-ink">
      <Card className="w-full max-w-md space-y-5 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <Badge variant="danger">{t("errorPage.badge")}</Badge>
          <h1 className="text-lg font-bold tracking-tight text-ink">{t("errorPage.title")}</h1>
          <p className="text-xs leading-relaxed text-ink-muted">{t("errorPage.desc")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button size="sm" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            <span>{t("errorPage.retry")}</span>
          </Button>
          <Link href="/">
            <Button variant="secondary" size="sm">
              <Home className="h-4 w-4" />
              <span>{t("common.returnHome")}</span>
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
