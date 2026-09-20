import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@qr/db";
import { checkRateLimit, validateSession } from "@qr/auth";
import { appOrigin, siteOrigin, splitOrigins, requestUrl, requestOrigin } from "@/lib/urls";
import { getRateStore, requestContext } from "@/lib/auth/deps";
import { readAuthBody } from "@/lib/auth/input";
import { readSessionCookie, setSessionCookie, clearSessionCookie } from "@/lib/auth/cookie";
import { authCookieOptions } from "@/lib/auth/complete";
import { CHECKED_COOKIE, HANDOFF_COOKIE, SOURCE_COOKIE, HANDOFF_TTL, digest, handoffId, handoffNext, putHandoff, takeHandoff } from "@/lib/auth/handoff";
import { QR_DRAFT_MAX_BYTES, sanitizeQrDraft } from "@/lib/qr-draft";
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, stripLocalePrefix } from "@/i18n/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ action: string }> };
type Pending = { binding: string; next: string; draft: boolean; session: string | null };
type Offer = Pending & { session: string | null; payload: string | null; draftHash: string | null; sourceBinding: string; locale: string | null };
type Receipt = { binding: string; next: string; draftHash: string | null; sessionHash: string | null };
const options = { ...authCookieOptions, maxAge: HANDOFF_TTL };
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer" } });
function transferUrl(origin: string, next: string, draft: boolean, fragment: string) {
  const url = new URL("/transfer", origin);
  url.searchParams.set("next", next);
  if (draft) url.searchParams.set("draft", "1");
  url.hash = fragment;
  return url.href;
}

export async function GET(req: Request, { params }: Context) {
  const { action } = await params;
  const url = requestUrl(req);
  if (!splitOrigins() || url.origin !== appOrigin() || !["start", "cancel"].includes(action)) return json({ error: "not_found" }, 404);
  const next = handoffNext(url.searchParams.get("next"));
  const jar = await cookies();
  if (action === "cancel") {
    jar.set(CHECKED_COOKIE, "1", authCookieOptions);
    jar.delete(HANDOFF_COOKIE);
    return NextResponse.redirect(new URL(next, appOrigin()), 303);
  }
  try {
    const rate = await checkRateLimit(getRateStore(), `handoff:start:${requestContext(req).ipAddress ?? "unknown"}`, { max: 30, windowMs: 60_000 });
    if (!rate.allowed) return json({ error: "rate_limited" }, 429);
    const binding = handoffId();
    const token = await readSessionCookie();
    const session = token && await validateSession(getDb(), token) ? token : null;
    const id = await putHandoff("request", { binding: digest(binding), next, draft: url.searchParams.get("draft") === "1", session });
    jar.set(HANDOFF_COOKIE, binding, options);
    const target = new URL("/transfer", siteOrigin());
    target.searchParams.set("request", id);
    target.searchParams.set("next", next);
    if (url.searchParams.get("draft") === "1") target.searchParams.set("draft", "1");
    return NextResponse.redirect(target, 303);
  } catch {
    console.error("handoff.start_failed");
    return NextResponse.redirect(new URL(`/transfer?failed=1&next=${encodeURIComponent(next)}`, appOrigin()), 303);
  }
}

export async function POST(req: Request, { params }: Context) {
  const { action } = await params;
  const origin = requestOrigin(req);
  const expected = action === "consume" ? appOrigin() : siteOrigin();
  if (!splitOrigins() || origin !== expected || req.headers.get("origin") !== expected || !["offer", "consume", "ack"].includes(action)) return json({ error: "forbidden" }, 403);
  try {
    const rate = await checkRateLimit(getRateStore(), `handoff:${action}:${requestContext(req).ipAddress ?? "unknown"}`, { max: 30, windowMs: 60_000 });
    if (!rate.allowed) return json({ error: "rate_limited" }, 429);
    const body = await readAuthBody(req, QR_DRAFT_MAX_BYTES * 2 + 16_384);
    if (!body) return json({ error: "invalid_input" }, 400);
    const jar = await cookies();
    if (action === "offer") {
      const pending = await takeHandoff<Pending>("request", body.request);
      if (!pending) return json({ error: "expired" }, 400);
      const token = await readSessionCookie();
      const session = pending.session ?? (token && await validateSession(getDb(), token) ? token : null);
      const payload = pending.draft ? sanitizeQrDraft(body.draft) : null;
      const source = handoffId();
      jar.set(SOURCE_COOKIE, source, options);
      const code = await putHandoff("offer", {
        ...pending, session, payload, sourceBinding: digest(source),
        draftHash: payload && typeof body.draft === "string" ? digest(body.draft) : null,
        locale: jar.get(LOCALE_COOKIE)?.value ?? null,
      } satisfies Offer);
      return json({ url: transferUrl(appOrigin(), pending.next, pending.draft, `code=${code}`) });
    }
    if (action === "consume") {
      const binding = jar.get(HANDOFF_COOKIE)?.value;
      if (!binding) return json({ error: "expired" }, 400);
      const offer = await takeHandoff<Offer>("offer", body.code, digest(binding));
      if (!offer) return json({ error: "expired" }, 400);
      const current = await readSessionCookie();
      let session = current ? await validateSession(getDb(), current) : null;
      let migrated = false;
      if (!session && offer.session) {
        session = await validateSession(getDb(), offer.session);
        if (session) {
          await setSessionCookie(offer.session, session.expiresAt);
          migrated = true;
        }
      }
      jar.set(CHECKED_COOKIE, "1", authCookieOptions);
      jar.delete(HANDOFF_COOKIE);
      if (isLocale(offer.locale)) jar.set(LOCALE_COOKIE, offer.locale, { ...authCookieOptions, httpOnly: false, maxAge: LOCALE_COOKIE_MAX_AGE });
      const destination = new URL(offer.next, appOrigin());
      const path = stripLocalePrefix(destination.pathname)?.pathname ?? destination.pathname;
      const next = session && ["/login", "/register"].includes(path) && !destination.searchParams.has("token")
        ? handoffNext(destination.searchParams.get("next")) : offer.next;
      const receipt = await putHandoff("receipt", {
        binding: offer.sourceBinding, next, draftHash: offer.draftHash,
        sessionHash: migrated && offer.session ? digest(offer.session) : null,
      } satisfies Receipt);
      return json({ draft: offer.payload, url: transferUrl(siteOrigin(), next, offer.draft, `ack=${receipt}`) });
    }
    const binding = jar.get(SOURCE_COOKIE)?.value;
    if (!binding) return json({ error: "expired" }, 400);
    const receipt = await takeHandoff<Receipt>("receipt", body.code, digest(binding));
    if (!receipt) return json({ error: "expired" }, 400);
    const token = await readSessionCookie();
    if (token && digest(token) === receipt.sessionHash) await clearSessionCookie();
    jar.delete(SOURCE_COOKIE);
    return json({ draftHash: receipt.draftHash, url: new URL(receipt.next, appOrigin()).href });
  } catch {
    console.error("handoff.transfer_failed", { action });
    return json({ error: "unavailable" }, 503);
  }
}
