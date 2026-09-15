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
      currency: schema.invoices.currency,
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
    currency: invoice.currency,
    issuedAt: invoice.issuedAt,
    taxInfo: invoice.taxInfo ?? {},
  });

  const element = React.createElement(InvoiceDocument, { data: pdfData }) as unknown as ReactElement<DocumentProps, string | JSXElementConstructor<unknown>>;
  const nodeStream = await renderToStream(element);

  // Buffer entire PDF before sending — streaming via Readable.toWeb can produce
  // incomplete output because pdfkit emits data before the Web ReadableStream
  // consumer is attached.
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    nodeStream.on("data", (chunk: unknown) =>
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)),
    );
    nodeStream.on("end", resolve);
    nodeStream.on("error", reject);
  });
  const pdfBuffer = Buffer.concat(chunks);

  const safeFilename = pdfData.number.replace(/[^a-zA-Z0-9\-_]/g, "_");
  return new Response(pdfBuffer, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${safeFilename}.pdf"`,
      "content-length": String(pdfBuffer.byteLength),
    },
  });
}
