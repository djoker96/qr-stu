import { randomBytes } from "node:crypto";
import { PAYMENT_SESSION_TTL_MINUTES } from "../subscription/state-machine.ts";
import type { GatewayName } from "./gateway.ts";
import type { Tier, BillingCycle } from "../plans.ts";

export type PaySessionStatus = "pending" | "paid" | "expired";

export interface PaymentSessionData {
  workspaceId: string;
  gateway: GatewayName;
  planTier: Tier;
  billingCycle: BillingCycle;
  amount: number; // integer minor unit
  payContent: string; // nội dung CK
  status: PaySessionStatus;
  createdAt: Date;
  expiresAt: Date;
}

export interface NewSessionInput {
  workspaceId: string;
  gateway: GatewayName;
  planTier: Tier;
  billingCycle: BillingCycle;
  amount: number;
  orderId: string;
}

// Clock inject để test (không gọi Date.now trong logic core).
export function createSession(input: NewSessionInput, now: Date): PaymentSessionData {
  const expiresAt = new Date(now.getTime() + PAYMENT_SESSION_TTL_MINUTES * 60_000);
  return {
    workspaceId: input.workspaceId,
    gateway: input.gateway,
    planTier: input.planTier,
    billingCycle: input.billingCycle,
    amount: input.amount,
    payContent: buildPayContent(input),
    status: "pending",
    createdAt: now,
    expiresAt,
  };
}

export function isExpired(session: PaymentSessionData, now: Date): boolean {
  return now.getTime() >= session.expiresAt.getTime();
}

// Nội dung chuyển khoản: dễ đối soát + an toàn ký tự.
export function buildPayContent(input: NewSessionInput): string {
  if (input.gateway === "sepay") return `QR${randomBytes(15).toString("hex").toUpperCase()}`;
  return `QRSAAS ${input.planTier.toUpperCase()} ${input.orderId}`.toUpperCase();
}
