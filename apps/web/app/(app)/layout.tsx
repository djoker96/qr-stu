import { and, eq, ne, count, inArray } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { listForUser } from "@qr/workspace";
import { getLimits, type Tier } from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import AppSidebar from "@/components/AppSidebar.tsx";
import AppTopbar from "@/components/AppTopbar.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const db = getDb();
  const workspaces = await listForUser(db, user.id);

  // Prefetch plan info for all workspaces in 2 batch queries (not N)
  const wsIds = workspaces.map((w) => w.id);
  const [subs, qrCounts, userRecord] = await Promise.all([
    wsIds.length
      ? db
          .select({ workspaceId: schema.subscriptions.workspaceId, tier: schema.subscriptions.planTier })
          .from(schema.subscriptions)
          .where(inArray(schema.subscriptions.workspaceId, wsIds))
      : Promise.resolve([]),
    wsIds.length
      ? db
          .select({ workspaceId: schema.qrCodes.workspaceId, c: count() })
          .from(schema.qrCodes)
          .where(
            and(
              inArray(schema.qrCodes.workspaceId, wsIds),
              eq(schema.qrCodes.type, "dynamic"),
              ne(schema.qrCodes.status, "archived"),
            ),
          )
          .groupBy(schema.qrCodes.workspaceId)
      : Promise.resolve([]),
    db.select({ isAdmin: schema.users.isAdmin }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1),
  ]);

  const subByWs = Object.fromEntries(subs.map((s) => [s.workspaceId, s.tier as Tier]));
  const qrByWs = Object.fromEntries(qrCounts.map((r) => [r.workspaceId, r.c]));

  const planByWs = Object.fromEntries(
    workspaces.map((w) => {
      const tier: Tier = subByWs[w.id] ?? "free";
      const qrUsed = qrByWs[w.id] ?? 0;
      const qrLimit = getLimits(tier).dynamicQrLimit;
      return [w.id, { tier, qrUsed, qrLimit }];
    }),
  );

  const isAdmin = userRecord[0]?.isAdmin ?? false;

  return (
    <div className="grid min-h-dvh grid-cols-[256px_1fr] max-md:grid-cols-1">
      <AppSidebar
        workspaces={workspaces.map((w) => ({ id: w.id, name: w.name, role: w.role, logoUrl: w.logoUrl }))}
        planByWs={planByWs}
        isAdmin={isAdmin}
      />
      <div className="flex min-w-0 flex-col">
        <AppTopbar
          userInitial={(user.name ?? user.email).charAt(0).toUpperCase()}
          createHref={workspaces[0] ? `/workspaces/${workspaces[0].id}/qr/new` : "/workspaces"}
          defaultWorkspaceId={workspaces[0]?.id}
          isAdmin={isAdmin}
        />
        <main id="content" className="flex min-w-0 flex-1 flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
