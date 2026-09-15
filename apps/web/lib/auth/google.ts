// Google OAuth config từ env. Trả null nếu thiếu creds (blocker — cần creds thật).
export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getGoogleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

export function googleAuthUrl(cfg: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export interface GoogleUser {
  sub: string;
  email: string;
  name?: string;
  email_verified?: boolean;
}

// Đổi code → access token → userinfo.
export async function exchangeGoogleCode(cfg: GoogleConfig, code: string): Promise<GoogleUser> {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) throw new Error("google_token_exchange_failed");
  const token: unknown = await tokenRes.json();
  if (!token || typeof token !== "object" || !("access_token" in token) || typeof token.access_token !== "string" || !token.access_token) {
    throw new Error("google_token_invalid");
  }
  const access_token = token.access_token;

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    signal: AbortSignal.timeout(10_000),
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!infoRes.ok) throw new Error("google_userinfo_failed");
  const profile: unknown = await infoRes.json();
  if (!profile || typeof profile !== "object") throw new Error("google_profile_invalid");
  const p = profile as Record<string, unknown>;
  if (typeof p.sub !== "string" || !p.sub || p.sub.length > 255 ||
      typeof p.email !== "string" || p.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email) || p.email_verified !== true) {
    throw new Error("google_profile_invalid");
  }
  return { sub: p.sub, email: p.email, email_verified: true, name: typeof p.name === "string" ? p.name.slice(0, 200) : undefined };
}
