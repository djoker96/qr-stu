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
