// Subscription lifecycle — PRD §8N.4. Reject nhảy bậc.
export type SubStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "grace"
  | "cancelled"
  | "expired";

export const TRANSITIONS: Record<SubStatus, SubStatus[]> = {
  trialing: ["active", "cancelled", "expired"],
  active: ["past_due", "cancelled"],
  past_due: ["grace", "active", "cancelled"],
  grace: ["active", "expired", "cancelled"],
  cancelled: ["expired"],
  expired: [],
};

export class InvalidTransitionError extends Error {
  constructor(from: SubStatus, to: SubStatus) {
    super(`Invalid subscription transition: ${from} -> ${to}`);
    this.name = "InvalidTransitionError";
  }
}

export function canTransition(from: SubStatus, to: SubStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function transition(from: SubStatus, to: SubStatus): SubStatus {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
  return to;
}

// Grace period: 3 ngày (docs/04_decisions.md).
export const GRACE_PERIOD_DAYS = 3;
// PaymentSession TTL: 10 phút.
export const PAYMENT_SESSION_TTL_MINUTES = 10;

type PlanPeriod = {
  status: SubStatus | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  paymentProvider: string | null;
  cancelAtPeriodEnd: boolean | null;
};

export function grantsAccess(sub: PlanPeriod, now: Date): boolean {
  if (!sub.status || sub.status === "expired" || sub.status === "cancelled") return false;
  const end = sub.currentPeriodEnd;
  if (sub.status === "trialing") return !!end && end > now;
  if (sub.status === "active" && (!end || end > now)) return true;
  if (sub.cancelAtPeriodEnd) return false;
  if (sub.graceEndsAt) return sub.graceEndsAt > now;
  return sub.paymentProvider === "sepay" && !!end && +end + GRACE_PERIOD_DAYS * 86_400_000 > +now;
}

export function lapsedForCheckout(sub: PlanPeriod, now: Date): boolean {
  // Recurring plans remain provider-managed until cancellation is confirmed.
  return sub.status === "expired" || sub.status === "cancelled" ||
    (sub.paymentProvider === "sepay" && !!sub.currentPeriodEnd && !grantsAccess(sub, now));
}
