import type { AppEnv } from "../../config/env.js";
import { AppError } from "../errors.js";

export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
}

export interface EmailProvider {
  readonly providerName: "log" | "resend";
  sendPasswordReset(email: PasswordResetEmail): Promise<void>;
}

export class LogEmailProvider implements EmailProvider {
  readonly providerName = "log" as const;

  async sendPasswordReset(email: PasswordResetEmail): Promise<void> {
    console.info("[email:password-reset]", { to: email.to, resetUrl: email.resetUrl });
  }
}

export class ResendEmailProvider implements EmailProvider {
  readonly providerName = "resend" as const;

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async sendPasswordReset(email: PasswordResetEmail): Promise<void> {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [email.to],
        subject: "Reset your password",
        html: `<p>Use the link below to reset your password. It expires in 30 minutes and can only be used once.</p><p><a href="${email.resetUrl}">${email.resetUrl}</a></p>`,
      }),
    });
    if (!res.ok) {
      throw new AppError(502, "EMAIL_SEND_FAILED", `Email provider returned ${res.status}`);
    }
  }
}

export function createEmailProvider(env: AppEnv): EmailProvider | null {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY.trim()) {
    return new ResendEmailProvider(env.RESEND_API_KEY.trim(), env.EMAIL_FROM);
  }
  if (env.EMAIL_PROVIDER === "log") return new LogEmailProvider();
  if (env.EMAIL_PROVIDER === "none" && env.NODE_ENV !== "production") {
    return new LogEmailProvider();
  }
  return null;
}
