import { getCurrentUser } from "@/lib/auth-guard";
import { getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import {
  getExportRows,
  rowsToCsv,
  rowsToXlsx,
  periodToDates,
} from "@/lib/report-export";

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

  try {
    const { format, period } = (await request.json()) as {
      format: "csv" | "excel";
      period: string;
    };

    const { from, to } = periodToDates(period);
    const rows = await getExportRows(db, workspaceId, from, to);

    const now = new Date().toISOString().slice(0, 10);

    if (format === "excel") {
      const buf = rowsToXlsx(rows);
      return new Response(new Blob([buf as any]), {
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="report-${now}.xlsx"`,
        },
      });
    }

    const csv = rowsToCsv(rows);
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="report-${now}.csv"`,
      },
    });
  } catch (err) {
    console.error("Export error:", err);
    return new Response("Export failed", { status: 500 });
  }
}
