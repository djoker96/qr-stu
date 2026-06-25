import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const sql = postgres(DATABASE_URL);

async function main() {
  const wsId = "0e17bff2-a5a7-4936-9eb8-5d95db7e4a40";
  const qrId = "39d8c808-cd66-4a4f-ba2c-1c0313c70b2c";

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
        insert into qr_scan_events (qr_id, visitor_hash, is_bot, country, device, os, browser, scanned_at)
        values (
          ${qrId},
          'visitor-demo-' || floor(random()*1000000),
          false,
          'VN',
          'Mobile',
          'iOS',
          'Safari',
          ${new Date(dayStart.getTime() + (8 + Math.random()*14) * 3600000)}
        )
      `;
    }
  }
  console.log("Generated campaign scans");

  const [coupon] = await sql`
    insert into coupons (code, discount_type, discount_value, max_uses, expires_at)
    values ('WELCOME50K', 'fixed', 50000, 100, '2026-12-31')
    returning id
  `;
  console.log("Coupon:", coupon.id);

  await sql.end();
}

main().catch(console.error);