import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

export async function GET(_req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const db = getDb();
  const coupons = await db
    .select()
    .from(schema.coupons)
    .orderBy(schema.coupons.createdAt)
    .limit(200);

  return NextResponse.json({ coupons });
}

interface CreateBody {
  code?: string;
  discountType?: "fixed" | "percent";
  discountValue?: number;
  maxUses?: number | null;
  expiresAt?: string | null;
}

export async function POST(req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as CreateBody;
  const { code, discountType, discountValue, maxUses, expiresAt } = body;

  if (
    !code ||
    !discountType || !["fixed", "percent"].includes(discountType) ||
    typeof discountValue !== "number" || discountValue <= 0 ||
    (discountType === "percent" && discountValue > 100)
  ) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const db = getDb();
  try {
    const [created] = await db
      .insert(schema.coupons)
      .values({
        code: code.toUpperCase(),
        discountType,
        discountValue,
        maxUses: maxUses ?? null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      })
      .returning();
    return NextResponse.json({ coupon: created }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("unique")) {
      return NextResponse.json({ error: "code_exists" }, { status: 409 });
    }
    throw e;
  }
}