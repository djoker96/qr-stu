import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { safeReturnTo } from "./return-to";

export const GOOGLE_FLOW_COOKIE = "qr_google_flow";
export const GOOGLE_FLOW_TTL = 600;
export interface GoogleFlow {
  state: string;
  next: string;
  expiresAt: number;
  link?: { userId: string; sessionId: string };
}
export function createGoogleFlow(next: unknown, link?: GoogleFlow["link"]): GoogleFlow {
  return { state: randomBytes(32).toString("hex"), next: safeReturnTo(next), expiresAt: Date.now() + GOOGLE_FLOW_TTL * 1000, ...(link ? { link } : {}) };
}
export function encodeGoogleFlow(flow: GoogleFlow, secret: string): string {
  const body = Buffer.from(JSON.stringify(flow)).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update("google:" + body).digest("base64url")}`;
}
export function decodeGoogleFlow(raw: string | undefined, state: string | null, secret: string, now = Date.now()): GoogleFlow | null {
  if (!raw || raw.length > 6000 || !state) return null;
  try {
    const [body, sig, extra] = raw.split(".");
    if (!body || !sig || extra !== undefined) return null;
    const actual = Buffer.from(sig, "base64url");
    const expected = createHmac("sha256", secret).update("google:" + body).digest();
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const flow = JSON.parse(Buffer.from(body, "base64url").toString()) as GoogleFlow;
    if (flow.state !== state || !Number.isSafeInteger(flow.expiresAt) || flow.expiresAt <= now) return null;
    if (flow.link && (typeof flow.link.userId !== "string" || typeof flow.link.sessionId !== "string")) return null;
    return { ...flow, next: safeReturnTo(flow.next) };
  } catch { return null; }
}
export function authAppUrl(path: string): URL {
  const origin = process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL || (process.env.NODE_ENV === "production" ? "https://qr-stu.com" : "http://localhost:4000");
  return new URL(safeReturnTo(path), origin);
}
