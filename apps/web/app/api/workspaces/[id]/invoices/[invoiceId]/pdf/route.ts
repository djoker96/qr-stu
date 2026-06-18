import { and, eq } from "drizzle-orm";
import { renderToStream, type DocumentProps } from "@react-pdf/renderer";
import { getDb, schema } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { buildInvoicePdfData } from "@qr/billing-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { InvoiceDocument } from "@/components/invoice-pdf";
import React, { type ReactElement, type JSXElementConstructor } from "react";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; invoiceId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id: workspaceId, invoiceId } = await params;
  const db = getDb();

  const role = await getMembership(db, workspaceId, user.id);
  if (!role) return new Response("Forbidden", { status: 403 });

  const [invoice] = await db
    .select({
      number: schema.invoices.number,
      amount: schema.invoices.amount,
      issuedAt: schema.invoices.issuedAt,
      taxInfo: schema.invoices.taxInfo,
    })
    .from(schema.invoices)
    .where(
      and(
        eq(schema.invoices.id, invoiceId),
        eq(schema.invoices.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  if (!invoice) return new Response("Not Found", { status: 404 });

  const pdfData = buildInvoicePdfData({
    number: invoice.number,
    amount: invoice.amount,
    issuedAt: invoice.issuedAt,
    taxInfo: invoice.taxInfo ?? {},
  });

  const element = React.createElement(InvoiceDocument, { data: pdfData }) as unknown as ReactElement<DocumentProps, string | JSXElementConstructor<unknown>>;
  const nodeStream = await renderToStream(element);

  // Convert Node.js ReadableStream → Web ReadableStream
  const { Readable } = await import("stream");
  const webStream = Readable.toWeb(nodeStream as unknown as import("stream").Readable) as unknown as ReadableStream;

  const safeFilename = pdfData.number.replace(/[^a-zA-Z0-9\-_]/g, "_");
  return new Response(webStream as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${safeFilename}.pdf"`,
    },
  });
}
