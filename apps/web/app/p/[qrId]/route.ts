import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { renderHostedQrPage } from "@qr/qr-core";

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
    const html = renderHostedQrPage({
      qrId,
      contentType: qr.contentType ?? "",
      content: qr.content,
      design: qr.design,
      preferredStore,
    });
    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy":
          "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response("Loại nội dung chưa được hỗ trợ", { status: 404 });
  }
}
