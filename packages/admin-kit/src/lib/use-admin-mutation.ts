import { useToast } from "@app/ui";
import { useCallback, useState } from "react";
import { isMfaStepUpCancelled, useAdminAuth } from "../providers/AdminAuthProvider.js";
import { useI18n } from "../providers/I18nProvider.js";
import { getErrorMessage } from "./api.js";

export interface UseAdminMutationOptions<TInput, TResult> {
  request: (input: TInput) => Promise<TResult>;
  successTitle?: string | ((result: TResult) => string);
  errorFallback?: string;
  onSuccess?: (result: TResult) => void | Promise<void>;
  onError?: (error: unknown) => void;
  stepUp?: boolean;
}

export function useAdminMutation<TInput, TResult>(
  options: UseAdminMutationOptions<TInput, TResult>,
) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const { runWithMfaStepUp } = useAdminAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const reset = useCallback(() => setError(null), []);

  const mutate = useCallback(
    async (input: TInput): Promise<TResult | undefined> => {
      setLoading(true);
      setError(null);
      try {
        const action = () => options.request(input);
        const result = options.stepUp === false ? await action() : await runWithMfaStepUp(action);
        if (options.successTitle) {
          pushToast({
            title:
              typeof options.successTitle === "function"
                ? options.successTitle(result)
                : options.successTitle,
            variant: "success",
          });
        }
        await options.onSuccess?.(result);
        return result;
      } catch (caught) {
        if (isMfaStepUpCancelled(caught)) return undefined;
        setError(caught);
        options.onError?.(caught);
        pushToast({
          title: t("common.requestFailed"),
          description: getErrorMessage(caught, options.errorFallback ?? t("adminCommon.error"), t),
          variant: "error",
        });
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [options, pushToast, runWithMfaStepUp, t],
  );

  return { mutate, loading, error, reset };
}
