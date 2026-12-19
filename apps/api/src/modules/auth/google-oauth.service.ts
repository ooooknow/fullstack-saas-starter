import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { users } from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import type { OAuthStateStore } from "./oauth-state.store.js";
import type { SessionVersionStore } from "./session-version.store.js";
import type { JwtTokenService } from "./token.service.js";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = nanoid(64);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export type GoogleBindingDecision = "login" | "bind" | "conflict";

/** 邮箱绑定决策：无绑定则绑定，同一 Google 账号视为登录，不同 Google 账号拒绝 */
export function decideGoogleBinding(
  existingGoogleSub: string | null | undefined,
  incomingGoogleSub: string,
): GoogleBindingDecision {
  if (!existingGoogleSub) return "bind";
  return existingGoogleSub === incomingGoogleSub ? "login" : "conflict";
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

/** Google OAuth：Authorization Code + PKCE/State，按已验证邮箱安全绑定 googleSub。 */
export class GoogleOAuthService {
  constructor(
    private readonly db: AppDatabase,
    private readonly tokenService: JwtTokenService,
    private readonly sessionVersion: SessionVersionStore,
    private readonly stateStore: OAuthStateStore,
    private readonly config: GoogleOAuthConfig,
  ) {}

  async createAuthorizationUrl(): Promise<{ url: string; state: string }> {
    const { verifier, challenge } = createPkcePair();
    const state = await this.stateStore.create(JSON.stringify({ verifier }), 600);
    return {
      state,
      url: buildGoogleAuthorizationUrl({
        clientId: this.config.clientId,
        redirectUri: this.config.redirectUri,
        state,
        codeChallenge: challenge,
      }),
    };
  }

  async handleCallback(code: string, state: string) {
    const raw = await this.stateStore.consume(state);
    if (!raw) throw new AppError(400, "OAUTH_STATE_INVALID", "OAuth state is invalid or reused");
    const { verifier } = JSON.parse(raw) as { verifier: string };

    const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        code,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        redirect_uri: this.config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) {
      throw new AppError(502, "OAUTH_TOKEN_EXCHANGE_FAILED", "Google token exchange failed");
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      throw new AppError(
        502,
        "OAUTH_TOKEN_EXCHANGE_FAILED",
        "Google did not return an access token",
      );
    }

    const infoRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!infoRes.ok) {
      throw new AppError(502, "OAUTH_USERINFO_FAILED", "Failed to load Google profile");
    }
    const info = (await infoRes.json()) as GoogleUserInfo;
    if (!info.sub || !info.email || !info.email_verified) {
      throw new AppError(401, "OAUTH_EMAIL_UNVERIFIED", "Google email must be verified");
    }
    return this.loginWithGoogle(info);
  }

  private async loginWithGoogle(info: GoogleUserInfo) {
    const normalizedEmail = info.email.trim().toLowerCase();
    let [user] = await this.db.select().from(users).where(eq(users.googleSub, info.sub)).limit(1);

    if (!user) {
      [user] = await this.db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
      if (user) {
        if (decideGoogleBinding(user.googleSub, info.sub) === "conflict") {
          throw new AppError(
            409,
            "OAUTH_ACCOUNT_CONFLICT",
            "This email is linked to a different Google account",
          );
        }
        try {
          const [linked] = await this.db
            .update(users)
            .set({ googleSub: info.sub, avatarUrl: user.avatarUrl ?? info.picture ?? null })
            .where(eq(users.id, user.id))
            .returning();
          if (!linked) {
            throw new AppError(500, "OAUTH_LINK_FAILED", "Failed to link Google account");
          }
          user = linked;
        } catch (error) {
          if (isUniqueViolation(error)) {
            throw new AppError(
              409,
              "OAUTH_ACCOUNT_CONFLICT",
              "This Google account was linked concurrently; retry the sign-in",
            );
          }
          throw error;
        }
      } else {
        try {
          const [created] = await this.db
            .insert(users)
            .values({
              id: `usr_${nanoid(20)}`,
              email: normalizedEmail,
              passwordHash: null,
              nickname:
                info.name?.trim().slice(0, 64) || normalizedEmail.split("@")[0] || "Learner",
              avatarUrl: info.picture ?? null,
              googleSub: info.sub,
              role: "USER",
              planTier: "FREE",
            })
            .returning();
          if (!created) {
            throw new AppError(500, "OAUTH_USER_CREATE_FAILED", "Failed to create user");
          }
          user = created;
        } catch (error) {
          if (isUniqueViolation(error)) {
            throw new AppError(
              409,
              "OAUTH_ACCOUNT_CONFLICT",
              "This email was linked concurrently; retry the sign-in",
            );
          }
          throw error;
        }
      }
    }

    const pair = await this.tokenService.issuePair({
      userId: user.id,
      role: user.role,
      planTier: user.planTier,
      sessionVersion: await this.sessionVersion.get(user.id),
    });
    return {
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        role: user.role,
        planTier: user.planTier,
      },
      tokens: {
        accessToken: pair.accessToken,
        refreshToken: pair.refreshToken,
        expiresInSeconds: pair.expiresInSeconds,
      },
    };
  }
}
