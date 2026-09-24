import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard";
import { listAdminPayments, parseRevenueFilters } from "@/lib/admin-revenue";
import { escapeCsvCell } from "@/lib/csv";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const filters = parseRevenueFilters(new URL(req.url).searchParams);
  if (!filters) return NextResponse.json({ error: "invalid_filters" }, { status: 400 });
  const { rows, total } = await listAdminPayments(getDb(), filters, 10_001, 0);
  if (total > 10_000) return NextResponse.json({ error: "too_many_rows" }, { status: 413 });
  const header = ["Ngày ghi nhận", "Workspace", "Email chủ", "Cổng", "Mã giao dịch", "Trạng thái", "Tiền tệ", "Số tiền đơn vị nhỏ nhất", "Gói", "Chu kỳ", "Hóa đơn"];
  const csv = [header.join(","), ...rows.map((row) => [
    row.createdAt.toISOString(), row.workspaceName, row.ownerEmail, row.gateway,
    row.gatewayTxnId, row.status, row.currency, row.amount, row.planTier, row.billingCycle, row.invoiceNumber,
  ].map(escapeCsvCell).join(","))].join("\r\n");
  return new Response(`\uFEFF${csv}`, { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="payments-${filters.from}-${filters.to}.csv"`,
    "cache-control": "private, no-store",
  } });
}
