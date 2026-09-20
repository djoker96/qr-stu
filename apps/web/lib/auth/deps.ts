import {
  AllowAllCaptcha,
  ResendEmailSender,
  TurnstileVerifier,
  NoopEmailSender,
  type CaptchaVerifier,
  type EmailSender,
  type RateStore,
} from "@qr/auth";
import { createClient, type RedisClientType } from "redis";
import { appOrigin } from "../urls";

// Captcha: Turnstile khi có secret, else AllowAll (dev). KHÔNG dùng AllowAll ở prod.
export function getCaptcha(): CaptchaVerifier {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (secret) return new TurnstileVerifier(secret, process.env.NODE_ENV === "production" ? new URL(appOrigin()).hostname : undefined);
  if (process.env.NODE_ENV === "production") {
    throw new Error("TURNSTILE_SECRET_KEY required in production");
  }
  return new AllowAllCaptcha();
}

// Email: Resend khi có key; Noop chỉ dùng cho dev/test.
export function getEmailSender(): EmailSender {
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const from = process.env.RESEND_FROM_EMAIL;
    const appUrl = (process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "");
    if (!from || !appUrl) throw new Error("RESEND_FROM_EMAIL and PUBLIC_APP_URL required with RESEND_API_KEY");
    return new ResendEmailSender(apiKey, from, appUrl);
  }
  if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY required in production");
  return new NoopEmailSender();
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32 && secret !== "change-me") return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be a non-default value of at least 32 characters in production");
  }
  return "dev-only-auth-secret-not-for-production";
}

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

class RedisRateStore implements RateStore {
  private readonly client: RedisClientType;
  private connecting: Promise<unknown> | null = null;

  constructor(url: string) {
    this.client = createClient({
      url,
      socket: { connectTimeout: 5_000 },
    });
    this.client.on("error", (error: Error) => {
      console.error("Redis rate store error", { message: error.message });
    });
  }

  private async ready(): Promise<void> {
    if (this.client.isReady) return;
    if (!this.connecting) {
      this.connecting = this.client.connect().finally(() => {
        this.connecting = null;
      });
    }
    await this.connecting;
  }

  async incr(key: string): Promise<number> {
    await this.ready();
    return this.client.incr(key);
  }

  async pexpire(key: string, ms: number): Promise<unknown> {
    await this.ready();
    return this.client.pExpire(key, ms);
  }

  async pttl(key: string): Promise<number> {
    await this.ready();
    return this.client.pTTL(key);
  }

  async del(key: string): Promise<unknown> {
    await this.ready();
    return this.client.del(key);
  }

  destroy(): void {
    if (this.client.isOpen) this.client.destroy();
  }
}

let _store: RateStore | null = null;
export function getRateStore(): RateStore {
  if (_store) return _store;

  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    _store = new RedisRateStore(redisUrl);
    return _store;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("REDIS_URL required in production");
  }

  _store = new MemoryRateStore();
  return _store;
}

export function resetAllRateLimits(): void {
  if (_store instanceof MemoryRateStore) {
    _store.clear();
  }
}

export function resetRateStoreForTests(): void {
  if (_store instanceof RedisRateStore) _store.destroy();
  _store = null;
}

// Ngữ cảnh request (IP + UA) cho session/login_history.
export function requestContext(req: Request): { ipAddress: string | null; userAgent: string | null } {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = req.headers.get("cf-connecting-ip") ?? (fwd ? fwd.split(",")[0]!.trim() : req.headers.get("x-real-ip"));
  return { ipAddress: ip ?? null, userAgent: req.headers.get("user-agent") };
}
