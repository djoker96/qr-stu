# ADR 0006 — QR Management Core Architecture

- **Status:** Accepted (2026-06-14)
- **Context:** Giá trị cốt lõi sản phẩm (Dynamic QR đổi link sau khi in). Chi tiết: `specs/qr-core.*`. Phụ thuộc Auth 8A, Workspace/RBAC 8B, Billing quota, Redirect edge 8F. Persona: backend + security-auditor.

## Decision
- **Package `@qr/qr-core`** (logic + DB) + route `apps/web/app/api/workspaces/[id]/qr/*`. Render `@qr/qr`.
- **Static QR** = encode nội dung cố định (`encodeContent` 7 loại MVP: url/text/phone/sms/email/wifi/vcard), status=draft, không slug. Validate thủ công (repo không dùng zod).
- **Dynamic QR** = slug base62 7-char unique + bản ghi `qr_destinations` (history `isCurrent`) + đẩy KV edge. Tạo trong **transaction**: quota gate → slug → insert qr (status=active) + destination + `cache.put`.
- **Quota** = đếm QR sống (status≠archived) của **tài khoản chủ workspace** so `qrLimit` (`canCreateQr` từ `@qr/billing-core`). Hạn mức **không phân biệt QR tĩnh/động** (cập nhật 2026-07-26). Archive → giải phóng ghế.
- **Đổi destination** (`updateDestination`) giữ history + ghi đè KV ngay → quét sau trỏ link mới. **setStatus** (pause/resume/expire/archive) cập nhật + đẩy KV (edge 410/fallback theo status).
- **Password QR** = sha256(salt+raw) + salt per-QR (link-protection, KHÔNG phải credential; edge so khớp nhanh, stateless). `toPublicQr()` redact passwordHash/passwordSalt khỏi mọi response (chỉ trả `hasPassword`).
- **Delete:** dynamic non-draft → **archive** (link đã in còn sống dạng 410); static/draft → hard-delete (spec #5).
- **Bulk** (delete/tag/pause/archive) scope `workspace_id` (bỏ qua id ngoài ws).
- **Tenant isolation:** mọi hàm scope `workspace_id` trong WHERE; route qua `requireMembership(userId, wsId, 'qr:read'|'qr:write')` (8B).
- **Cache payload** = superset `CachedQr` (apps/redirect/src/cache.ts): base (qrId/destination/status/fallback) + mở rộng (expiresAt/scanLimit/passwordHash/passwordSalt) cho 8F enforce.

## Consequences
- 38 test packages/qr-core (real Postgres, fake cache) + route web; 205 test toàn repo. Tenant isolation clean (CP4 audit), quota transactional.
- KV thật + enforce expire/scan-limit/password ở edge = **8F deploy concern** (hiện NoopCacheSync ở web). ResendInviteEmail không liên quan.
- Deviation: dùng validate thủ công thay zod (repo chưa có zod); `scanCount` sort trong list defer sang analytics 8G; folder/campaign tách module riêng (8D chỉ tags).
- CP4 fix: redact passwordHash/salt (info-disclosure). Quota TOCTOU: count+insert trong txn (race còn dư lý thuyết — chấp nhận MVP, có thể thêm advisory lock khi cần).
