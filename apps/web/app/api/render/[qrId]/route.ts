import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { renderLandingPage, validateHostedContent } from "@qr/qr-core";
import type { LandingPage } from "@qr/qr-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/render/:qrId
 *
 * Render a landing page for QR codes with contentType="landing".
 * Returns self-hosted HTML page.
 */
export async function GET(req: Request, { params }: { params: Promise<{ qrId: string }> }) {
  const { qrId } = await params;
  const db = getDb();

  const [qr] = await db
    .select()
    .from(schema.qrCodes)
    .where(eq(schema.qrCodes.id, qrId))
    .limit(1);

  if (!qr || qr.contentType !== "landing") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const landing = qr.content as unknown as LandingPage;
  try {
    validateHostedContent("landing", landing as unknown as Record<string, unknown>);
  } catch {
    return NextResponse.json({ error: "invalid landing page data" }, { status: 500 });
  }

  const html = renderLandingPage(landing, { qrId });

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://*.typeform.com https://docs.google.com https://google.com https://www.google.com https://maps.google.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
