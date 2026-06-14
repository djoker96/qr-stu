# 00 — Phân tích dự án QR Code SaaS

> Nguồn: `qr_saas_prd.md`. Trạng thái repo: **greenfield** (chưa có codebase).

## Sản phẩm
SaaS tạo/quản lý/track QR Code, mô hình free-to-paid, thị trường VN trước rồi quốc tế.
- 18 module functional (8A–8R), 30 entity lõi, 9 user role, 5 persona.
- 4 tier: Free / Pro / Business / Enterprise.
- Payment VN: MoMo / VNPAY / ZaloPay + Visa/Mastercard.

## Core value
Dynamic QR (đổi link đích sau khi in) + Analytics + Billing.

## 3 trục kỹ thuật rủi ro cao nhất
1. **Redirect service** — ảnh hưởng trực tiếp QR đã in ngoài thực tế. NFR <500ms p95, uptime cao. Phải tách khỏi app chính.
2. **Billing core** — payment abstraction + webhook = source of truth. Thiết kế từ đầu, tránh nợ kỹ thuật.
3. **Scan event pipeline** — scan = đơn vị tính quota → gắn trực tiếp doanh thu. Async queue + chống bot/abuse.

## 5 gap PRD cần chốt trước khi build
| # | Gap | Loại | Vì sao quan trọng |
|---|---|---|---|
| 1 | Số cụ thể mỗi plan (QR limit, scan/tháng, giá) | Business | Cần để build paywall + quota MVP. PRD để "phase sau". |
| 2 | Định nghĩa "unique scan" (IP/cookie/fingerprint) | Kỹ thuật | Ảnh hưởng analytics + privacy + billing. |
| 3 | Bot filtering | Kỹ thuật | Scan gắn quota/billing → phải must-have, không "có thể". |
| 4 | Idempotency key cho payment webhook | Kỹ thuật | Tránh double-charge. |
| 5 | Privacy/PDPD: scan lưu IP/geo, consent, retention | Legal/Business | Dữ liệu cá nhân, compliance §13.5 còn chung chung. |

→ Quyết định chốt tại `04_decisions.md`.

## Quy chiếu PRD
- MVP must-have: §11.1, §20.
- Definition of Done MVP: §21.
- Roadmap phase: §19.
- Risk + mitigation: §17, §18.
- NFR: §13.
