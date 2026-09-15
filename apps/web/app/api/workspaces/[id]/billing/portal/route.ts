import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getGateway, GatewayNotConfiguredError, PaddleAdapter } from "@qr/billing-core";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership, MembershipError } from "@/lib/workspace-guard";

export const runtime = "nodejs";

/** Return Paddle's hosted customer portal URL; card data never touches QR-Stu. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const { id: workspaceId } = await params;
    await requireMembership(user.id, workspaceId, "billing:write");

    const db = getDb();
    const subscription = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, workspaceId),
    });
    if (
      !subscription ||
      subscription.paymentProvider !== "paddle" ||
      !subscription.providerCustomerId
    ) {
      return NextResponse.json({ error: "portal_unavailable" }, { status: 409 });
    }

    const adapter = getGateway("paddle");
    if (!(adapter instanceof PaddleAdapter)) {
      return NextResponse.json({ error: "portal_unavailable" }, { status: 503 });
    }
    const url = await adapter.createCustomerPortalSession(
      subscription.providerCustomerId,
      subscription.providerSubscriptionId ?? undefined,
    );
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json({ error: error.reason }, { status: 403 });
    }
    if (error instanceof GatewayNotConfiguredError) {
      return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
    }
    console.error("/billing/portal error", error);
    return NextResponse.json({ error: "portal_unavailable" }, { status: 503 });
  }
}
