import {
  AllowAllCaptcha,
  TurnstileVerifier,
  NoopEmailSender,
  type CaptchaVerifier,
  type EmailSender,
  type RateStore,
} from "@qr/auth";

// Captcha: Turnstile khi có secret, else AllowAll (dev). KHÔNG dùng AllowAll ở prod.
export function getCaptcha(): CaptchaVerifier {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (secret) return new TurnstileVerifier(secret);
  if (process.env.NODE_ENV === "production") {
    throw new Error("TURNSTILE_SECRET_KEY required in production");
  }
  return new AllowAllCaptcha();
}

// Email: Resend khi có key (chưa impl — cần API key), else Noop (dev/test).
export function getEmailSender(): EmailSender {
  // TODO: ResendEmailSender khi có RESEND_API_KEY (cần creds).
  return new NoopEmailSender();
}

// Rate store: Redis ở prod (deploy concern, như CacheSync). MVP: in-memory fallback.
// TODO: wire ioredis qua REDIS_URL khi deploy.
class MemoryRateStore implements RateStore {
  private store = new Map<string, { count: number; expiresAt: number }>();
  private now() {
    return Date.now();
  }
  private gc(key: string) {
    const e = this.store.get(key);
    if (e && e.expiresAt <= this.now()) this.store.delete(key);
  }
  async incr(key: string): Promise<number> {
    this.gc(key);
    const e = this.store.get(key);
    if (!e) {
      this.store.set(key, { count: 1, expiresAt: Number.POSITIVE_INFINITY });
      return 1;
    }
    e.count += 1;
    return e.count;
  }
  async pexpire(key: string, ms: number): Promise<unknown> {
    const e = this.store.get(key);
    if (e) e.expiresAt = this.now() + ms;
    return 1;
  }
  async pttl(key: string): Promise<number> {
    this.gc(key);
    const e = this.store.get(key);
    if (!e) return -2;
    return e.expiresAt === Number.POSITIVE_INFINITY ? -1 : e.expiresAt - this.now();
  }
  async del(key: string): Promise<unknown> {
    this.store.delete(key);
    return 1;
  }
  clear(): void {
    this.store.clear();
  }
}

let _store: RateStore | null = null;
export function getRateStore(): RateStore {
  if (!_store) _store = new MemoryRateStore();
  return _store;
}

export function resetAllRateLimits(): void {
  if (_store instanceof MemoryRateStore) {
    _store.clear();
  }
}

// Ngữ cảnh request (IP + UA) cho session/login_history.
export function requestContext(req: Request): { ipAddress: string | null; userAgent: string | null } {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = fwd ? fwd.split(",")[0]!.trim() : req.headers.get("x-real-ip");
  return { ipAddress: ip ?? null, userAgent: req.headers.get("user-agent") };
}
