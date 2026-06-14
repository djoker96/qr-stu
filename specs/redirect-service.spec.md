# Spec: Redirect Service

> PRD §8F + §13 (NFR) + §12.1 (QR rules). Quyết định: `docs/04_decisions.md`. Kiến trúc: `docs/adr/0002-redirect-architecture.md`.

## Objective
Service edge nhận `GET /:slug` của Dynamic QR → trả 302 tới destination hiện tại **cực nhanh** (<500ms p95), tách hoàn toàn khỏi app chính. Mỗi hit sinh scan event async (không chặn redirect). QR đã in ngoài thực tế → uptime + latency là tối quan trọng.

**User & success:**
- Người quét QR: được chuyển đúng link trong < nửa giây, kể cả khi dashboard/app down.
- Owner: đổi destination Dynamic QR → lần quét sau trỏ link mới (eventual, cache invalidate).
- System: scan ghi nhận chính xác (trừ bot), không tính vượt quota.

**Success criteria (testable):**
1. Redirect hot path (cache hit) **không chạm DB**; p95 < 500ms.
2. Slug active → 302 tới destination; không tồn tại → 404.
3. QR paused/expired → fallback URL nếu có, else trang trạng thái 410 (KHÔNG redirect link chính — PRD §12.1).
4. Bot/prefetch/HEAD → vẫn redirect nhưng `is_bot=true`, scan **không tính quota/analytics** (`docs/04_decisions §3`).
5. Scan event fire-and-forget (queue); lỗi ghi scan **không** làm hỏng redirect.
6. `visitor_hash` = hash(IP+UA+daily salt); **không** lưu IP thô (`§2,§5`).
7. Đổi destination (app) → cache invalidate → lần quét sau trỏ link mới.

## Tech Stack
- **Cloudflare Workers** (`apps/redirect`), TypeScript, Wrangler.
- **KV** `QR_CACHE`: `slug -> {qrId, destination, status, fallback}`.
- **Queue** `SCAN_QUEUE`: scan events → consumer worker → `qr_scan_events` (qua `@qr/db`).
- Origin warm: gọi app endpoint nội bộ (`/api/internal/qr/:slug`) khi cache miss.
- Test: Vitest + `@cloudflare/vitest-pool-workers` (Miniflare) — KV/Queue giả lập, không cần CF thật.

## Commands
```
Dev:       bun run dev        # wrangler dev (Miniflare local)
Deploy:    bun run deploy     # wrangler deploy
Typecheck: bun run typecheck
Test:      bun test           # workers pool (Miniflare)
```

## Project Structure
```
apps/redirect/
  src/
    index.ts            → fetch handler (hot path: lookup -> filter -> 302 -> enqueue)
    cache.ts            → KV get/put + warm-from-origin + invalidate
    bot.ts              → isBot(req) (UA/HEAD/prefetch/datacenter)
    visitor.ts          → visitorHash(ip, ua, dailySalt)
    scan-consumer.ts    → queue consumer: batch -> qr_scan_events
  wrangler.toml         → KV + queue bindings
  tests/
apps/web/
  app/api/internal/qr/[slug]/route.ts   → origin warm source (cache miss)
  (write path) dynamic QR edit -> invalidate KV
```

## Code Style
```typescript
// Hot path: cache hit KHÔNG chạm DB. Scan fire-and-forget.
export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const slug = new URL(req.url).pathname.slice(1);
    const qr = await getCachedQr(env, slug);          // KV, miss -> warm origin
    if (!qr) return new Response("Not found", { status: 404 });
    if (qr.status !== "active") {
      return qr.fallback ? Response.redirect(qr.fallback, 302)
                         : new Response("QR hết hiệu lực", { status: 410 });
    }
    ctx.waitUntil(env.SCAN_QUEUE.send(buildScanEvent(req, qr)));  // không chặn
    return Response.redirect(qr.destination, 302);
  },
};
```

## Testing Strategy
- **Unit (80%):** `isBot`, `visitorHash` (deterministic w/ fixed salt), cache key/parse — pure, ms.
- **Integration (15%, Miniflare):** fetch → KV hit 302; miss → warm; paused/expired → fallback/410; bot → flagged; queue nhận đúng payload.
- **Latency check:** assert hot path không gọi DB (mock origin, expect 0 calls khi KV hit).
- **E2E (5%):** scan event chạy tới `qr_scan_events` (real Postgres) qua consumer.
- Test state, real KV/Queue (Miniflare) > mock. Browser-read/header = untrusted.

## Boundaries
- **Always:** hot path chỉ KV (không DB); scan async qua queue; bot flag không tính quota; hash IP (không lưu thô); QR không-active → fallback/410 không link chính.
- **Ask first:** thêm redirect rule nâng cao (geo/device/A·B); đổi KV schema; đổi cache TTL/invalidation.
- **Never:** chặn redirect chờ ghi scan/DB; redirect tới URL chưa verify từ untrusted input; lưu IP thô; trust header làm lệnh.

## Success Criteria (Definition of Done)
- [ ] 7 success criteria mục Objective pass test (Miniflare + 1 e2e Postgres).
- [ ] Cache-hit path mock-origin: 0 DB call.
- [ ] Bot fixture (UA/HEAD/prefetch) → is_bot=true, không enqueue-count quota.
- [ ] Invalidate KV sau edit → lookup trả destination mới.
- [ ] ADR 0002 phản ánh đúng impl.

## Open Questions — CHỐT (all default, 2026-06-14)
1. ✅ Cache miss warm: **API nội bộ** `/api/internal/qr/:slug` (đơn giản, ít coupling DB).
2. ✅ Daily salt: **KV `salt:YYYYMMDD`**, sinh tự động, xoay theo ngày.
3. ✅ KV invalidation: **ghi đè ngay khi edit** destination + TTL dài.
4. ✅ QR hết hạn: **trang brand** "QR hết hạn" (UX tốt hơn 410 plain).
5. ✅ Advanced rules (geo/device/time/A·B §8F): **defer Phase 3** (PRD §11.3 could-have). MVP = destination + fallback + expiry/pause.

**Trạng thái spec:** 5/5 chốt → sẵn sàng Phase 2 (Plan).
