import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitKey } from "@qr/auth";
import { allowsExport } from "@qr/billing-core";
import { getDb } from "@qr/db";
import { getQr } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getRateStore } from "@/lib/auth/deps.ts";
import { planForWorkspace } from "@/lib/plan-guard.ts";
import { qrErrorStatus } from "@/lib/qr/deps.ts";
import { createQrVectorExport, QrExportError, readQrExportRequest } from "@/lib/qr-export.ts";
import { createQrDownloadFileName } from "@/lib/qr-renderer.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string; qrId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, qrId } = await params;
  try {
    await requireMembership(user.id, id, "qr:read");
    const qr = await getQr(getDb(), id, qrId);
    const input = await readQrExportRequest(req);
    const { limits } = await planForWorkspace(id);
    if (!allowsExport(input.format, input.size, limits))
      return NextResponse.json({ error: "qr_export_plan_required" }, { status: 402 });
    const rate = await checkRateLimit(getRateStore(), rateLimitKey("qr-export", user.id), { max: 10, windowMs: 60_000 });
    if (!rate.allowed)
      return NextResponse.json({ error: "qr_export_rate_limited" }, { status: 429, headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) } });
    const background = typeof qr.design?.background === "string" ? qr.design.background : "#ffffff";
    const { bytes, warning } = await createQrVectorExport({ ...input, background });
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": input.format === "pdf" ? "application/pdf" : "application/postscript",
        "Content-Disposition": `attachment; filename="${createQrDownloadFileName(qr.name, input.format)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(warning ? { "X-QR-Export-Warning": warning } : {}),
      },
    });
  } catch (error) {
    if (error instanceof QrExportError)
      return NextResponse.json({ error: error.code }, { status: error.status });
    const domainError = qrErrorStatus(error);
    if (domainError) return NextResponse.json({ error: domainError.error }, { status: domainError.status });
    throw error;
  }
}
