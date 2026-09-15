// Cloudflare Turnstile CAPTCHA verify abstraction. Inject fake khi test.
export interface CaptchaVerifier {
  verify(token: string, remoteIp?: string | null): Promise<boolean>;
}

// Production verifier — gọi Turnstile siteverify endpoint.
export class TurnstileVerifier implements CaptchaVerifier {
  constructor(private secretKey: string, private hostname?: string) {}

  async verify(token: string, remoteIp?: string | null): Promise<boolean> {
    if (!token || token.length > 2048) return false;
    const body = new URLSearchParams({ secret: this.secretKey, response: token });
    if (remoteIp) body.set("remoteip", remoteIp);
    try {
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      const data = (await res.json()) as { success: boolean; hostname?: string };
      return data.success === true && (!this.hostname || data.hostname === this.hostname);
    } catch {
      return false;
    }
  }
}

// Test/dev: luôn pass (KHÔNG dùng production).
export class AllowAllCaptcha implements CaptchaVerifier {
  async verify(): Promise<boolean> {
    return true;
  }
}
