import type { FormEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import type { z } from "zod";

export interface UseZodFormOptions<TValues extends Record<string, unknown>> {
  schema: z.ZodType<TValues>;
  initialValues: TValues;
  onSubmit: (values: TValues) => Promise<void> | void;
  mapIssue?: (issue: { path: PropertyKey[]; message: string }) => string | undefined;
}

export function useZodForm<TValues extends Record<string, unknown>>(
  options: UseZodFormOptions<TValues>,
) {
  const [values, setValuesState] = useState<TValues>(options.initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(options.initialValues),
    [values, options.initialValues],
  );

  const setValue = useCallback(<K extends keyof TValues>(key: K, value: TValues[K]) => {
    setValuesState((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[String(key)];
      return next;
    });
  }, []);

  const setValues = useCallback((patch: Partial<TValues>) => {
    setValuesState((prev) => ({ ...prev, ...patch }));
  }, []);

  const validate = useCallback((): TValues | null => {
    const parsed = options.schema.safeParse(values);
    if (parsed.success) {
      setErrors({});
      return parsed.data;
    }
    const next: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!next[key]) next[key] = options.mapIssue?.(issue) ?? issue.message;
    }
    setErrors(next);
    return null;
  }, [options.mapIssue, options.schema, values]);

  const handleSubmit = useCallback(
    async (event?: FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      setFormError(null);
      const parsed = validate();
      if (!parsed) return;
      setSubmitting(true);
      try {
        await options.onSubmit(parsed);
      } finally {
        setSubmitting(false);
      }
    },
    [options, validate],
  );

  const reset = useCallback(() => {
    setValuesState(options.initialValues);
    setErrors({});
    setFormError(null);
  }, [options.initialValues]);

  return {
    values,
    errors,
    formError,
    setFormError,
    submitting,
    dirty,
    setValue,
    setValues,
    validate,
    handleSubmit,
    reset,
    fieldError: (key: keyof TValues | string) => errors[String(key)],
  };
}
