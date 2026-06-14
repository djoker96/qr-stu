# ADR 0001 — Stack & Monorepo

- **Status:** Accepted (2026-06-14)
- **Context:** Greenfield QR SaaS, thị trường VN, cần 1 codebase fullstack + redirect tách riêng (NFR <500ms).

## Decision
- **Monorepo Bun workspaces:** `apps/web` (Next 16), `apps/redirect` (edge), `packages/db` (Drizzle), `packages/billing-core`, `packages/qr`.
- **Next.js 16 App Router** fullstack cho web (SSR public site + dashboard + API routes).
- **Postgres + Drizzle ORM**; tiền lưu integer minor unit.
- **TypeScript strict**, `noUncheckedIndexedAccess`.

## Consequences
- 1 repo, share type qua `@qr/*` workspace packages.
- `agent-skills/` (tooling clone) nằm ngoài workspace glob — không bị bundle.
- Redirect tách app → scale + deploy độc lập (ADR 0002).
