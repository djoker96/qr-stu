import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { renderHostedQrPage, renderLandingPage, validateHostedContent, type LandingPage } from "@qr/qr-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ qrId: string }> },
) {
  const { qrId } = await params;
  if (!UUID.test(qrId)) return new Response("Không tìm thấy", { status: 404 });
  const [qr] = await getDb()
    .select()
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qrId))
    .limit(1);

  if (!qr) return new Response("Không tìm thấy", { status: 404 });
  if (qr.status !== "active")
    return new Response("Mã QR không hoạt động", { status: 410 });
  if (qr.expiresAt && qr.expiresAt <= new Date())
    return new Response("Mã QR đã hết hạn", { status: 410 });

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
      ? renderLandingPage(qr.content as unknown as LandingPage, { qrId })
      : renderHostedQrPage({
          qrId,
          contentType,
          content: qr.content,
          design: qr.design,
          preferredStore,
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
    return new Response("Loại nội dung chưa được hỗ trợ", { status: 404 });
  }
}
