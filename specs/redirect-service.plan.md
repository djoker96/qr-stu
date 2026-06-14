# Plan kỹ thuật: Redirect Service

> Phase 2. Input: `redirect-service.spec.md` (5/5 open questions chốt) + ADR 0002.
> Persona chủ lực: **web-performance-auditor** + test-engineer.

## Components & dependencies
```
[C1] visitor hash        [C2] bot filter        (pure, độc lập)
        │                     │
        └──────────┬──────────┘
                   ▼
            [C4] fetch handler (hot path) ──needs──► [C3] KV cache (get/put/warm/invalidate)
                   │                                        │
                   │                                        ▼
                   │                                 [C5] origin warm API (apps/web)
                   ▼
            [C6] scan queue consumer ──► qr_scan_events (@qr/db)
                   ▲
                   │ enqueue (fire-and-forget)
            [C8] expired/paused brand page
            [C7] cache invalidation hook (apps/web edit path)
```

## Build order (TDD, Miniflare)

### Parallel batch A (pure, độc lập)
- **C1 visitor hash** (`visitor.ts`): `visitorHash(ip, ua, dailySalt)` deterministic. Unit test.
- **C2 bot filter** (`bot.ts`): `isBot(req)` — HEAD/prefetch/UA/datacenter. Unit test fixtures.

### Sequential core
- **C3 KV cache** (`cache.ts`): `getCachedQr(env, slug)` (KV hit → parse; miss → warm origin → put); `putQr`, `invalidate`. Daily salt helper `getDailySalt(env, ymd)` (KV `salt:YYYYMMDD`, sinh nếu thiếu).
- **C5 origin warm API** (`apps/web/app/api/internal/qr/[slug]/route.ts`): trả `{qrId,destination,status,fallback}` từ DB (current destination join). Bảo vệ bằng internal secret header.
- **C4 fetch handler** (`index.ts`): hot path lookup→filter(status/bot)→302→enqueue scan. Dùng C1/C2/C3. Tích hợp test Miniflare.

### Sau core
- **C6 scan consumer** (`scan-consumer.ts`): queue batch → insert `qr_scan_events` (visitor_hash, is_bot, country, device...). e2e real Postgres.
- **C8 brand page** QR hết hạn (route/asset trong apps/web hoặc Worker response HTML).
- **C7 invalidation hook**: khi dynamic QR đổi destination (apps/web write path) → `invalidate(slug)` + ghi đè KV.

## Risks & mitigation
| Risk | Mitigation |
|---|---|
| Hot path chạm DB (chậm) | C4 chỉ gọi C3 (KV); test mock origin assert 0 DB call khi hit. web-performance-auditor đo p95. |
| Ghi scan lỗi làm hỏng redirect | enqueue qua `ctx.waitUntil`, không await trong response path; consumer retry riêng. |
| Cache stale sau edit | C7 ghi đè KV ngay khi edit (default chốt); TTL dài làm backstop. |
| KV miss storm (cold) | warm-once + put; cân nhắc stale-while-revalidate sau. |
| Lưu nhầm IP thô (privacy) | C1 chỉ xuất hash; review không có cột IP raw trong qr_scan_events. |
| Redirect tới URL độc hại từ untrusted | destination chỉ từ DB owner-set; không nhận URL từ query/header. |
| Salt rotation lệch ngày (timezone) | dùng UTC ymd nhất quán cả edge + analytics. |

## Verification checkpoints
- **CP1 (batch A):** visitor hash deterministic + bot fixtures pass.
- **CP2 (C3+C5):** cache hit/miss/warm test; salt sinh + xoay ngày.
- **CP3 (C4):** Miniflare — hit→302, miss→warm, paused/expired→fallback/brand, bot→flag; **assert 0 DB call khi hit**. → **web-performance-auditor đo p95 <500ms**.
- **CP4 (C6):** e2e scan event tới qr_scan_events (real Postgres); bot không tính quota.
- **CP5 (C7):** edit destination → lookup trả link mới. → `/ship` trước deploy CF.

## Parallel vs sequential
- Song song: C1 ∥ C2.
- Tuần tự: C3 → (C5) → C4 → C6; C7/C8 sau C4.
- Critical path: C3 → C4 → C6 (cache + hot path + scan ghi).

## Next: Phase 3 (Tasks)
Break thành task ≤5 file. Chạy `/plan` (planning-and-task-breakdown).
