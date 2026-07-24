// Cloudflare Turnstile CAPTCHA verify abstraction. Inject fake khi test.
export interface CaptchaVerifier {
  verify(token: string, remoteIp?: string | null): Promise<boolean>;
}

// Production verifier — gọi Turnstile siteverify endpoint.
export class TurnstileVerifier implements CaptchaVerifier {
  constructor(private secretKey: string) {}

  async verify(token: string, remoteIp?: string | null): Promise<boolean> {
    const body = new URLSearchParams({ secret: this.secretKey, response: token });
    if (remoteIp) body.set("remoteip", remoteIp);
    try {
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      const data = (await res.json()) as { success: boolean };
      return data.success === true;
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
