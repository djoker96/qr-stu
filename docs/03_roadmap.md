# 03 — Roadmap triển khai

> Theo PRD §19, gắn agent phụ trách.

## Phase 0 — Nền móng (tuần 1–2)
- Monorepo + Bun + Next 16 + Tailwind/shadcn skeleton.
- `packages/db`: schema Drizzle cho 30 entity (ưu tiên: users, workspaces, workspace_members, plans, subscriptions, qr_codes, qr_destinations, qr_scan_events).
- CI/CD pipeline, env, Sentry, logging.
- **Agent:** `/spec` chốt gap → `/plan` backlog → `/build` scaffold. ci-cd-and-automation + documentation-and-adrs.

## Phase 1 — MVP bán được (PRD §11.1, §20)
Auth + account → workspace cơ bản → **Static QR** → **Dynamic QR** (redirect edge) → QR list/detail/edit/delete → basic design + export PNG/SVG → **basic analytics** → pricing → **checkout + subscription** → billing page → admin cơ bản.
- **Thứ tự dependency:** Auth → Workspace/RBAC → QR core → Redirect edge → Scan pipeline → Analytics → Billing → Admin.
- **Agent:** Auth/Billing → security-auditor gắt; Redirect → web-performance-auditor; UI → frontend-ui-engineering. `/test` mỗi feature, `/ship` cuối phase.

## Phase 2 — Tăng giá trị
Team/workspace đầy đủ, folder/tag, campaigns, bulk QR (queue), invoice PDF, file QR, report export, coupon.

## Phase 3 — Chuyên nghiệp
Landing page builder, API keys + public API, webhooks, geo/device targeting, A/B testing, white-label, custom domain.

## Phase 4 — Enterprise
Audit log nâng cao, SSO, SLA tools, advanced moderation, custom integrations.

## Definition of Done MVP (PRD §21)
- Đăng ký → đăng nhập → tạo QR đầu tiên.
- Tạo Dynamic QR + sửa link đích (plan phù hợp).
- Analytics cơ bản theo QR.
- Chọn plan + thanh toán thành công.
- Admin xem user/giao dịch/plan + xử lý cơ bản.
- Logging/alert tối thiểu để vận hành thật.

## Critical files (tạo khi vào Build)
- `docs/adr/0001-stack.md`, `0002-redirect-architecture.md`, `0003-billing-core.md`
- `apps/web/`, `apps/redirect/`, `packages/db/schema.ts`, `packages/billing-core/`, `packages/qr/`
- `specs/` — output `/spec` per module trước khi code.
