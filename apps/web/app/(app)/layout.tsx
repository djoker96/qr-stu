import { getDb } from "@qr/db";
import { headers } from "next/headers";
import GoogleAnalyticsConsent from "@/components/google-analytics-consent";
import { siteHref } from "@/lib/urls";
import { listForUser } from "@qr/workspace";
import {
  accountQrCount,
  accountScanCount,
  accountTier,
  getLimits,
  periodOf,
} from "@qr/billing-core";
import { requireUser } from "@/lib/auth-guard.ts";
import Link from "next/link";
import { MailWarning } from "lucide-react";
import { getTranslations } from "next-intl/server";
import AppSidebar from "@/components/AppSidebar.tsx";
import AppTopbar from "@/components/AppTopbar.tsx";

export const metadata = { robots: { index: false, follow: false } };

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const t = await getTranslations("Auth");
  const db = getDb();
  const workspaces = await listForUser(db, user.id);

  // Hạn mức tính theo TÀI KHOẢN (chủ workspace) — cùng nguồn số với billing/dashboard.
  // Prefetch một lần cho mỗi owner khác nhau (thực tế gần như luôn là 1).
  const ownerIds = [...new Set(workspaces.map((w) => w.ownerId))];
  const period = periodOf();
  const ownerPlans = await Promise.all(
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
  );

  const planByOwner = new Map(ownerPlans);
  const planByWs = Object.fromEntries(
    workspaces.flatMap((w) => {
      const plan = planByOwner.get(w.ownerId);
      return plan ? [[w.id, plan] as const] : [];
    }),
  );

  const isAdmin = user.isAdmin && Boolean(user.emailVerifiedAt);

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
          {!user.emailVerifiedAt && (
            <div role="status" className="m-4 mb-0 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground sm:items-center">
              <MailWarning aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning sm:mt-0" />
              <p className="flex-1">{t("emailVerificationBanner")}</p>
              <Link href="/settings#email-verification" className="shrink-0 font-medium underline underline-offset-4">
                {t("verifyEmail")}
              </Link>
            </div>
          )}
          {children}
        </main>
        <footer className="px-4 py-2"><GoogleAnalyticsConsent nonce={nonce} privacyHref={siteHref("/privacy")} inline /></footer>
      </div>
    </div>
  );
}
