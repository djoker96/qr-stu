import { getCurrentUser } from "@/lib/auth-guard";
import { getMembership } from "@qr/workspace";
import { getDb } from "@qr/db";
import {
  getExportRows,
  isReportPeriod,
  rowsToCsv,
  rowsToXlsx,
  periodToDates,
} from "@/lib/report-export";
import { featureGate } from "@/lib/plan-guard";
import { ReportDocument } from "@/components/report-pdf";
import { renderToStream, type DocumentProps } from "@react-pdf/renderer";
import React, { type JSXElementConstructor, type ReactElement } from "react";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

  const denied = await featureGate(workspaceId, "report_export");
  if (denied) return denied;

  try {
    const { format, period, from: customFrom, to: customTo } = (await request.json()) as {
      format: "csv" | "excel" | "pdf";
      period: unknown;
      from?: string;
      to?: string;
    };
    if (!isReportPeriod(period) || !["csv", "excel", "pdf"].includes(format)) {
      return new Response("Invalid report options", { status: 400 });
    }

    const { from, to } = periodToDates(period, new Date(), customFrom, customTo);
    const rows = await getExportRows(db, workspaceId, from, to);

    const now = new Date().toISOString().slice(0, 10);

    if (format === "excel") {
      const buf = rowsToXlsx(rows);
      return new Response(Buffer.from(buf), {
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="report-${now}.xlsx"`,
        },
      });
    }

    if (format === "pdf") {
      const periodLabel = period === "custom"
        ? `${customFrom} - ${customTo}`
        : period === "all"
          ? "All time"
          : period === "1"
            ? "Yesterday"
            : `Last ${period} days`;
      const element = React.createElement(ReportDocument, {
        rows,
        periodLabel,
      }) as unknown as ReactElement<DocumentProps, string | JSXElementConstructor<unknown>>;
      const nodeStream = await renderToStream(element);
      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        nodeStream.on("data", (chunk: unknown) =>
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)),
        );
        nodeStream.on("end", resolve);
        nodeStream.on("error", reject);
      });
      const pdf = Buffer.concat(chunks);
      return new Response(pdf, {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="report-${now}.pdf"`,
          "content-length": String(pdf.byteLength),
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
    if (err instanceof RangeError) return new Response(err.message, { status: 400 });
    console.error("Export error:", err);
    return new Response("Export failed", { status: 500 });
  }
}
