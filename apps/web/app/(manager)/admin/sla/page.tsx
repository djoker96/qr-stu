import { requireAdmin } from "@/lib/admin-guard.ts";
import { getDb, schema } from "@qr/db";
import { desc } from "drizzle-orm";
import { checkQuotaAlerts } from "@qr/billing-core";
import { SlaDashboardClient } from "./client.tsx";

export const metadata = { title: "SLA & Monitoring — QR-stu.com Admin" };

export default async function SlaPage() {
  await requireAdmin();
  const db = getDb();

  // Fetch recent incidents
  const incidents = await db
    .select()
    .from(schema.serviceIncidents)
    .orderBy(desc(schema.serviceIncidents.createdAt))
    .limit(20);

  // Fetch quota alerts
  const quotaAlerts = await checkQuotaAlerts(db);

  // Parse JSON for serialization
  const serializedIncidents = incidents.map((i) => ({
    ...i,
    createdAt: i.createdAt.toISOString(),
    resolvedAt: i.resolvedAt?.toISOString() ?? null,
  }));

  return (
    <SlaDashboardClient
      incidents={serializedIncidents}
      quotaAlerts={quotaAlerts}
    />
  );
}
