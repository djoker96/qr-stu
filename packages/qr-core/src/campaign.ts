import { eq, and, ilike, sql, desc, asc, count, inArray, isNull, gte, lte } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { escapeLike } from "./search.ts";

export type CampaignStatus = "draft" | "active" | "ended";

export interface CreateCampaignInput {
  workspaceId: string;
  name: string;
  description?: string;
  status?: CampaignStatus;
  startDate?: Date;
  endDate?: Date;
  objective?: string;
  channels?: string[];
  kpiMetric?: string;
  kpiTarget?: number;
  ownerIds?: Array<{ userId: string; isLead: boolean }>;
}

function validateDates(startDate?: Date | null, endDate?: Date | null): void {
  if (startDate && endDate && endDate <= startDate) {
    throw new Error("endDate must be after startDate");
  }
}

export async function createCampaign(
  db: Db,
  input: CreateCampaignInput,
): Promise<typeof schema.campaigns.$inferSelect> {
  validateDates(input.startDate, input.endDate);
  return await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schema.campaigns)
      .values({
        workspaceId: input.workspaceId,
        name: input.name,
        description: input.description ?? null,
        status: input.status ?? "draft",
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        objective: input.objective ?? null,
        channels: input.channels ?? null,
        kpiMetric: input.kpiMetric ?? null,
        kpiTarget: input.kpiTarget ?? null,
      })
      .returning();

    if (input.ownerIds?.length) {
      await tx.insert(schema.campaignOwners).values(
        input.ownerIds.map((o) => ({
          campaignId: created!.id,
          userId: o.userId,
          isLead: o.isLead,
        })),
      );
    }

    return created!;
  });
}

export async function getCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
): Promise<typeof schema.campaigns.$inferSelect | undefined> {
  return db.query.campaigns.findFirst({
    where: and(
      eq(schema.campaigns.id, campaignId),
      eq(schema.campaigns.workspaceId, workspaceId),
    ),
  });
}

export async function listCampaigns(
  db: Db,
  workspaceId: string,
  opts: {
    search?: string;
    status?: CampaignStatus;
    sort?: "createdAt" | "name" | "startDate";
    order?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ campaigns: (typeof schema.campaigns.$inferSelect)[]; total: number }> {
  const { search, status, sort = "createdAt", order = "desc", limit = 20, offset = 0 } = opts;
  const conditions = [eq(schema.campaigns.workspaceId, workspaceId)];
  if (search) {
    conditions.push(ilike(schema.campaigns.name, `%${escapeLike(search)}%`));
  }
  if (status) conditions.push(eq(schema.campaigns.status, status));

  const orderBy = order === "desc"
    ? desc(schema.campaigns[sort])
    : asc(schema.campaigns[sort]);

  const campaigns = await db
    .select()
    .from(schema.campaigns)
    .where(and(...conditions))
    .orderBy(orderBy)
    .limit(limit)
    .offset(offset);

  const [{ total }] = await db
    .select({ total: count() })
    .from(schema.campaigns)
    .where(and(...conditions)) as [{ total: number }];

  return { campaigns, total };
}

export async function updateCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
  updates: {
    name?: string;
    description?: string;
    status?: CampaignStatus;
    startDate?: Date | null;
    endDate?: Date | null;
  },
): Promise<typeof schema.campaigns.$inferSelect> {
  const existing = await getCampaign(db, campaignId, workspaceId);
  if (!existing) throw new Error("Campaign not found");

  const startDate = updates.startDate !== undefined ? updates.startDate : existing.startDate;
  const endDate = updates.endDate !== undefined ? updates.endDate : existing.endDate;
  validateDates(startDate, endDate);

  const [updated] = await db
    .update(schema.campaigns)
    .set({
      ...updates,
      startDate: updates.startDate !== undefined ? updates.startDate : undefined,
      endDate: updates.endDate !== undefined ? updates.endDate : undefined,
    })
    .where(and(
      eq(schema.campaigns.id, campaignId),
      eq(schema.campaigns.workspaceId, workspaceId),
    ))
    .returning();
  if (!updated) throw new Error("Campaign not found");
  return updated;
}

export async function deleteCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
): Promise<void> {
  await db
    .update(schema.qrCodes)
    .set({ campaignId: null })
    .where(and(
      eq(schema.qrCodes.campaignId, campaignId),
      eq(schema.qrCodes.workspaceId, workspaceId),
    ));
  await db
    .delete(schema.campaigns)
    .where(and(
      eq(schema.campaigns.id, campaignId),
      eq(schema.campaigns.workspaceId, workspaceId),
    ));
}

export async function attachQrToCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
  qrIds: string[],
): Promise<void> {
  const campaign = await getCampaign(db, campaignId, workspaceId);
  if (!campaign) throw new Error("Campaign not found");

  await db
    .update(schema.qrCodes)
    .set({ campaignId })
    .where(and(
      eq(schema.qrCodes.workspaceId, workspaceId),
      isNull(schema.qrCodes.campaignId),
      inArray(schema.qrCodes.id, qrIds),
    ));
}

export async function detachQrFromCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
  qrIds: string[],
): Promise<void> {
  await db
    .update(schema.qrCodes)
    .set({ campaignId: null })
    .where(and(
      eq(schema.qrCodes.workspaceId, workspaceId),
      eq(schema.qrCodes.campaignId, campaignId),
      inArray(schema.qrCodes.id, qrIds),
    ));
}

export interface CampaignReport {
  totalScans: number;
  uniqueScans: number;
  topQrs: Array<{ qrId: string; qrName: string; scanCount: number }>;
  dailyTrend: Array<{ date: string; scanCount: number; uniqueCount: number }>;
}

export async function getCampaignReport(
  db: Db,
  campaignId: string,
  workspaceId: string,
  period?: { from?: Date; to?: Date },
): Promise<CampaignReport> {
  const campaign = await getCampaign(db, campaignId, workspaceId);
  if (!campaign) throw new Error("Campaign not found");

  const campaignQrs = await db
    .select({ id: schema.qrCodes.id, name: schema.qrCodes.name })
    .from(schema.qrCodes)
    .where(and(
      eq(schema.qrCodes.campaignId, campaignId),
      eq(schema.qrCodes.workspaceId, workspaceId),
    ));
  const qrIds = campaignQrs.map(q => q.id);

  if (qrIds.length === 0) {
    return { totalScans: 0, uniqueScans: 0, topQrs: [], dailyTrend: [] };
  }

  const qrFilter = inArray(schema.qrScanEvents.qrId, qrIds);
  const notBot = eq(schema.qrScanEvents.isBot, false);
  const fromFilter = period?.from ? gte(schema.qrScanEvents.scannedAt, period.from) : undefined;
  const toFilter = period?.to ? lte(schema.qrScanEvents.scannedAt, period.to) : undefined;
  const scanWhere = and(qrFilter, notBot, fromFilter, toFilter);

  const uniqueSubquery = db
    .selectDistinct({
      qrId: schema.qrScanEvents.qrId,
      visitorHash: schema.qrScanEvents.visitorHash,
    })
    .from(schema.qrScanEvents)
    .where(scanWhere)
    .as("u");

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const trendWhere = and(
    qrFilter,
    notBot,
    gte(schema.qrScanEvents.scannedAt, period?.from ?? thirtyDaysAgo),
    period?.to ? lte(schema.qrScanEvents.scannedAt, period.to) : undefined,
  );

  // 4 query độc lập nhau — song song thay vì 4 × RTT.
  const [[totalRow], [uniqueRow], topQrs, dailyRows] = await Promise.all([
    db.select({ total: count() }).from(schema.qrScanEvents).where(scanWhere),

    db.select({ unique: count() }).from(uniqueSubquery),

    db
      .select({
        qrId: schema.qrScanEvents.qrId,
        scanCount: count(),
      })
      .from(schema.qrScanEvents)
      .where(scanWhere)
      .groupBy(schema.qrScanEvents.qrId)
      .orderBy(desc(count()))
      .limit(10),

    db
      .select({
        date: sql<string>`DATE(${schema.qrScanEvents.scannedAt})`,
        scanCount: count(),
        uniqueCount: sql<number>`count(DISTINCT ${schema.qrScanEvents.visitorHash})`,
      })
      .from(schema.qrScanEvents)
      .where(trendWhere)
      .groupBy(sql`DATE(${schema.qrScanEvents.scannedAt})`)
      .orderBy(sql`DATE(${schema.qrScanEvents.scannedAt})`),
  ]);

  const topQrsWithNames = topQrs.map(t => ({
    qrId: t.qrId,
    qrName: campaignQrs.find(q => q.id === t.qrId)?.name ?? "Unknown",
    scanCount: t.scanCount,
  }));

  return {
    totalScans: totalRow?.total ?? 0,
    uniqueScans: uniqueRow?.unique ?? 0,
    topQrs: topQrsWithNames,
    dailyTrend: dailyRows.map(r => ({ date: r.date, scanCount: r.scanCount, uniqueCount: r.uniqueCount })),
  };
}