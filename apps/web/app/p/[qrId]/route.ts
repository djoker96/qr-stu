import { requestUrl } from "@/lib/urls";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { checkRateLimit, rateLimitKey } from "@qr/auth";
import {
  createQrAccessToken,
  hashQrPassword,
  isLegacyQrPasswordHash,
  qrAccessCookieName,
  renderHostedQrPage,
  renderLandingPage,
  validateHostedContent,
  verifyQrAccessToken,
  verifyQrPassword,
  type LandingPage,
} from "@qr/qr-core";
import { getRateStore, requestContext } from "@/lib/auth/deps.ts";
import { LOCALE_COOKIE, localeFromLanguageTag, negotiateLocale } from "@/i18n/config.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function requestLocale(req: Request): string {
  const cookie = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`))?.[1];
  return localeFromLanguageTag(cookie) ?? negotiateLocale(req.headers.get("accept-language"));
}

function cookieValue(req: Request, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`))?.[1];
}

function passwordPage(message = "Nhập mật khẩu để tiếp tục", status = 401): Response {
  return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR được bảo vệ</title></head><body><main><h1>QR được bảo vệ</h1><p>${message}</p><form method="post"><input name="password" type="password" required autocomplete="current-password"><button type="submit">Tiếp tục</button></form></main></body></html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'",
      "x-content-type-options": "nosniff",
    },
  });
}

const PUBLIC_ERRORS: Record<string, { notFound: string; inactive: string; expired: string; unsupported: string }> = {
  vi: { notFound: "Không tìm thấy", inactive: "Mã QR không hoạt động", expired: "Mã QR đã hết hạn", unsupported: "Loại nội dung chưa được hỗ trợ" },
  en: { notFound: "Not found", inactive: "This QR code is inactive", expired: "This QR code has expired", unsupported: "Unsupported content type" },
  fr: { notFound: "Introuvable", inactive: "Ce QR code est inactif", expired: "Ce QR code a expiré", unsupported: "Type de contenu non pris en charge" },
  es: { notFound: "No encontrado", inactive: "Este código QR está inactivo", expired: "Este código QR ha caducado", unsupported: "Tipo de contenido no compatible" },
  de: { notFound: "Nicht gefunden", inactive: "Dieser QR-Code ist inaktiv", expired: "Dieser QR-Code ist abgelaufen", unsupported: "Nicht unterstützter Inhaltstyp" },
  ja: { notFound: "見つかりません", inactive: "このQRコードは無効です", expired: "このQRコードの有効期限が切れています", unsupported: "対応していないコンテンツ形式です" },
  ko: { notFound: "찾을 수 없습니다", inactive: "이 QR 코드는 비활성 상태입니다", expired: "이 QR 코드의 유효 기간이 만료되었습니다", unsupported: "지원하지 않는 콘텐츠 유형입니다" },
  ru: { notFound: "Не найдено", inactive: "Этот QR-код неактивен", expired: "Срок действия QR-кода истёк", unsupported: "Неподдерживаемый тип содержимого" },
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ qrId: string }> },
) {
  const { qrId } = await params;
  const locale = requestLocale(req);
  const messages = PUBLIC_ERRORS[locale] ?? PUBLIC_ERRORS.en!;
  if (!UUID.test(qrId)) return new Response(messages.notFound, { status: 404 });
  const [qr] = await getDb()
    .select()
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qrId))
    .limit(1);

  if (!qr) return new Response(messages.notFound, { status: 404 });
  if (qr.status !== "active")
    return new Response(messages.inactive, { status: 410 });
  if (qr.expiresAt && qr.expiresAt <= new Date())
    return new Response(messages.expired, { status: 410 });
  if (qr.passwordHash && qr.passwordSalt) {
    const token = cookieValue(req, qrAccessCookieName(qrId));
    if (!verifyQrAccessToken(token, qrId, qr.passwordHash)) return passwordPage();
  }

  const ua = req.headers.get("user-agent")?.toLowerCase() ?? "";
  const preferredStore = /iphone|ipad|ipod/.test(ua)
    ? "apple"
    : /android/.test(ua)
      ? "google"
      : undefined;

  try {
    const contentType = qr.contentType ?? "";
    validateHostedContent(contentType, qr.content);
    const scriptSource = contentType === "pdf" ? "script-src 'self'; " : "";
    const html = contentType === "landing"
      ? renderLandingPage(qr.content as unknown as LandingPage, { qrId, locale })
      : renderHostedQrPage({
          qrId,
          contentType,
          content: qr.content,
          design: qr.design,
          preferredStore,
          locale,
        });
    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy":
          `default-src 'none'; ${scriptSource}img-src 'self' https: data:; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://*.typeform.com https://docs.google.com https://google.com https://www.google.com https://maps.google.com; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`,
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response(messages.unsupported, { status: 404 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ qrId: string }> },
) {
  const { qrId } = await params;
  if (!UUID.test(qrId)) return new Response("Không tìm thấy", { status: 404 });
  const [qr] = await getDb()
    .select({
      id: schema.qrCodes.id,
      status: schema.qrCodes.status,
      expiresAt: schema.qrCodes.expiresAt,
      passwordHash: schema.qrCodes.passwordHash,
      passwordSalt: schema.qrCodes.passwordSalt,
    })
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qrId))
    .limit(1);
  if (!qr || qr.status !== "active" || (qr.expiresAt && qr.expiresAt <= new Date())) {
    return new Response("Không tìm thấy", { status: 404 });
  }
  if (!qr.passwordHash || !qr.passwordSalt) return Response.redirect(requestUrl(req).href, 303);

  const ip = requestContext(req).ipAddress ?? "unknown";
  const rate = await checkRateLimit(getRateStore(), rateLimitKey("qr-password", `${qrId}:${ip}`), {
    max: 10,
    windowMs: 15 * 60_000,
  });
  if (!rate.allowed) return passwordPage("Thử lại sau ít phút", 429);

  const body = await req.text();
  if (body.length > 4096) return passwordPage("Mật khẩu không hợp lệ");
  const password = new URLSearchParams(body).get("password") ?? "";
  if (!await verifyQrPassword(password, qr.passwordHash, qr.passwordSalt)) {
    return passwordPage("Mật khẩu không đúng");
  }

  let passwordHash = qr.passwordHash;
  if (isLegacyQrPasswordHash(passwordHash)) {
    const upgraded = await hashQrPassword(password);
    const [saved] = await getDb()
      .update(schema.qrCodes)
      .set({ passwordHash: upgraded.hash, passwordSalt: upgraded.salt })
      .where(and(
        eq(schema.qrCodes.id, qr.id),
        eq(schema.qrCodes.passwordHash, qr.passwordHash),
        eq(schema.qrCodes.passwordSalt, qr.passwordSalt),
      ))
      .returning({ passwordHash: schema.qrCodes.passwordHash });
    if (saved?.passwordHash) {
      passwordHash = saved.passwordHash;
    } else {
      const [current] = await getDb()
        .select({ passwordHash: schema.qrCodes.passwordHash, passwordSalt: schema.qrCodes.passwordSalt })
        .from(schema.qrCodes)
        .where(eq(schema.qrCodes.id, qr.id))
        .limit(1);
      if (!current?.passwordHash || !current.passwordSalt || !await verifyQrPassword(password, current.passwordHash, current.passwordSalt)) {
        return passwordPage("Mật khẩu đã được thay đổi", 401);
      }
      passwordHash = current.passwordHash;
    }
  }

  const response = Response.redirect(requestUrl(req).href, 303);
  response.headers.append(
    "set-cookie",
    `${qrAccessCookieName(qrId)}=${createQrAccessToken(qrId, passwordHash)}; Max-Age=300; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  response.headers.set("cache-control", "private, no-store");
  return response;
}
