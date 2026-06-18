import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { getExportRows, rowsToCsv, periodToDates } from "@/lib/report-export";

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

  if (format === "excel") {
    // Excel sẽ implement ở Task 2
    return new Response("Excel chưa hỗ trợ", { status: 501 });
  }

  const csv = rowsToCsv(rows);
  const filename = `report-${period}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
