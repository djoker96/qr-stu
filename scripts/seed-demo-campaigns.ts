import postgres from "../packages/db/node_modules/postgres/src/index.js";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@xqrcode.local";
const sql = postgres(DATABASE_URL);

async function main() {
  // Resolve IDs dynamically — workspace owned by demo user + its Tet QR by slug.
  // (Was hardcoded; broke on every reseed because UUIDs are random.)
  const [ws] = await sql`
    select w.id from workspaces w
    join users u on u.id = w.owner_id
    where u.email = ${DEMO_EMAIL}
    order by w.created_at limit 1
  `;
  if (!ws) throw new Error("Demo workspace not found — run seed-demo-account.ts first");
  const wsId = ws.id as string;

  const [qr] = await sql`
    select id from qr_codes where workspace_id = ${wsId} and slug = '9chum-tet26' limit 1
  `;
  if (!qr) throw new Error("Demo QR not found — run seed-demo-account.ts first");
  const qrId = qr.id as string;

  const existing = await sql`
    select id from campaigns where workspace_id = ${wsId} and name = 'Tet 2026' limit 1
  `;
  if (existing.length > 0) {
    console.log("→ Campaign 'Tet 2026' already exists — skipping");
    await sql.end();
    return;
  }

  const [campaign] = await sql`
    insert into campaigns (workspace_id, name, description, status, start_date, end_date)
    values (${wsId}, 'Tet 2026', 'Chien dich Tet 2026', 'active', '2026-01-25', '2026-02-15')
    returning id
  `;
  console.log("Campaign:", campaign.id);

  await sql`
    update qr_codes set campaign_id = ${campaign.id}
    where id = ${qrId} and workspace_id = ${wsId}
  `;
  console.log("Attached QR");

  for (let d = 1; d <= 30; d++) {
    const dayStart = new Date(Date.now() - d * 86400000);
    const scans = 10 + Math.floor(Math.random() * 25);
    for (let s = 0; s < scans; s++) {
      await sql`
        insert into qr_scan_events (
          message_id, qr_id, visitor_hash, is_bot, country, region, city, language,
          device, os, browser, utm_source, utm_medium, utm_campaign, utm_term, utm_content, scanned_at
        )
        values (
          ${`demo-campaign-${qrId}-${d}-${s}`},
          ${qrId},
          'visitor-demo-' || floor(random()*1000000),
          false,
          'VN',
          'Hồ Chí Minh',
          'Thành phố Hồ Chí Minh',
          'vi-VN',
          'Mobile',
          'iOS',
          'Safari',
          'facebook',
          'social',
          'tet-2026',
          'buffet-tet',
          'social-post',
          ${new Date(dayStart.getTime() + (8 + Math.random()*14) * 3600000)}
        )
      `;
    }
  }
  console.log("Generated campaign scans");

  const [coupon] = await sql`
    insert into coupons (code, discount_type, discount_value, max_uses, expires_at)
    values ('WELCOME50K', 'fixed', 50000, 100, '2026-12-31')
    on conflict (code) do nothing
    returning id
  `;
  console.log("Coupon:", coupon?.id ?? "already exists");

  await sql.end();
}

main().catch((error) => { console.error(error); process.exit(1); });
