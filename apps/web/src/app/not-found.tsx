"use client";

import { Badge, Button, Card } from "@starter/ui";
import { Compass, Home } from "lucide-react";
import Link from "next/link";
import { useI18n } from "../providers/LocaleProvider";

export default function NotFoundPage() {
  const { t } = useI18n();

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-ink">
      <Card className="w-full max-w-md space-y-5 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Compass className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <Badge variant="info" className="tabular-nums">
            404
          </Badge>
          <h1 className="text-lg font-bold tracking-tight text-ink">{t("notFound.title")}</h1>
          <p className="text-xs leading-relaxed text-ink-muted">{t("notFound.desc")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Link href="/">
            <Button size="sm">
              <Home className="h-4 w-4" />
              <span>{t("common.returnHome")}</span>
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
