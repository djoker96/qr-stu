import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { listForUser } from "@qr/workspace";
import {
  accountQrCount,
  accountScanCount,
  accountTier,
  getLimits,
  periodOf,
} from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import AppSidebar from "@/components/AppSidebar.tsx";
import AppTopbar from "@/components/AppTopbar.tsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const db = getDb();
  const workspaces = await listForUser(db, user.id);

  // Hạn mức tính theo TÀI KHOẢN (chủ workspace) — cùng nguồn số với billing/dashboard.
  // Prefetch một lần cho mỗi owner khác nhau (thực tế gần như luôn là 1).
  const ownerIds = [...new Set(workspaces.map((w) => w.ownerId))];
  const period = periodOf();
  const [ownerPlans, userRecord] = await Promise.all([
    Promise.all(
      ownerIds.map(async (ownerId) => {
        const [tier, qrUsed, scansUsed] = await Promise.all([
          accountTier(db, ownerId),
          accountQrCount(db, ownerId),
          accountScanCount(db, ownerId, period),
        ]);
        const limits = getLimits(tier);
        return [
          ownerId,
          { tier, qrUsed, qrLimit: limits.qrLimit, scansUsed, scanLimit: limits.scanQuotaMonthly },
        ] as const;
      }),
    ),
    db.select({ isAdmin: schema.users.isAdmin }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1),
  ]);

  const planByOwner = new Map(ownerPlans);
  const planByWs = Object.fromEntries(
    workspaces.flatMap((w) => {
      const plan = planByOwner.get(w.ownerId);
      return plan ? [[w.id, plan] as const] : [];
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
