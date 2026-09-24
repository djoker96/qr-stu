import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard";
import { getRevenueSummary, listAdminPayments, parseRevenueFilters } from "@/lib/admin-revenue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const filters = parseRevenueFilters(new URL(req.url).searchParams);
  if (!filters) return NextResponse.json({ error: "invalid_filters" }, { status: 400 });
  const db = getDb();
  const [summary, payments] = await Promise.all([getRevenueSummary(db, filters), listAdminPayments(db, filters)]);
  return NextResponse.json({ filters, ...summary, ...payments }, { headers: { "cache-control": "private, no-store" } });
}
