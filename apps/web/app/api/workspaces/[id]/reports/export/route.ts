import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;
    const db = getDb();

    const role = await getMembership(db, workspaceId, user.id);
    if (!role) return new Response("Unauthorized", { status: 403 });

    const { format, period } = (await request.json()) as { format: "pdf" | "excel"; period: string };

    // Get workspace data for report
    const [ws] = await db
      .select({ name: schema.workspaces.name })
      .from(schema.workspaces)
      .where(eq(schema.workspaces.id, workspaceId));

    // Construct report data (simplified version)
    const reportData = {
      workspace: ws?.name ?? "Unknown",
      period,
      generatedAt: new Date().toISOString(),
      data: {
        placeholder: "Report content",
      },
    };

    if (format === "pdf") {
      // Return CSV as PDF simulation (actual PDF generation would need a library)
      const csvContent = `Workspace,${ws?.name}\nPeriod,${period}\nGenerated,${new Date().toISOString()}\n`;
      return new Response(Buffer.from(csvContent), {
        headers: {
          "content-type": "text/csv",
          "content-disposition": `attachment; filename="report-${period}.csv"`,
        },
      });
    } else {
      // Return Excel (XLSX as CSV for now)
      const csvContent = `Workspace,${ws?.name}\nPeriod,${period}\nGenerated,${new Date().toISOString()}\n`;
      return new Response(Buffer.from(csvContent), {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="report-${period}.xlsx"`,
        },
      });
    }
  } catch (err) {
    console.error("Export error:", err);
    return new Response("Export failed", { status: 500 });
  }
}
