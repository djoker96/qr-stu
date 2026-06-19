# Tasks: Campaigns (8H)

> Input: `campaigns.plan.md`. TDD — test RED trước, code sau. Mỗi task ≤5 files.

---

### Task 1: DB Schema — campaigns table + qr_codes.campaignId

**Files:**
- Modify: `packages/db/src/schema.ts`
- Run: `bun run generate` + `bun run migrate` (from `packages/db/`)

- [ ] **Step 1: Add campaign_status enum + campaigns table to schema.ts**

In `packages/db/src/schema.ts`, add:

```typescript
export const campaignStatus = pgEnum("campaign_status", ["draft", "active", "ended"]);
```

Then after `qrScanEvents` (or before `usageCounters`), add:

```typescript
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: campaignStatus("status").notNull().default("draft"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("campaign_ws_idx").on(t.workspaceId)],
);
```

- [ ] **Step 2: Add campaignId column to qr_codes**

In the `qrCodes` table definition, add after `archivedAt`:

```typescript
    campaignId: uuid("campaign_id").references(() => campaigns.id),
```

- [ ] **Step 3: Generate + apply migration**

```bash
cd packages/db
bun run generate
bun run migrate
```

- [ ] **Step 4: Verify typecheck**

```bash
bun run typecheck
```

- [ ] **Step 5: Commit**

```bash
git add packages/db/src/schema.ts packages/db/drizzle/
git commit -m "feat(db): add campaigns table + campaignId on qr_codes"
```

---

### Task 2: campaign CRUD logic

**Files:**
- Create: `packages/qr-core/src/campaign.ts`
- Create: `packages/qr-core/tests/campaign.test.ts` (unit)
- Create: `packages/qr-core/tests/campaign.integration.test.ts` (integration)

- [ ] **Step 1: Write failing unit tests**

Create `packages/qr-core/tests/campaign.test.ts` with test structure for:
- `createCampaign` validation (endDate > startDate)
- `listCampaigns` sort/paginate params

- [ ] **Step 2: Implement campaign.ts**

Create `packages/qr-core/src/campaign.ts`:

```typescript
import { eq, and, like, sql, desc, asc, count } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export type CampaignStatus = "draft" | "active" | "ended";

export interface CreateCampaignInput {
  workspaceId: string;
  name: string;
  description?: string;
  startDate?: Date;
  endDate?: Date;
}

// validate endDate > startDate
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
  const [created] = await db
    .insert(schema.campaigns)
    .values({
      workspaceId: input.workspaceId,
      name: input.name,
      description: input.description ?? null,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
    })
    .returning();
  return created!;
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
  if (search) conditions.push(like(schema.campaigns.name, `%${search}%`));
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
    .where(and(...conditions));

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
  // First, detach all QR codes from this campaign
  await db
    .update(schema.qrCodes)
    .set({ campaignId: null })
    .where(and(
      eq(schema.qrCodes.campaignId, campaignId),
      eq(schema.qrCodes.workspaceId, workspaceId),
    ));
  // Then delete the campaign
  await db
    .delete(schema.campaigns)
    .where(and(
      eq(schema.campaigns.id, campaignId),
      eq(schema.campaigns.workspaceId, workspaceId),
    ));
}
```

- [ ] **Step 3: Write integration tests**

Create `packages/qr-core/tests/campaign.integration.test.ts` with tests for:
- Tạo campaign thành công
- Tạo campaign với endDate < startDate → lỗi
- List campaign search/filter/sort
- Update campaign
- Delete campaign (QR campaignId set null)
- Cross-workspace deny

- [ ] **Step 4: Export from index.ts**

Add to `packages/qr-core/src/index.ts`:
```typescript
export * from "./campaign.ts";
```

- [ ] **Step 5: Run tests**

```bash
bun test packages/qr-core
```

- [ ] **Step 6: Commit**

```bash
git add packages/qr-core/src/campaign.ts packages/qr-core/src/index.ts packages/qr-core/tests/campaign.*.ts
git commit -m "feat(qr-core): campaign CRUD logic"
```

---

### Task 3: attach/detach QR + campaign report

**Files:**
- Modify: `packages/qr-core/src/campaign.ts` (thêm functions)
- Modify: `packages/qr-core/tests/campaign.integration.test.ts` (thêm tests)

- [ ] **Step 1: Thêm attach/detach + report functions**

Add to `packages/qr-core/src/campaign.ts`:

```typescript
export async function attachQrToCampaign(
  db: Db,
  campaignId: string,
  workspaceId: string,
  qrIds: string[],
): Promise<void> {
  // Verify campaign exists and belongs to workspace
  const campaign = await getCampaign(db, campaignId, workspaceId);
  if (!campaign) throw new Error("Campaign not found");

  // Update QR codes — scope workspace
  await db
    .update(schema.qrCodes)
    .set({ campaignId })
    .where(and(
      eq(schema.qrCodes.campaignId, null),
      eq(schema.qrCodes.workspaceId, workspaceId),
      sql`${schema.qrCodes.id} = ANY(${qrIds}::uuid[])`,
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
      eq(schema.qrCodes.campaignId, campaignId),
      eq(schema.qrCodes.workspaceId, workspaceId),
      sql`${schema.qrCodes.id} = ANY(${qrIds}::uuid[])`,
    ));
}

export interface CampaignReport {
  totalScans: number;
  uniqueScans: number;
  topQrs: Array<{ qrId: string; qrName: string; scanCount: number }>;
  dailyTrend: Array<{ date: string; scanCount: number }>;
}

export async function getCampaignReport(
  db: Db,
  campaignId: string,
  workspaceId: string,
  period?: { from?: Date; to?: Date },
): Promise<CampaignReport> {
  const campaign = await getCampaign(db, campaignId, workspaceId);
  if (!campaign) throw new Error("Campaign not found");

  // Get all QR ids in this campaign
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

  // Total scans
  const scanConditions = [sql`${schema.qrScanEvents.qrId} = ANY(${qrIds}::uuid[])`];
  if (period?.from) scanConditions.push(sql`${schema.qrScanEvents.scannedAt} >= ${period.from}`);
  if (period?.to) scanConditions.push(sql`${schema.qrScanEvents.scannedAt} <= ${period.to}`);

  const [{ total }] = await db
    .select({ total: count() })
    .from(schema.qrScanEvents)
    .where(and(...scanConditions));

  // Unique scans
  const uniqueSubquery = db
    .selectDistinct({
      qrId: schema.qrScanEvents.qrId,
      visitorHash: schema.qrScanEvents.visitorHash,
    })
    .from(schema.qrScanEvents)
    .where(and(...scanConditions))
    .as("u");
  const [{ unique }] = await db
    .select({ unique: count() })
    .from(uniqueSubquery);

  // Top QR
  const topQrs = await db
    .select({
      qrId: schema.qrScanEvents.qrId,
      scanCount: count(),
    })
    .from(schema.qrScanEvents)
    .where(and(...scanConditions))
    .groupBy(schema.qrScanEvents.qrId)
    .orderBy(desc(count()))
    .limit(10);

  const topQrsWithNames = topQrs.map(t => ({
    qrId: t.qrId,
    qrName: campaignQrs.find(q => q.id === t.qrId)?.name ?? "Unknown",
    scanCount: t.scanCount,
  }));

  // Daily trend (last 30 days by default)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const trendConditions = [
    sql`${schema.qrScanEvents.qrId} = ANY(${qrIds}::uuid[])`,
    sql`${schema.qrScanEvents.scannedAt} >= ${period?.from ?? thirtyDaysAgo}`,
  ];
  if (period?.to) trendConditions.push(sql`${schema.qrScanEvents.scannedAt} <= ${period.to}`);

  const dailyRows = await db
    .select({
      date: sql<string>`DATE(${schema.qrScanEvents.scannedAt})`,
      scanCount: count(),
    })
    .from(schema.qrScanEvents)
    .where(and(...trendConditions))
    .groupBy(sql`DATE(${schema.qrScanEvents.scannedAt})`)
    .orderBy(sql`DATE(${schema.qrScanEvents.scannedAt})`);

  return {
    totalScans: total,
    uniqueScans: unique,
    topQrs: topQrsWithNames,
    dailyTrend: dailyRows.map(r => ({ date: r.date, scanCount: r.scanCount })),
  };
}
```

- [ ] **Step 2: Thêm integration tests**
  - Attach QR to campaign → verify qr_codes.campaignId set
  - Detach QR → verify set null
  - Attach QR sai workspace → không ảnh hưởng
  - Campaign report: create scan events → verify total/unique/top/trend
  - Report empty campaign → 0 results

- [ ] **Step 3: Run tests**

```bash
bun test packages/qr-core
```

- [ ] **Step 4: Commit**

```bash
git add packages/qr-core/src/campaign.ts packages/qr-core/tests/campaign.integration.test.ts
git commit -m "feat(qr-core): attach/detach QR + campaign report"
```

---

### Task 4: API routes

**Files:**
- Create: `apps/web/app/api/workspaces/[id]/campaigns/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/qrs/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/report/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/campaigns/[campaignId]/attach/route.ts`

- [ ] **Step 1: Tạo route files**

Each route:
- POST/GET campaigns list → `apps/web/app/api/workspaces/[id]/campaigns/route.ts`
- GET/PATCH/DELETE campaign → `[campaignId]/route.ts`
- GET campaign QR list → `[campaignId]/qrs/route.ts`
- GET campaign report → `[campaignId]/report/route.ts`
- POST attach/detach → `[campaignId]/attach/route.ts`

Mỗi route qua `requireMembership(userId, wsId, 'qr:read'|'qr:write')`, gọi `getDb()`, map error → 400/403/404.

- [ ] **Step 2: Typecheck + build**

```bash
cd apps/web
npx tsc --noEmit
bun run build
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/api/workspaces/*/campaigns/
git commit -m "feat(api): campaign API routes"
```

---

### Task 5: UI — campaigns list, create, detail

**Files:**
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/page.tsx`
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/campaigns-client.tsx`
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/new/page.tsx`
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/new/create-client.tsx`
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/[campaignId]/page.tsx`
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/[campaignId]/detail-client.tsx`

- [ ] **Step 1: Campaigns list page** — table with name, status, date range, scan count, action buttons
- [ ] **Step 2: Campaign create** — form name, description, start/end date
- **Step 3: Campaign detail** — info + QR list + report (total scans, top QR, daily trend chart)
- **Step 4: Integrate into sidebar** — thêm "Campaigns" link bên cạnh "QR Codes"

- [ ] **Step 5: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/(app)/workspaces/*/campaigns/
git commit -m "feat(ui): campaign list, create, detail pages"
```

---

### Task 6: Campaign reporting UI

**Files:**
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/[campaignId]/report-client.tsx`
- (tùy chọn) Sửa sidebar

- [ ] **Step 1: UI report chart** — total scans card, unique scans card, top QR table, daily trend mini area chart (tái dùng `AreaChart.tsx`)
- [ ] **Step 2: Period selector** — 7d/30d/90d filter cho report
- [ ] **Step 3: Integrate vào campaign detail page**

- [ ] **Step 4: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/(app)/workspaces/*/campaigns/
git commit -m "feat(ui): campaign report page with charts"