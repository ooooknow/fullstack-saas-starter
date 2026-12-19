import type {
  AdminSystemSettings,
  MfaSetupResponse,
  MfaStatusResponse,
  MfaVerifyResponse,
} from "@app/contract";
import type { MessageKey } from "@app/i18n";
import { Badge, Button, ErrorState, Input, Skeleton, Textarea, useToast } from "@app/ui";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { apiClient, getErrorMessage, setAccessToken } from "../lib/api";
import { useApiResource } from "../lib/use-api";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider";
import { useI18n } from "../providers/I18nProvider";

const DEFAULTS: AdminSystemSettings = {
  registrationEnabled: true,
  feedbackEnabled: true,
  maintenanceMode: false,
  announcement: "",
};

const TOGGLES: Array<{
  key: "registrationEnabled" | "feedbackEnabled" | "maintenanceMode";
  labelKey: MessageKey;
}> = [
  { key: "registrationEnabled", labelKey: "adminSettings.registrationEnabled" },
  { key: "feedbackEnabled", labelKey: "adminSettings.feedbackEnabled" },
  { key: "maintenanceMode", labelKey: "adminSettings.maintenanceMode" },
];

export function SettingsView() {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { logout, runWithMfaStepUp } = useAdminAuth();
  const [draft, setDraft] = useState<AdminSystemSettings>(DEFAULTS);
  const [saving, setSaving] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<MfaSetupResponse | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaBusy, setMfaBusy] = useState(false);

  const settings = useApiResource<AdminSystemSettings>("admin:settings", () =>
    apiClient.request<AdminSystemSettings>("/api/v1/admin/settings"),
  );
  const mfaStatus = useApiResource<MfaStatusResponse>("admin:mfa-status", () =>
    apiClient.request<MfaStatusResponse>("/api/v1/auth/mfa/status"),
  );

  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  const loadedSettings = settings.status === "success" ? settings.data : null;
  const dirty = Boolean(
    loadedSettings &&
      (draft.registrationEnabled !== loadedSettings.registrationEnabled ||
        draft.feedbackEnabled !== loadedSettings.feedbackEnabled ||
        draft.maintenanceMode !== loadedSettings.maintenanceMode ||
        draft.announcement !== loadedSettings.announcement),
  );

  async function save() {
    if (!loadedSettings || !dirty) return;
    setSaving(true);
    try {
      await runWithMfaStepUp(() =>
        apiClient.request<AdminSystemSettings>("/api/v1/admin/settings", {
          method: "PUT",
          body: JSON.stringify(draft),
        }),
      );
      pushToast({ title: t("adminSettings.saved"), variant: "success" });
      settings.reload();
    } catch (error) {
      if (isMfaStepUpCancelled(error)) return;
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function startMfaSetup() {
    setMfaBusy(true);
    try {
      const result = await apiClient.request<MfaSetupResponse>("/api/v1/auth/mfa/setup", {
        method: "POST",
      });
      setMfaSetup(result);
      setRecoveryCodes([]);
    } catch (error) {
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setMfaBusy(false);
    }
  }

  async function verifyMfa() {
    setMfaBusy(true);
    try {
      const result = await apiClient.request<MfaVerifyResponse>("/api/v1/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code: mfaCode.trim() }),
      });
      setAccessToken(result.tokens.accessToken);
      setRecoveryCodes(result.recoveryCodes ?? []);
      setMfaSetup(null);
      setMfaCode("");
      mfaStatus.reload();
      pushToast({ title: t("adminSettings.mfaEnabled"), variant: "success" });
    } catch (error) {
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
    } finally {
      setMfaBusy(false);
    }
  }

  async function disableMfa() {
    setMfaBusy(true);
    try {
      await apiClient.request("/api/v1/auth/mfa/disable", {
        method: "POST",
        body: JSON.stringify({ code: mfaCode.trim() }),
      });
    } catch (error) {
      pushToast({
        title: t("common.requestFailed"),
        description: getErrorMessage(error, t("adminCommon.error"), t),
        variant: "error",
      });
      setMfaBusy(false);
      return;
    }
    setMfaBusy(false);
    setMfaCode("");
    setRecoveryCodes([]);
    pushToast({ title: t("adminSettings.mfaDisabledRelogin"), variant: "info" });
    await logout();
  }

  return (
    <section className="max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink">{t("adminSettings.title")}</h2>
          <p className="text-xs text-ink-subtle">{t("adminSettings.desc")}</p>
        </div>
        <div className="flex items-center gap-2">
          {dirty ? (
            <span className="text-[11px] text-warning-foreground">
              {t("adminSettings.unsavedHint")}
            </span>
          ) : null}
          <Button
            size="sm"
            loading={saving}
            disabled={!loadedSettings || !dirty}
            onClick={() => void save()}
          >
            {t("adminSettings.save")}
          </Button>
        </div>
      </header>

      {settings.status === "error" ? (
        <ErrorState
          title={t("common.loadFailed")}
          message={getErrorMessage(settings.error, t("adminCommon.error"), t)}
          onRetry={settings.reload}
          retryLabel={t("adminCommon.retry")}
        />
      ) : settings.status === "loading" && !settings.data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          {TOGGLES.map(({ key, labelKey }) => (
            <label key={key} className="flex items-center justify-between gap-3 text-sm text-ink">
              <span>{t(labelKey)}</span>
              <input
                type="checkbox"
                checked={draft[key]}
                onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.checked }))}
                className="h-4 w-4 accent-brand"
              />
            </label>
          ))}

          <div className="space-y-1.5 border-t border-line pt-3">
            <label htmlFor="admin-announcement" className="text-sm font-medium text-ink">
              {t("adminSettings.announcement")}
            </label>
            <Textarea
              id="admin-announcement"
              rows={4}
              value={draft.announcement}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, announcement: event.target.value }))
              }
            />
          </div>
        </div>
      )}

      <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">{t("adminSettings.mfaTitle")}</h3>
            <p className="text-xs text-ink-subtle">{t("adminSettings.mfaDesc")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={mfaStatus.data?.enabled ? "success" : "default"}>
              {mfaStatus.data?.enabled
                ? t("adminSettings.mfaEnabled")
                : t("adminSettings.mfaDisabled")}
            </Badge>
            {mfaStatus.data?.recentlyVerified ? (
              <Badge variant="info">{t("adminSettings.mfaRecentlyVerified")}</Badge>
            ) : null}
          </div>
        </div>

        {mfaStatus.data?.enabled ? (
          <div className="space-y-2">
            <Input
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value)}
              placeholder={t("adminSettings.mfaCode")}
            />
            <Button size="sm" variant="danger" loading={mfaBusy} onClick={() => void disableMfa()}>
              {t("adminSettings.mfaDisable")}
            </Button>
          </div>
        ) : mfaSetup ? (
          <div className="space-y-2">
            <div className="flex justify-center rounded-lg bg-white p-3">
              <QRCodeSVG value={mfaSetup.otpauthUrl} size={160} />
            </div>
            <p className="text-center text-[11px] text-ink-subtle">{t("adminSettings.scanQr")}</p>
            <p className="text-xs text-ink-subtle">{t("adminSettings.mfaSecret")}</p>
            <code className="block break-all rounded-lg bg-surface-muted p-2 font-mono text-xs text-ink">
              {mfaSetup.secret}
            </code>
            <p className="break-all text-[11px] text-ink-subtle">{mfaSetup.otpauthUrl}</p>
            <Input
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value)}
              placeholder={t("adminSettings.mfaCode")}
            />
            <Button size="sm" loading={mfaBusy} onClick={() => void verifyMfa()}>
              {t("adminSettings.mfaVerify")}
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            loading={mfaBusy}
            onClick={() => void startMfaSetup()}
          >
            {t("adminSettings.mfaSetup")}
          </Button>
        )}

        {recoveryCodes.length > 0 ? (
          <div className="space-y-2 rounded-lg border border-warning-line bg-warning-soft p-3">
            <p className="text-xs font-semibold text-warning-foreground">
              {t("adminSettings.mfaRecovery")}
            </p>
            <div className="grid grid-cols-2 gap-1 font-mono text-xs text-ink sm:grid-cols-5">
              {recoveryCodes.map((code) => (
                <span key={code}>{code}</span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
