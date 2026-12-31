import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { BarcodeLimitError, createBarcode, listBarcodes, MAX_BARCODES_PER_WORKSPACE } from "@qr/qr-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { isBarcodeFormat } from "@/lib/barcode-data.ts";
import { toSavedBarcode } from "@/lib/barcode-record.ts";
import { parseBarcodeBody } from "@/lib/barcode-request.ts";
import { quotaExceededResponse } from "@/lib/plan-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:read"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const query = new URL(req.url).searchParams;
  const format = query.get("format");
  const { items, total } = await listBarcodes(getDb(), id, {
    search: query.get("search") ?? undefined,
    format: isBarcodeFormat(format) ? format : undefined,
    page: Math.max(1, Math.trunc(Number(query.get("page"))) || 1),
  });
  return NextResponse.json({ items: items.map(toSavedBarcode), total });
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, "qr:write"); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }

  const parsed = parseBarcodeBody(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json(parsed.error, { status: 400 });
  try {
    const barcode = await createBarcode(getDb(), id, parsed.input);
    return NextResponse.json({ barcode: toSavedBarcode(barcode) }, { status: 201 });
  } catch (error) {
    if (error instanceof BarcodeLimitError) return quotaExceededResponse("barcode", error.used, MAX_BARCODES_PER_WORKSPACE);
    throw error;
  }
}
