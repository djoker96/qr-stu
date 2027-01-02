import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { type Db, schema } from "@qr/db";
import { escapeLike } from "./search.ts";

/** Trần kỹ thuật chống lạm dụng, không phải hạn mức theo gói. */
export const MAX_BARCODES_PER_WORKSPACE = 1000;

export type BarcodeRow = typeof schema.barcodes.$inferSelect;
export type BarcodeInput = Pick<BarcodeRow, "name" | "format" | "value" | "addon" | "design">;

export class BarcodeLimitError extends Error {
  constructor(public used: number) {
    super("barcode_limit_reached");
    this.name = "BarcodeLimitError";
  }
}

const scoped = (workspaceId: string, id: string) =>
  and(eq(schema.barcodes.id, id), eq(schema.barcodes.workspaceId, workspaceId));

export async function createBarcode(db: Db, workspaceId: string, input: BarcodeInput, limit = MAX_BARCODES_PER_WORKSPACE): Promise<BarcodeRow> {
  return db.transaction(async (tx) => {
    // Khoá hàng workspace để hai yêu cầu cùng lúc không cùng lọt qua trần.
    await tx.select({ id: schema.workspaces.id }).from(schema.workspaces).where(eq(schema.workspaces.id, workspaceId)).for("update");
    const [row] = await tx.select({ used: count() }).from(schema.barcodes).where(eq(schema.barcodes.workspaceId, workspaceId));
    if (row!.used >= limit) throw new BarcodeLimitError(row!.used);
    const [created] = await tx.insert(schema.barcodes).values({ ...input, workspaceId }).returning();
    return created!;
  });
}

export async function getBarcode(db: Db, workspaceId: string, id: string): Promise<BarcodeRow | undefined> {
  const [row] = await db.select().from(schema.barcodes).where(scoped(workspaceId, id)).limit(1);
  return row;
}

export async function listBarcodes(
  db: Db,
  workspaceId: string,
  { search, format, page = 1, pageSize = 20 }: { search?: string; format?: string; page?: number; pageSize?: number } = {},
): Promise<{ items: BarcodeRow[]; total: number }> {
  const term = search?.trim() ? `%${escapeLike(search.trim())}%` : null;
  const where = and(
    eq(schema.barcodes.workspaceId, workspaceId),
    format ? eq(schema.barcodes.format, format) : undefined,
    term ? or(ilike(schema.barcodes.name, term), ilike(schema.barcodes.value, term)) : undefined,
  );
  const [items, [row]] = await Promise.all([
    db.select().from(schema.barcodes).where(where)
      .orderBy(desc(schema.barcodes.createdAt), desc(schema.barcodes.id))
      .limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(schema.barcodes).where(where),
  ]);
  return { items, total: row!.total };
}

export async function updateBarcode(db: Db, workspaceId: string, id: string, input: BarcodeInput): Promise<BarcodeRow | undefined> {
  const [row] = await db.update(schema.barcodes).set({ ...input, updatedAt: new Date() }).where(scoped(workspaceId, id)).returning();
  return row;
}

export async function deleteBarcode(db: Db, workspaceId: string, id: string): Promise<boolean> {
  const rows = await db.delete(schema.barcodes).where(scoped(workspaceId, id)).returning({ id: schema.barcodes.id });
  return rows.length > 0;
}
