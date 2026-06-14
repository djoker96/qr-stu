import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import type { InvoiceTaxInfo } from "@qr/db/schema";

export interface InvoicePdfData {
  number: string;
  issuedAt: string;
  amount: number;
  currency: "VND";
  taxInfo: InvoiceTaxInfo;
}

// Số hóa đơn: INV-YYYYMM-<6 hex từ payment id>. Clock inject để test.
export function invoiceNumber(now: Date, paymentId: string): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `INV-${ym}-${paymentId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export async function createInvoice(
  db: Db,
  paymentId: string,
  taxInfo: InvoiceTaxInfo,
  now: Date,
) {
  const payment = await db.query.payments.findFirst({
    where: eq(schema.payments.id, paymentId),
  });
  if (!payment) throw new Error(`payment not found: ${paymentId}`);
  if (payment.status !== "success") throw new Error(`payment not successful: ${paymentId}`);

  const number = invoiceNumber(now, payment.id);
  const [invoice] = await db
    .insert(schema.invoices)
    .values({
      workspaceId: payment.workspaceId,
      paymentId: payment.id,
      number,
      amount: payment.amount,
      taxInfo,
    })
    .returning();
  return invoice!;
}

// Data cho renderer PDF (§8N.6). Render thực tế ở rìa (apps/web).
export function buildInvoicePdfData(invoice: {
  number: string;
  issuedAt: Date;
  amount: number;
  taxInfo: InvoiceTaxInfo;
}): InvoicePdfData {
  return {
    number: invoice.number,
    issuedAt: invoice.issuedAt.toISOString(),
    amount: invoice.amount,
    currency: "VND",
    taxInfo: invoice.taxInfo,
  };
}
