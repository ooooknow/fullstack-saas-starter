"use client";

import { RegisterInputSchema } from "@starter/contract";
import { Button, Card, FormField, Input, useToast } from "@starter/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { getErrorMessage } from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";

export default function RegisterPage() {
  const { register } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    nickname?: string;
    email?: string;
    password?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = RegisterInputSchema.safeParse({
      email,
      password,
      nickname: nickname.trim() || undefined,
    });
    if (!parsed.success) {
      const nextErrors: { nickname?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = "Please enter a valid email";
        if (issue.path[0] === "password") nextErrors.password = "Password must be 8–72 characters";
        if (issue.path[0] === "nickname") nextErrors.nickname = "Nickname too long";
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
      pushToast({ title: "Account created", variant: "success" });
      router.replace("/dashboard");
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Registration failed"));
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Create account</h1>
          <p className="text-xs text-slate-500">Start building your SaaS workspace</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField
            label="Nickname"
            htmlFor="reg-nickname"
            hint="Optional"
            error={fieldErrors.nickname}
          >
            <Input
              id="reg-nickname"
              type="text"
              placeholder="Jane Doe"
              value={nickname}
              hasError={Boolean(fieldErrors.nickname)}
              onChange={(e) => setNickname(e.target.value)}
            />
          </FormField>

          <FormField label="Email" htmlFor="reg-email" required error={fieldErrors.email}>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              hasError={Boolean(fieldErrors.email)}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Password" htmlFor="reg-password" required error={fieldErrors.password}>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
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
            Create account
          </Button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-slate-900 underline">
            Sign in
          </Link>
        </div>
      </Card>
    </main>
  );
}
