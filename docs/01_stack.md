# 01 — Stack đề xuất

> Chốt: Next.js + Postgres + Edge redirect + Redis cache.

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| **Framework** | Next.js 16 (App Router) fullstack — server actions + route handlers | 1 codebase, hợp greenfield. SSR cho public site (SEO pricing/blog). |
| **Runtime/PM** | Bun | Theo convention repo gốc (`bun.lock`). |
| **DB** | Postgres + **Drizzle ORM** | 30 entity quan hệ rõ. Drizzle nhẹ, type-safe, migration tốt. (Prisma là phương án thay thế.) |
| **Cache/Queue** | Redis (cache hot QR) + queue (BullMQ / Upstash QStash) | Bulk gen, email, export, scan ingest chạy async. |
| **Redirect service** | **Edge function riêng** (Cloudflare Workers / Vercel Edge) + Redis/KV cache slug→destination | NFR <500ms, tách khỏi dashboard. Scan event fire-and-forget vào queue. |
| **Scan pipeline** | Edge → queue → worker → `qr_scan_events` (time-series / partition theo ngày) | Tách tracking khỏi app logic (PRD §13.4). |
| **Auth** | Auth.js (NextAuth) / Lucia — email+pass, Google, magic link, 2FA | Module 8A. |
| **Payment** | Lớp `PaymentGateway` abstraction; adapter Stripe (Visa/MC), MoMo, VNPAY, ZaloPay | PRD §15.2. Webhook = source of truth + idempotency. |
| **UI** | Tailwind v4 + shadcn/ui | Convention repo; dựng dashboard nhanh. |
| **QR render** | `qrcode` / `qr-code-styling` server-side → PNG/SVG/PDF + customization | Module 8E. |
| **Storage** | S3-compatible (R2/S3) — file QR, bulk ZIP, logo | Module 8L, giới hạn theo plan. |
| **Observability** | Structured logging + Sentry + uptime monitor riêng cho redirect & billing | PRD §13.2, §8R.8. |
| **Hosting** | Vercel (app) + Cloudflare (edge redirect + R2) + Postgres managed (Neon/Supabase) | Tách concern, scale redirect độc lập. |

## Nguyên tắc kiến trúc
- **Monorepo:** `apps/web` (Next), `apps/redirect` (edge), `packages/db`, `packages/billing-core`, `packages/qr`.
- **Multi-tenant** theo `workspace_id` ở mọi bảng; RBAC 9 role.
- **Quota enforcement** từ đầu — middleware check trước create QR / scan ingest.
