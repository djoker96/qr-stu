# Tasks: Subscription Plan Change (8N.3)

> Input: `plan-change.spec.md`. TDD — test RED trước, code sau. Mỗi task ≤5 files.

---

### Task 1: subscription/lifecycle.ts — changePlan logic + tests

**Files:**
- Create: `packages/billing-core/src/subscription/lifecycle.ts`
- Create: `packages/billing-core/tests/plan-change.test.ts`

- [ ] **Step 1: Write failing tests**

Create `packages/billing-core/tests/plan-change.test.ts`:

```typescript
import { test, expect, describe } from "bun:test";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { changePlan, applyTierChange } from "../src/subscription/lifecycle.ts";
import { prorationCredit, priceFor } from "../src/plans.ts";

// Helper: fake db in-memory
function makeDb(rows: any[] = []) {
  const data = rows;
  const idSeq = Math.random().toString(36).slice(2);
  const genId = () => `${idSeq}${Math.random().toString(36).slice(2,8)}`;
  
  return {
    query: {
      subscriptions: {
        findFirst: async ({ where }: any) => {
          const sub = data.find((r: any) => r.id === "sub1");
          if (!sub) return undefined;
          // simple mock: trả về nếu id khớp trong where
          return sub;
        }
      }
    },
    update: async () => ({ returning: async () => [{}] } as any),
  } as unknown as Db;
}

describe("lifecycle: guard", () => {
  test("deny non-active subscription", async () => {
    const db = makeDb([{ id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly", status: "grace", currentPeriodEnd: new Date(Date.now() + 86400000*30) }]);
    await expect(changePlan(db, "sub1", "business", "monthly", new Date())).rejects.toThrow(/not_active|same_plan/);
  });

  test("deny same plan", async () => {
    const db = makeDb([{ id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly", status: "active", currentPeriodEnd: new Date(Date.now() + 86400000*15) }]);
    await expect(changePlan(db, "sub1", "pro", "monthly", new Date())).rejects.toThrow();
  });
});

describe("proration math", () => {
  test("pro monthly 0 days left → credit 0", () => {
    const credit = prorationCredit("pro", "monthly", 0, 30);
    expect(credit).toBe(0);
  });
  test("pro monthly 15 days left → 50% = 99500", () => {
    expect(prorationCredit("pro", "monthly", 15, 30)).toBe(99_500);
  });
});
```

- [ ] **Step 2: Implement lifecycle.ts**

Create `packages/billing-core/src/subscription/lifecycle.ts`:

```typescript
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { eq } from "drizzle-orm";
import { prorationCredit, priceFor, type Tier, type BillingCycle } from "../plans.ts";
import { prepareCheckout } from "../payment/checkout.ts";
import type { CheckoutRequest } from "../payment/checkout.ts";

export type PlanChangeResult =
  | {
      type: "payment_required";
      amountDue: number;
      creditApplied: number;
      originalAmount: number;
      session: Awaited<ReturnType<typeof prepareCheckout>>;
      couponCode?: string;
    }
  | {
      type: "scheduled";
      pendingTier: Tier;
      creditApplied: number;
      effectiveAt: Date;
    };

export class SubscriptionNotActiveError extends Error {
  constructor() { super("Subscription not active"); this.name = "SubscriptionNotActiveError"; }
}
export class SamePlanError extends Error {
  constructor() { super("Same plan"); this.name = "SamePlanError"; }
}

function ensureActive(status: string): void {
  if (status !== "active") throw new SubscriptionNotActiveError();
}

export async function changePlan(
  db: Db,
  subscriptionId: string,
  newTier: Tier,
  newCycle: BillingCycle,
  now: Date,
): Promise<PlanChangeResult> {
  const [sub] = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.id, subscriptionId))
    .limit(1);
  if (!sub) throw new Error("Subscription not found");
  ensureActive(sub.status);

  const sameTier = sub.planTier === newTier;
  const sameCycle = sub.billingCycle === newCycle;
  if (sameTier && sameCycle) throw new SamePlanError();

  const daysLeft = Math.max(0, Math.ceil((Number(sub.currentPeriodEnd) - Number(now)) / 86400000));
  const periodDays = sub.billingCycle === "yearly" ? 365 : 30;
  const credit = prorationCredit(sub.planTier, sub.billingCycle, daysLeft, periodDays);
  const newPrice = priceFor(newTier, newCycle);
  const amountDue = Math.max(0, newPrice - credit);

  if (amountDue > 0) {
    const session = await prepareCheckout(db, {
      workspaceId: sub.workspaceId,
      planTier: newTier,
      billingCycle: newCycle,
      gateway: (sub.gateway as any) ?? "vnpay",
      couponCode: undefined,
    }, now);
    return { type: "payment_required", amountDue, creditApplied: credit, originalAmount: newPrice, session };
  }

  // downgrade hoặc credit cover hết — apply ngay
  await applyTierChange(db, subscriptionId, newTier, newCycle, credit, null, now);
  return { type: "scheduled", pendingTier: newTier, creditApplied: credit, effectiveAt: sub.currentPeriodEnd };
}

export async function applyTierChange(
  db: Db,
  subscriptionId: string,
  newTier: Tier,
  newCycle: BillingCycle,
  credit: number,
  paymentId: string | null,
  now: Date,
) {
  await db
    .update(schema.subscriptions)
    .set({
      planTier: newTier,
      billingCycle: newCycle,
      credit: sql`${schema.subscriptions.credit} + ${credit}`,
      lastPaymentId: paymentId,
      updatedAt: now,
    })
    .where(eq(schema.subscriptions.id, subscriptionId));
}
```

- [ ] **Step 3: Run tests**

```bash
bun test packages/billing-core/tests/plan-change.test.ts
```

Expected: guard tests + proration math pass.

- [ ] **Step 4: Commit**

```bash
git add packages/billing-core/src/subscription/lifecycle.ts packages/billing-core/tests/plan-change.test.ts
git commit -m "feat(billing-core): add changePlan lifecycle"
```

---

### Task 2: Modify checkout — prepareCheckout supports plan change

**Files:**
- Modify: `packages/billing-core/src/payment/checkout.ts`

- [ ] **Step 1: Update CheckoutRequest + CheckoutResult**

Add `planChangeId?: string` vào `CheckoutRequest`; thêm `planChangeId?: string` vào `CheckoutResult`.

- [ ] **Step 2: Lưu planChangeId vào session**

Insert trước khi create PaymentSession: nếu có `planChangeId` → set. Để webhook biết đây là payment cho plan change.

- [ ] **Step 3: Typecheck**

```bash
cd packages/billing-core && bun run typecheck
```

- [ ] **Step 4: Commit**

```bash
git add packages/billing-core/src/payment/checkout.ts
git commit -m "feat(billing-core): checkout supports planChangeId"
```

---

### Task 3: Modify webhook/ingest.ts — apply tier change after payment

**Files:**
- Modify: `packages/billing-core/src/webhook/ingest.ts`

- [ ] **Step 1: Sau khi activate subscription — apply tier change nếu session có planChangeId**

```typescript
if (session.planChangeId && payment) {
  const { applyTierChange } = await import("../subscription/lifecycle.ts");
  await applyTierChange(db, session.subscriptionId, session.planTier, session.billingCycle, 0, payment.id, now);
}
```

- [ ] **Step 2: Typecheck**

```bash
cd packages/billing-core && bun run typecheck
```

- [ ] **Step 3: Commit**

```bash
git add packages/billing-core/src/webhook/ingest.ts
git commit -m "feat(billing-core): webhook applies tier change after payment"
```

---

### Task 4: API route — change-plan endpoint

**Files:**
- Create: `apps/web/app/api/workspaces/[id]/billing/change-plan/route.ts`
- Create: `apps/web/app/api/workspaces/[id]/billing/change-plan.test.ts` (integration)

- [ ] **Step 1: Implement route**

`POST /api/workspaces/[id]/billing/change-plan`
- Auth guard → `requireMembership(userId, wsId, "billing:write")`
- Body: `{ planTier, billingCycle }`
- Call `changePlan(db, subscriptionId, newTier, newCycle, now)`
- Map error → 400/403/404

- [ ] **Step 2: Write integration test**

Final states:
- upgrade → `payment_required` with session
- downgrade → `scheduled`
- invalid body → 400

- [ ] **Step 3: Build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/api/workspaces/*/billing/change-plan/
git commit -m "feat(api): add change-plan endpoint"
```

---

### Task 5: Billing UI — Change Plan button

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx`

- [ ] **Step 1: Add plan selector + change button**

UI: dropdown current plan → list available plans (Free/Pro/Business) + cycle toggle (monthly/yearly). Button "Change Plan" → call `POST /api/workspaces/[id]/billing/change-plan` → if `payment_required` redirect checkout; if `scheduled` show success.

- [ ] **Step 2: Handle upgrade/downgrade states**

- Upgrade: show amount due + gateway choice → proceed checkout
- Downgrade: show "Plan will change at next billing cycle" + credit preview

- [ ] **Step 3: Build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/\(app\)/workspaces/*/billing/billing-panel.tsx
git commit -m "feat(ui): billing plan change flow"
```

---

## Summary order

```
1 → 2 → 3 → 4 → 5
```

**Test:** `bun test packages/billing-core` (should pass all existing + new plan-change tests)

## Trạng thái build

| Task | Expected |
|---|---|
| 1 lifecycle | ✅ changePlan + applyTierChange |
| 2 checkout | ✅ planChangeId on session |
| 3 webhook | ✅ apply tier after payment |
| 4 API | ✅ change-plan route + test |
| 5 UI | ✅ billing panel change plan |

## Next: Phase 4 (Implement)
Toggle ACT mode and implement Tasks 1-5 in order.