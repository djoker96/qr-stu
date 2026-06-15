import { and, eq, ne, count } from "drizzle-orm";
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
  const active = workspaces[0] ?? null;

  let planTier: Tier = "free";
  let qrUsed = 0;
  if (active) {
    const [sub] = await db
      .select({ tier: schema.subscriptions.planTier })
      .from(schema.subscriptions)
      .where(eq(schema.subscriptions.workspaceId, active.id))
      .limit(1);
    planTier = (sub?.tier as Tier) ?? "free";
    const [c] = await db
      .select({ c: count() })
      .from(schema.qrCodes)
      .where(
        and(
          eq(schema.qrCodes.workspaceId, active.id),
          eq(schema.qrCodes.type, "dynamic"),
          ne(schema.qrCodes.status, "archived"),
        ),
      );
    qrUsed = c?.c ?? 0;
  }
  const limits = getLimits(planTier);

  const [userRecord] = await db
    .select({ isAdmin: schema.users.isAdmin })
    .from(schema.users)
    .where(eq(schema.users.id, user.id))
    .limit(1);
  const isAdmin = userRecord?.isAdmin ?? false;

  return (
    <div className="grid min-h-screen grid-cols-[256px_1fr] max-md:grid-cols-1">
      <AppSidebar
        activeWsId={active?.id ?? null}
        wsName={active?.name ?? "Chưa có workspace"}
        role={active?.role ?? ""}
        planTier={planTier}
        qrUsed={qrUsed}
        qrLimit={limits.dynamicQrLimit}
        isAdmin={isAdmin}
      />
      <div className="flex min-w-0 flex-col">
        <AppTopbar
          userInitial={(user.name ?? user.email).charAt(0).toUpperCase()}
          createHref={active ? `/workspaces/${active.id}/qr` : "/workspaces"}
        />
        {children}
      </div>
    </div>
  );
}
