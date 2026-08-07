/**
 * Seed demo QR code + scan events for demo@xqrcode.local
 * Run: bun scripts/seed-demo-qr.ts
 */
import { drizzle } from "../packages/db/node_modules/drizzle-orm/postgres-js/index.js";
import postgres from "../packages/db/node_modules/postgres/src/index.js";
import * as schema from "../packages/db/src/schema.ts";
import { eq, and } from "../packages/db/node_modules/drizzle-orm/index.js";
import crypto from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@xqrcode.local";
const sql = postgres(DATABASE_URL);
const db = drizzle(sql, { schema });

function sha256(s: string) {
  return crypto.createHash("sha256").update(s).digest("hex").slice(0, 32);
}

function pick<T>(arr: T[], weights?: number[]): T {
  if (!weights) return arr[Math.floor(Math.random() * arr.length)]!;
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < arr.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return arr[i]!;
  }
  return arr[arr.length - 1]!;
}

const DEVICES  = ["Mobile", "Desktop", "Tablet"];
const DEV_W    = [0.72, 0.21, 0.07];
const OSes     = ["iOS", "Android", "Windows", "macOS", "Linux"];
const OS_W     = [0.38, 0.34, 0.17, 0.09, 0.02];
const BROWSERS = ["Chrome", "Safari", "Firefox", "Edge", "Samsung Internet"];
const BR_W     = [0.55, 0.28, 0.07, 0.05, 0.05];
const COUNTRIES = ["VN", "US", "TH", "SG", "MY", "AU", "FR"];
const CNTRY_W   = [0.69, 0.09, 0.07, 0.06, 0.04, 0.03, 0.02];

// ─── Scan plan ─────────────────────────────────────
// Total:   3 842   Unique: 2 156   Return: 1 686   Today: 24
// 30-day window: ~1 500   Pre-30-day history: ~2 318
const TOTAL_SCANS   = 3842;
const UNIQUE_COUNT  = 2156;
const TODAY_SCANS   = 24;

// Build visitor pool (2 156 unique hashes)
const VISITOR_POOL = Array.from({ length: UNIQUE_COUNT }, (_, i) =>
  sha256(`visitor-${i}-demo-2026`)
);
// ~300 frequent visitors each return ~5-6 times (300 × 5.6 ≈ 1 686 extra scans)
const RETURN_POOL = VISITOR_POOL.slice(0, 300);

function randomVisitorHash(returnProb = 0.44): string {
  return Math.random() < returnProb
    ? pick(RETURN_POOL)!
    : pick(VISITOR_POOL)!;
}

// Daily scan counts over 90 days (index 0 = oldest, 89 = yesterday, 90 = today)
// Peak around day 55-70 (Tet period), steady decline, 24 today
function dailyCounts(): number[] {
  const days: number[] = [];
  for (let i = 0; i < 90; i++) {
    const ago = 90 - i; // days ago (90..1)
    let base: number;
    if (ago > 80) base = 15 + Math.round(Math.random() * 10);       // early ramp up
    else if (ago > 60) base = 35 + Math.round(Math.random() * 20);  // rising
    else if (ago > 45) base = 60 + Math.round(Math.random() * 30);  // peak (Tet zone)
    else if (ago > 30) base = 50 + Math.round(Math.random() * 25);  // post-peak
    else if (ago > 7)  base = 40 + Math.round(Math.random() * 20);  // last 30 days
    else               base = 30 + Math.round(Math.random() * 15);  // last week
    days.push(base);
  }
  // Today = exactly 24
  days.push(TODAY_SCANS);
  return days;
}

// ─── Main ─────────────────────────────────────────
async function main() {
  const now = new Date();

  // 1. Upsert demo account
  let owner = (await db.select().from(schema.users).where(eq(schema.users.email, DEMO_EMAIL)).limit(1))[0];
  if (!owner) {
    [owner] = await db.insert(schema.users).values({
      email: DEMO_EMAIL,
      name: "Dat Joker",
      emailVerifiedAt: now,
    }).returning();
    console.log(`✔ Created user ${DEMO_EMAIL}:`, owner!.id);
  } else {
    console.log(`→ Found user ${DEMO_EMAIL}:`, owner.id);
  }
  const userId = owner!.id;

  // 2. Upsert An Nguyen (QR creator)
  let anUser = (await db.select().from(schema.users).where(eq(schema.users.email, "an.nguyen@demo.local")).limit(1))[0];
  if (!anUser) {
    [anUser] = await db.insert(schema.users).values({
      email: "an.nguyen@demo.local",
      name: "An Nguyen",
      emailVerifiedAt: now,
    }).returning();
    console.log("✔ Created user An Nguyen:", anUser!.id);
  } else {
    console.log("→ Found user An Nguyen:", anUser!.id);
  }

  // 3. Find or create workspace "9chum Demo"
  let ws = (await db.select().from(schema.workspaces).where(eq(schema.workspaces.ownerId, userId)).limit(1))[0];
  if (!ws) {
    [ws] = await db.insert(schema.workspaces).values({
      name: "9chum Demo",
      ownerId: userId,
    }).returning();
    console.log("✔ Created workspace:", ws!.id);
  } else {
    console.log("→ Found workspace:", ws!.id, ws!.name);
  }
  const wsId = ws!.id;

  // 4. Ensure owner + An Nguyen are workspace members
  const ownerMember = (await db.select().from(schema.workspaceMembers)
    .where(and(eq(schema.workspaceMembers.workspaceId, wsId), eq(schema.workspaceMembers.userId, userId)))
    .limit(1))[0];
  if (!ownerMember) {
    await db.insert(schema.workspaceMembers).values({ workspaceId: wsId, userId, role: "owner" });
    console.log("✔ Added owner to workspace");
  }

  const anMember = (await db.select().from(schema.workspaceMembers)
    .where(and(eq(schema.workspaceMembers.workspaceId, wsId), eq(schema.workspaceMembers.userId, anUser!.id)))
    .limit(1))[0];
  if (!anMember) {
    await db.insert(schema.workspaceMembers).values({ workspaceId: wsId, userId: anUser!.id, role: "editor" });
    console.log("✔ Added An Nguyen to workspace");
  }

  // 5. Ensure subscription (free tier so limits exist)
  const sub = (await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.workspaceId, wsId)).limit(1))[0];
  if (!sub) {
    await db.insert(schema.subscriptions).values({ workspaceId: wsId, planTier: "business", status: "active" });
    console.log("✔ Created business subscription");
  }

  // 6. Create the QR code
  const QR_CREATED_AT = new Date("2026-01-12T08:30:00Z");
  const QR_UPDATED_AT = new Date("2026-06-02T14:15:00Z");
  const QR_SLUG = "9chum-tet26";

  let qr = (await db.select().from(schema.qrCodes)
    .where(and(eq(schema.qrCodes.workspaceId, wsId), eq(schema.qrCodes.slug, QR_SLUG)))
    .limit(1))[0];

  if (!qr) {
    [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: wsId,
      type: "dynamic",
      status: "active",
      name: "9chum.vn — Tet 2026",
      description: "Chiến dịch Tết 2026 | Nhà hàng 9 Chum",
      contentType: "url",
      content: {
        url: "https://9chum.vn",
        campaign: "Tet 2026",
        folder: "Nhà hàng",
        createdByName: "An Nguyen",
        createdById: anUser!.id,
      },
      slug: QR_SLUG,
      tags: ["9chum", "tet2026"],
      design: {},
      createdAt: QR_CREATED_AT,
      updatedAt: QR_UPDATED_AT,
    }).returning();
    console.log("✔ Created QR code:", qr!.id);
  } else {
    console.log("→ Found QR code:", qr!.id);
    // Update updatedAt to match spec
    await db.update(schema.qrCodes)
      .set({ updatedAt: QR_UPDATED_AT, createdAt: QR_CREATED_AT })
      .where(eq(schema.qrCodes.id, qr!.id));
  }
  const qrId = qr!.id;

  // 7. Destination record (dynamic QR requires destination)
  const dest = (await db.select().from(schema.qrDestinations)
    .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)))
    .limit(1))[0];
  if (!dest) {
    await db.insert(schema.qrDestinations).values({
      qrId,
      url: "https://9chum.vn",
      isCurrent: true,
    });
    console.log("✔ Created QR destination");
  }

  // 8. Scan events
  const existingScans = await db.$count(schema.qrScanEvents, eq(schema.qrScanEvents.qrId, qrId));
  if (existingScans > 0) {
    console.log(`→ Already have ${existingScans} scan events — skipping scan generation`);
    await sql.end();
    return;
  }

  console.log("⏳ Generating scan events…");
  const counts = dailyCounts(); // 91 days including today
  let totalGenerated = 0;
  const BATCH = 500;
  const pending: typeof schema.qrScanEvents.$inferInsert[] = [];

  async function flush() {
    if (pending.length === 0) return;
    await db.insert(schema.qrScanEvents).values([...pending]);
    totalGenerated += pending.length;
    pending.length = 0;
  }

  for (let dayIdx = 0; dayIdx < counts.length; dayIdx++) {
    const daysAgo = counts.length - 1 - dayIdx; // 90..0
    const dayStart = new Date(now.getTime() - daysAgo * 86400_000);
    dayStart.setUTCHours(0, 0, 0, 0);

    for (let s = 0; s < counts[dayIdx]!; s++) {
      // Random time within the day (peak hours 8am-10pm local VN = UTC+7)
      const hourWeight = daysAgo === 0
        ? Math.random() * (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60)
        : Math.floor(Math.random() * 86400);
      const scannedAt = new Date(dayStart.getTime() + hourWeight * 1000);

      const device = pick(DEVICES, DEV_W);
      const os = pick(OSes, OS_W);

      pending.push({
        qrId,
        visitorHash: randomVisitorHash(0.44),
        isBot: false,
        country: pick(COUNTRIES, CNTRY_W),
        device,
        os,
        browser: pick(BROWSERS, BR_W),
        scannedAt,
      });

      if (pending.length >= BATCH) await flush();
    }
  }
  await flush();

  console.log(`✔ Generated ${totalGenerated} scan events`);
  console.log("");
  console.log("─────────────────────────────────────────");
  console.log("Demo QR seeded successfully!");
  console.log(`  User:      ${DEMO_EMAIL} (id: ${userId})`);
  console.log(`  Workspace: ${ws!.name} (id: ${wsId})`);
  console.log(`  QR id:     ${qrId}`);
  console.log(`  QR slug:   ${QR_SLUG}`);
  console.log(`  URL:       /workspaces/${wsId}/qr/${qrId}`);
  console.log("─────────────────────────────────────────");

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
