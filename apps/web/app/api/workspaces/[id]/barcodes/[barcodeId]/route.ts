import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { deleteBarcode, getBarcode, updateBarcode } from "@qr/qr-core";
import type { Action } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { isUuid, toSavedBarcode } from "@/lib/barcode-record.ts";
import { parseBarcodeBody } from "@/lib/barcode-request.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; barcodeId: string }> };

const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

/** `null` khi được phép; mã không đúng dạng UUID trả 404 thay vì lỗi database. */
async function denied({ params }: Ctx, action: Action): Promise<NextResponse | null> {
  const { id, barcodeId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { await requireMembership(user.id, id, action); }
  catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  return isUuid(barcodeId) ? null : notFound();
}

export async function GET(_req: Request, ctx: Ctx) {
  const refusal = await denied(ctx, "qr:read");
  if (refusal) return refusal;
  const { id, barcodeId } = await ctx.params;
  const barcode = await getBarcode(getDb(), id, barcodeId);
  return barcode ? NextResponse.json({ barcode: toSavedBarcode(barcode) }) : notFound();
}

export async function PATCH(req: Request, ctx: Ctx) {
  const refusal = await denied(ctx, "qr:write");
  if (refusal) return refusal;
  const { id, barcodeId } = await ctx.params;
  const parsed = parseBarcodeBody(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json(parsed.error, { status: 400 });
  const barcode = await updateBarcode(getDb(), id, barcodeId, parsed.input);
  return barcode ? NextResponse.json({ barcode: toSavedBarcode(barcode) }) : notFound();
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const refusal = await denied(ctx, "qr:write");
  if (refusal) return refusal;
  const { id, barcodeId } = await ctx.params;
  return await deleteBarcode(getDb(), id, barcodeId) ? NextResponse.json({ ok: true }) : notFound();
}
