# ADR 0002 — Redirect Service Architecture

- **Status:** Accepted (2026-06-14)
- **Context:** QR đã in ngoài thực tế → redirect phải nhanh (<500ms p95) + uptime cao. Scan = đơn vị tính quota.

## Decision
- Redirect chạy **edge function riêng** (`apps/redirect`, Cloudflare Workers).
- **KV cache** `slug -> {qrId, destination, status, fallback}`; miss → fallback nguồn (DB) + warm cache.
- Scan event **fire-and-forget** vào queue (`ctx.waitUntil`) → worker ghi `qr_scan_events`. Không chặn redirect.
- **Bot filter** tại edge: HEAD / prefetch / known bot UA → vẫn redirect nhưng `is_bot=true`, không tính quota/analytics.
- QR không `active` (paused/expired) → fallback URL hoặc trang trạng thái, **không** redirect link chính.

## Consequences
- Latency thấp (lookup KV, không round-trip DB ở hot path).
- Analytics async → eventual consistency (chấp nhận cho dashboard).
- Cần cơ chế invalidate KV khi đổi destination (dynamic QR edit).
