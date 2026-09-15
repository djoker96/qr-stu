/**
 * Full demo account setup:
 *   1. Hash password and upsert demo@xqrcode.local with credentials
 *   2. Seed workspace, Premium subscription, QR, campaign, and scan analytics
 *
 * Usage:
 *   DATABASE_URL=postgres://qr:qr@localhost:5432/qr_saas \
 *   DEMO_PASSWORD=Demo@2026 \
 *   bun scripts/seed-demo-account.ts
 */
import { drizzle } from "../packages/db/node_modules/drizzle-orm/postgres-js/index.js";
import postgres from "../packages/db/node_modules/postgres/src/index.js";
import * as schema from "../packages/db/src/schema.ts";
import { eq } from "../packages/db/node_modules/drizzle-orm/index.js";
import { hash } from "../node_modules/.bun/@node-rs+argon2@2.0.2/node_modules/@node-rs/argon2/index.js";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@xqrcode.local";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo@2026";

const ARGON2_OPTS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

async function main() {
  const sql = postgres(DATABASE_URL);
  const db = drizzle(sql, { schema });
  const now = new Date();

  console.log(`Hashing password for ${DEMO_EMAIL}...`);
  const passwordHash = await hash(DEMO_PASSWORD, ARGON2_OPTS);

  const existing = (
    await db.select().from(schema.users).where(eq(schema.users.email, DEMO_EMAIL)).limit(1)
  )[0];

  if (existing) {
    await db
      .update(schema.users)
      .set({
        passwordHash,
        emailVerifiedAt: now,
        name: existing.name ?? "Dat Joker",
        company: "9 Chum Hospitality",
        country: "VN",
        timezone: "Asia/Ho_Chi_Minh",
        locale: "vi",
        status: "active",
      })
      .where(eq(schema.users.email, DEMO_EMAIL));
    console.log(`✔ Updated password for existing user: ${existing.id}`);
  } else {
    const [created] = await db
      .insert(schema.users)
      .values({
        email: DEMO_EMAIL,
        name: "Dat Joker",
        passwordHash,
        emailVerifiedAt: now,
        company: "9 Chum Hospitality",
        country: "VN",
        timezone: "Asia/Ho_Chi_Minh",
        locale: "vi",
      })
      .returning();
    console.log(`✔ Created user: ${created!.id}`);
  }

  console.log("\nRunning seed-demo-qr.ts...");
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(
    "bun",
    ["scripts/seed-demo-qr.ts"],
    {
      cwd: new URL("..", import.meta.url).pathname,
      env: { ...process.env, DATABASE_URL },
      stdio: "inherit",
    },
  );
  if (result.status !== 0) {
    console.error("seed-demo-qr.ts failed");
    process.exit(1);
  }

  console.log("\nRunning seed-demo-campaigns.ts...");
  const campaignResult = spawnSync(
    "bun",
    ["scripts/seed-demo-campaigns.ts"],
    {
      cwd: new URL("..", import.meta.url).pathname,
      env: { ...process.env, DATABASE_URL },
      stdio: "inherit",
    },
  );
  if (campaignResult.status !== 0) {
    console.error("seed-demo-campaigns.ts failed");
    process.exit(1);
  }

  await sql`
    insert into usage_counters (workspace_id, period, scan_count)
    select
      w.id,
      to_char(current_timestamp, 'YYYY-MM'),
      count(e.id)
    from users u
    join workspaces w on w.owner_id = u.id
    left join qr_codes q on q.workspace_id = w.id
    left join qr_scan_events e on e.qr_id = q.id
      and e.scanned_at >= date_trunc('month', current_timestamp)
      and e.scanned_at < date_trunc('month', current_timestamp) + interval '1 month'
    where u.email = ${DEMO_EMAIL}
    group by w.id
    on conflict (workspace_id, period)
    do update set scan_count = excluded.scan_count
  `;
  await sql.end();

  console.log(`
╔══════════════════════════════════╗
║  Demo account ready              ║
║  Email:    ${DEMO_EMAIL.padEnd(22)}║
║  Password: ${DEMO_PASSWORD.padEnd(22)}║
╚══════════════════════════════════╝`);
}

main().catch((e) => { console.error(e); process.exit(1); });
