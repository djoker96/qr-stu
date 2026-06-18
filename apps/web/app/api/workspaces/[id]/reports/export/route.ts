import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getExportRows, rowsToCsv, rowsToXlsx, periodToDates } from "@/lib/report-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id: workspaceId } = await params;
  const db = getDb();

  const role = await getMembership(db, workspaceId, user.id);
  if (!role) return new Response("Forbidden", { status: 403 });

  const { format, period, qrIds } = (await request.json()) as {
    format: "csv" | "excel";
    period: string;
    qrIds?: string[];
  };

  const { from, to } = periodToDates(period);
  const rows = await getExportRows(db, workspaceId, from, to, qrIds);

  const safePeriod = String(period).replace(/[^a-zA-Z0-9_-]/g, "");

  if (format === "excel") {
    const buf = rowsToXlsx(rows);
    const filename = `report-${safePeriod}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const csv = rowsToCsv(rows);
  const filename = `report-${safePeriod}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
