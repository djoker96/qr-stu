# Spec: Plan Change (8N.x)

> Bổ sung cho Billing Core 8N. Cho phép đổi gói (upgrade/downgrade) trong chu kỳ hiện tại. Persona chính: backend + security-auditor.

## Objective
Cho phép workspace đổi `planTier` + `billingCycle` khi subscription đang active.
- Nếu cần thanh toán: tạo payment session (10 phút).
- Nếu không cần thanh toán: áp ngay (tier pending) hoặc hạ gói deferred đến hết kỳ.
- Luôn tính proration credit theo `docs/04_decisions §2`.

## Open Questions (chốt)
1. **Upgrade thanh toán ngay** (Giữ nguyên): amountDue > 0 → thanh toán trước, sau đó activate gói mới.
2. **Downgrade deferred** (KHÔNG áp ngay): cho đến hết `currentPeriodEnd`.
3. **Kỳ hạ gói**: hạ gói sẽ kích hoạt gói mới vào đầu kỳ tiếp theo, không phải hiện tại.
4. **Revenue logic**: giữ nguyên behavior cũ; không đổi webhook gốc.

## Tech Stack
- `packages/billing-core/src/subscription/lifecycle.ts` (`changePlan`, `applyTierChange`).
- `packages/billing-core/src/payment/checkout.ts`: thêm support `subscriptionId`.
- `packages/billing-core/src/webhook/ingest.ts`: đọc `paymentSessions.subscriptionId` → apply new tier/cycle + credit.
- API: `apps/web/app/api/workspaces/[id]/billing/change-plan/route.ts`.
- UI: `apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx`.

## Commands
```
Test: bun test packages/billing-core
Typecheck: bun run typecheck
Migrate: bun run db:migrate
Build: cd apps/web && bun run build
```

## Project Structure
```
packages/billing-core/src/
  subscription/lifecycle.ts   # changePlan + applyTierChange
  payment/checkout.ts         # support subscriptionId
  webhook/ingest.ts           # apply tier on successful payment
packages/billing-core/src/index.ts
packages/db/src/schema.ts     # subscription (+ credit, pendingTier/pendingCycle)
                            # payment_sessions (+ subscriptionId)
apps/web/app/api/workspaces/[id]/billing/change-plan/route.ts
apps/web/app/(app)/workspaces/[id]/billing/billing-panel.tsx
```

## Code Style