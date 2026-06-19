# Tasks: Coupon & Promotion (8N.7)

> Input: `coupon.plan.md`. TDD — test RED trước, code sau. Mỗi task ≤5 files. Chi tiết kỹ thuật tham khảo `docs/superpowers/plans/2026-06-18-coupon.md`.

---

### Task 1: DB Schema — coupons + coupon_uses + paymentSessions mở rộng

**Files:**
- Modify: `packages/db/src/schema.ts`
- Run: `bun run generate` + `bun run migrate` (from `packages/db/`)

- [ ] **Step 1: Add coupon_discount_type enum**

In `packages/db/src/schema.ts`, after existing enums (near line 38), add:

```typescript
export const couponDiscountType = pgEnum("coupon_discount_type", ["fixed", "percent"]);
```

- [ ] **Step 2: Add coupons + couponUses tables**

After the `invoices` table definition, add:

```typescript
export const coupons = pgTable("coupons", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  discountType: couponDiscountType("discount_type").notNull(),
  discountValue: integer("discount_value").notNull(), // VND for "fixed"; 0-100 for "percent"
  maxUses: integer("max_uses"), // null = unlimited
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const couponUses = pgTable(
  "coupon_uses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    discountAmount: integer("discount_amount").notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("coupon_uses_payment_uq").on(t.paymentId), // 1 payment = 1 use
    index("coupon_uses_coupon_idx").on(t.couponId),
  ],
);
```

- [ ] **Step 3: Add couponId + discountAmount to paymentSessions**

In `paymentSessions` table, add before closing `}`:
```typescript
  couponId: uuid("coupon_id").references(() => coupons.id),
  discountAmount: integer("discount_amount").notNull().default(0),
```

- [ ] **Step 4: Generate + apply migration**

```bash
cd packages/db
bun run generate
bun run migrate
```

- [ ] **Step 5: Verify typecheck**

```bash
bun run typecheck
```

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema.ts packages/db/drizzle/
git commit -m "feat(db): add coupons + coupon_uses tables; add couponId/discountAmount to payment_sessions"
```

---

### Task 2: billing-core — coupon validation logic

**Files:**
- Create: `packages/billing-core/src/coupon/validate.ts`
- Create: `packages/billing-core/tests/coupon.test.ts`
- Modify: `packages/billing-core/src/index.ts`

- [ ] **Step 1: Write failing unit tests**

Create `packages/billing-core/tests/coupon.test.ts`:

```typescript
import { test, expect, describe } from "bun:test";
import { computeDiscount } from "../src/coupon/validate.ts";

describe("computeDiscount", () => {
  test("fixed: subtracts exact value", () => {
    expect(computeDiscount(199_000, "fixed", 50_000)).toBe(50_000);
  });
  test("fixed: clamp to baseAmount when discount > price", () => {
    expect(computeDiscount(30_000, "fixed", 50_000)).toBe(30_000);
  });
  test("percent: 20% of 199_000 = 39_800", () => {
    expect(computeDiscount(199_000, "percent", 20)).toBe(39_800);
  });
  test("percent: 100% = full amount", () => {
    expect(computeDiscount(199_000, "percent", 100)).toBe(199_000);
  });
  test("percent: rounds down to integer VND", () => {
    expect(computeDiscount(199_000, "percent", 33)).toBe(65_670);
  });
  test("fixed 0 = no discount", () => {
    expect(computeDiscount(199_000, "fixed", 0)).toBe(0);
  });
});
```

- [ ] **Step 2: Implement validate.ts**

Create `packages/billing-core/src/coupon/validate.ts`:

```typescript
import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export type CouponValidateResult =
  | {
      valid: true;
      couponId: string;
      code: string;
      discountAmount: number;
      finalAmount: number;
    }
  | { valid: false; error: "not_found" | "expired" | "exhausted" };

export function computeDiscount(
  baseAmount: number,
  discountType: "fixed" | "percent",
  discountValue: number,
): number {
  if (discountType === "fixed") return Math.min(discountValue, baseAmount);
  return Math.floor((baseAmount * discountValue) / 100);
}

export async function validateCoupon(
  db: Db,
  code: string,
  baseAmount: number,
  now: Date,
): Promise<CouponValidateResult> {
  const coupon = await db.query.coupons.findFirst({
    where: eq(schema.coupons.code, code.toUpperCase()),
  });
  if (!coupon) return { valid: false, error: "not_found" };
  if (coupon.expiresAt && coupon.expiresAt < now) return { valid: false, error: "expired" };
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, error: "exhausted" };
  }
  const discountAmount = computeDiscount(baseAmount, coupon.discountType, coupon.discountValue);
  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    finalAmount: baseAmount - discountAmount,
  };
}
```

- [ ] **Step 3: Export from index.ts**

Add to `packages/billing-core/src/index.ts`:
```typescript
export * from "./coupon/validate.ts";
```

- [ ] **Step 4: Run tests**

```bash
cd packages/billing-core
bun test tests/coupon.test.ts
```
Expected: 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/billing-core/src/coupon/ packages/billing-core/src/index.ts packages/billing-core/tests/coupon.test.ts
git commit -m "feat(billing-core): add computeDiscount + validateCoupon"
```

---

### Task 3: billing-core — modify prepareCheckout to apply coupon

**Files:**
- Modify: `packages/billing-core/src/payment/checkout.ts`

- [ ] **Step 1: Update CheckoutRequest + CheckoutResult**

Thêm `couponCode?` vào `CheckoutRequest`, thêm `originalAmount` + `discountAmount` + `couponCode?` vào `CheckoutResult`.

- [ ] **Step 2: Implement coupon logic trong prepareCheckout**

Trong `prepareCheckout`:
```typescript
if (input.couponCode) {
  const result = await validateCoupon(db, input.couponCode, originalAmount, now);
  if (result.valid) {
    discountAmount = result.discountAmount;
    couponId = result.couponId;
    couponCode = result.code;
  }
}
const amount = originalAmount - discountAmount;
// Lưu discountAmount, couponId vào session insert
```

- [ ] **Step 3: Typecheck**

```bash
cd packages/billing-core
bun run typecheck
```

- [ ] **Step 4: Commit**

```bash
git add packages/billing-core/src/payment/checkout.ts
git commit -m "feat(billing-core): prepareCheckout accepts optional couponCode"
```

---

### Task 4: billing-core — ingestWebhook records coupon use

**Files:**
- Modify: `packages/billing-core/src/webhook/ingest.ts`

- [ ] **Step 1: Update import**

```typescript
import { eq, sql } from "drizzle-orm"; // replace existing `import { eq }`
```

- [ ] **Step 2: Thêm coupon recording sau khi insert payment + activate subscription**

```typescript
// Record coupon use if session had one
if (session.couponId && session.discountAmount > 0) {
  await db.insert(schema.couponUses).values({
    couponId: session.couponId,
    workspaceId: session.workspaceId,
    paymentId: payment!.id,
    discountAmount: session.discountAmount,
  });
  await db
    .update(schema.coupons)
    .set({ usedCount: sql`${schema.coupons.usedCount} + 1` })
    .where(eq(schema.coupons.id, session.couponId));
}
```

- [ ] **Step 3: Typecheck**

```bash
cd packages/billing-core
bun run typecheck
```

- [ ] **Step 4: Commit**

```bash
git add packages/billing-core/src/webhook/ingest.ts
git commit -m "feat(billing-core): ingestWebhook records coupon use on successful payment"
```

---

### Task 5: Integration test — checkout-with-coupon flow

**Files:**
- Create: `packages/billing-core/tests/coupon.integration.test.ts`

- [ ] **Step 1: Write integration test**

Test cases:
1. `prepareCheckout` with FIXED50K → amount = 199_000 - 50_000 = 149_000, couponCode trả về
2. `prepareCheckout` with PCT20 → amount = 199_000 - 39_800 = 159_200
3. `ingestWebhook` với session có coupon → coupon_uses tạo, usedCount tăng
4. Coupon invalid code (NONEXISTENT) → checkout full price, no discount
5. Coupon exhausted (maxUses=2, dùng 2 lần) → lần 3 full price

- [ ] **Step 2: Run test (skip gracefully if no DB)**

```bash
cd packages/billing-core
bun test tests/coupon.integration.test.ts
```

- [ ] **Step 3: Commit**

```bash
git add packages/billing-core/tests/coupon.integration.test.ts
git commit -m "test(billing-core): coupon checkout + ingest integration"
```

---

### Task 6: API — GET /api/coupons/validate + modify POST /api/checkout

**Files:**
- Create: `apps/web/app/api/coupons/validate/route.ts`
- Modify: `apps/web/app/api/checkout/route.ts`

- [ ] **Step 1: Create validate route**

`GET /api/coupons/validate?code=FIXED50K&planTier=pro&billingCycle=monthly`
→ `{ valid: true, discountAmount: 50000, finalAmount: 149000, code: "FIXED50K" }`
hoặc `{ valid: false, error: "not_found" }`

Auth-gated (require user login).

- [ ] **Step 2: Modify checkout route**

Nhận `couponCode?` trong body. Trả về `originalAmount` + `discountAmount` + `couponCode?`.

- [ ] **Step 3: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/api/coupons/ apps/web/app/api/checkout/route.ts
git commit -m "feat(api): add GET /coupons/validate; checkout accepts couponCode"
```

---

### Task 7: Admin API — create + list coupons

**Files:**
- Create: `apps/web/app/api/admin/coupons/route.ts`

- [ ] **Step 1: Create admin coupons route**

`GET /api/admin/coupons` → `{ coupons: [...] }` (admin-only, limit 200)
`POST /api/admin/coupons` body: `{ code, discountType, discountValue, maxUses?, expiresAt? }` → `{ coupon: {...} }`

Validation: code required, discountType fixed|percent, discountValue > 0, percent ≤ 100.
Handle unique constraint violation → 409 `code_exists`.

- [ ] **Step 2: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/api/admin/coupons/
git commit -m "feat(api): admin GET+POST /api/admin/coupons"
```

---

### Task 8: Admin UI — coupon management page

**Files:**
- Create: `apps/web/app/(app)/admin/coupons/page.tsx`
- Create: `apps/web/app/(app)/admin/coupons/coupons-client.tsx`

- [ ] **Step 1: Server page**

Fetch coupons list, pass to client component.

- [ ] **Step 2: Client component**

Table: code (uppercase), discount type+value, maxUses/usedCount, expiresAt, createdAt.
Create form: code input (auto-uppercase), discount type select, value input, maxUses, expiresAt date picker.
Loading/error states, toast on success.

- [ ] **Step 3: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/(app)/admin/coupons/
git commit -m "feat(ui): admin coupon management page"
```

---

### Task 9: Billing UI — coupon input at checkout

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx`

- [ ] **Step 1: Add coupon input + validate button**

Text input for coupon code + "Apply" button.
On apply: call `GET /api/coupons/validate?code=X&planTier=Y&billingCycle=Z` → show discount preview (green if valid, red if error).
Update selected plan display: original price + strikethrough + discount badge + final price.

- [ ] **Step 2: Modify checkout call**

When user clicks checkout: send `couponCode` in body if applied.

- [ ] **Step 3: Build**

```bash
cd apps/web
bun run build
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/(app)/workspaces/*/billing/billing-panel.tsx
git commit -m "feat(ui): coupon input + discount preview in billing panel"