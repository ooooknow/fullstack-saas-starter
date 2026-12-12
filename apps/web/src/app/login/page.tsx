"use client";

import { LoginInputSchema } from "@starter/contract";
import { Button, Card, FormField, Input, useToast } from "@starter/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { getErrorMessage } from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";

export default function LoginPage() {
  const { login } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = LoginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = "Please enter a valid email";
        if (issue.path[0] === "password") nextErrors.password = "Password must be at least 8 chars";
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data);
      pushToast({ title: "Signed in", variant: "success" });
      router.replace("/dashboard");
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Invalid email or password"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md space-y-6 p-6">
        <div className="space-y-1">
          <Link href="/" className="text-xs font-medium text-slate-500 hover:text-slate-900">
            ← Back home
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Sign in</h1>
          <p className="text-xs text-slate-500">
            Dual-token session with HttpOnly Cookie & single-flight 401 refresh
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField label="Email" htmlFor="login-email" required error={fieldErrors.email}>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="free@starter.local"
              value={email}
              hasError={Boolean(fieldErrors.email)}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="login-password"
            required
            error={fieldErrors.password}
          >
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="At least 8 characters"
              value={password}
              hasError={Boolean(fieldErrors.password)}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          {submitError ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {submitError}
            </p>
          ) : null}

          <Button type="submit" loading={submitting} className="w-full">
            Sign in
          </Button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-xs text-slate-500">
          No account yet?{" "}
          <Link href="/register" className="font-medium text-slate-900 underline">
            Create an account
          </Link>
        </div>
      </Card>
    </main>
  );
}
