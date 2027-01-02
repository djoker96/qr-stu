# HANDOVER — QR-stu.com (QR Code SaaS)

> Tài liệu bàn giao. Cập nhật: 2027-01-02. Đọc file này trước khi code tiếp.

---

## 1. Dự án là gì
SaaS tạo/quản lý/track QR Code, free-to-paid, thị trường VN. Nguồn yêu cầu gốc: **`qr_saas_prd.md`** (22 mục, 18 module 8A–8R).
Core value: **Dynamic QR** (đổi link sau khi in) + **Analytics** + **Billing**.

3 trục rủi ro cao nhất (làm trước): Redirect service (<500ms), Billing core (webhook=source of truth), Scan pipeline (gắn quota).

---

## 2. Quy trình đang áp dụng (spec-driven, bộ `agent-skills`)
Mỗi module đi qua 4 phase **gated** (duyệt từng phase trước khi sang bước sau):
```
SPECIFY → PLAN → TASKS → IMPLEMENT
(spec)   (plan)  (tasks)  (build + TDD)
```
- Skill/command nguồn: `agent-skills/` (clone, KHÔNG nằm trong git sản phẩm). Map command→skill→persona: xem **`docs/02_ai-agent-roster.md`**.
- Module rủi ro tiền bạc/bảo mật → **security-auditor** review tại checkpoint CP4; trước production → **`/ship`** (CP5).
- TDD bắt buộc: test RED trước, real Postgres > mock, mock chỉ ở HTTP gateway boundary.
- **Không tự bịa** scheme chữ ký gateway (rủi ro bảo mật) — chờ docs/creds thật.

Tài liệu output theo thứ tự đọc:
- `docs/00_analysis.md` → `01_stack.md` → `02_ai-agent-roster.md` → `03_roadmap.md` → `04_decisions.md`
- `docs/adr/0001-stack.md`, `0002-redirect-architecture.md`, `0003-billing-core.md`
- `specs/*.{spec,plan,tasks}.md` cho 8 module

---

## 3. Stack (chốt — `docs/01_stack.md` + ADR 0001)
- Monorepo **Bun workspaces**: `apps/*` + `packages/*`.
- **Next.js 16** (App Router) fullstack — `apps/web`.
- **Cloudflare Workers** edge redirect — `apps/redirect`.
- **Postgres + Drizzle ORM** — `packages/db` (22+ bảng, 9 migrations base, nhiều bảng Phase 3-4 thêm schema, tiền = integer minor unit VND).
- **Redis** cache/queue. Payment: **VNPAY/MoMo/ZaloPay** (Stripe out-of-scope MVP).
- QR render: `packages/qr` (`qrcode`).

### Repo structure
```
apps/web/            Next 16 (pricing page + /api/checkout + /api/webhooks/[gateway])
apps/redirect/       CF Worker edge (redirect, KV cache, scan consumer)
packages/db/         Drizzle schema (22+ tables) + migrations + getDb()
packages/billing-core/  plans, state-machine, quota, payment, webhook, invoice, coupon, lifecycle, alerts
packages/auth/       Custom auth (argon2id, session, 2FA, OAuth, rate-limit, SSO/OIDC)
packages/workspace/  RBAC, permissions, members, invites, audit log
packages/qr/         render PNG/SVG
packages/qr-core/    QR CRUD, campaign, bulk, content encoding, storage, worker, api-key, redirect-rule, domain, branding, webhook, integration
docs/                phân tích, stack, roster, roadmap, decisions, ADR
specs/               spec/plan/tasks per module (8 modules)
UI/                  Claude Design HTML prototypes (dashboard, analytics, wizard, etc.)
docker-compose.yml   Postgres + Redis (container qr-stu-postgres / qr-stu-redis)
agent-skills/        clone bộ skill (gitignored — KHÔNG phải sản phẩm)
```

---

## 4. Chạy local
```bash
# 1. Hạ tầng
docker compose up -d            # Postgres :5432 (qr/qr/qr_saas) + Redis :6379

# 2. Deps
bun install

# 3. Migrate DB
cd packages/db && DATABASE_URL="postgres://qr:qr@localhost:5432/qr_saas" bun run migrate

# 4. Test (cần DB chạy cho integration)
DATABASE_URL="postgres://qr:qr@localhost:5432/qr_saas" bun test   # unit ~55+ pass, integration ~18 cần DB

# 5. Build web
cd apps/web && bun run build

# 6. Dev
cd apps/web && bun run dev      # http://localhost:4000 (cần .env, xem .env.example)
```
Env: copy `.env.example` → `.env`, điền `DATABASE_URL`, gateway creds khi có.

---

## 5. Đã xong (code + test chạy thật)

| Hạng mục | Trạng thái |
|---|---|
| **Phase 0-2** (Auth, Workspace, QR core, Redirect, Analytics, Billing, Campaigns, Folder, Bulk, File QR) | ✅ Hoàn thành từ phiên trước |
| **Phase 2 nợ: S3 Storage** (`packages/qr-core/src/storage.ts`) | ✅ Thêm `createS3Storage()` — AWS S3, Cloudflare R2, MinIO. Auto-detect via env vars. Streaming + pre-signed URL |
| **Phase 2 nợ: File QR Security** | ✅ Password protection (SHA-256 hash + salt), expiry enforcement, file replacement PATCH endpoint |
| **Phase 2 nợ: Bulk queue async worker** | ✅ `pickJob()`, `processJob()`, worker script `worker.ts` — poll 2s, graceful shutdown |
| **Phase 3: API Keys + Public API** | ✅ `api_keys` table, `createApiKey` (raw `qr_live_xxx`), `validateApiKey`, Auth guard (`authenticateRequest`), UI thay mock |
| **Phase 3: Geo/Device Targeting** | ✅ `qr_redirect_rules` table, `evaluateRules()` pure function, redirect edge eval, UA parser, cache rules payload |
| **Phase 3: White-label + Custom Domain** | ✅ `custom_domains` table, domain verification TXT, `brands` table, redirect edge domain lookup + brand status page |
| **Phase 3: Webhooks (outgoing)** | ✅ `webhook_endpoints` + `webhook_deliveries`, HMAC-SHA256 sign, retry (5s/30s), test endpoint, QR CRUD triggers |
| **Phase 4: Enhanced Audit Log** | ✅ Audit hooks (QR/API Key/Domain/Branding), admin viewer, filtering `?action=...&from=...&to=...`, CSV export |
| **Phase 4: SSO Foundation** | ✅ `sso_providers` table, OIDC flow (discovery→authorize→callback→login), config API, initiate/callback routes |
| **Phase 4: SLA Tools** | ✅ Health endpoint `GET /api/health`, `service_incidents` table, quota alerts (>80/90/100%), admin SLA dashboard |
| **Phase 4: QR Moderation** | ✅ `qr_flags` table, `taken_down` status, admin queue (dismiss/take down), status page |
| **Phase 4: Custom Integrations** | ✅ `integration_connections` table, Discord/Slack/Zapier webhooks, Google Sheets OAuth, `dispatchIntegrationEvent` |
| **Mã QR nghệ thuật** (trang chủ, trong "Mã QR hình ảnh") | ✅ 14 mẫu + ảnh tải lên, 6 phong cách, xử lý trên máy; AI tuỳ chọn với 4 nhà cung cấp, cấu hình ở Manager `/admin/ai`. Còn chờ: khoá AI thật, thử trên điện thoại thật và bản in |

### Tổng quan test toàn repo (06-2027)
```
packages/auth:         60 pass
packages/workspace:    32 pass
packages/qr-core:      55 pass (38 base + 9 api-key + 8 webhook)
packages/billing-core: 34 pass
apps/redirect:         28 pass
apps/web (admin):      16 pass
apps/web (other):      5+  pass
────────────────────────────────
Tổng:                 ~230+ pass (55 unit, 18 DB integration skip không Postgres)
```
Monorepo typecheck: ✅ 8/8 packages sạch. Web build: ✅ pass.

---

## 6. Blocker (cần input bên ngoài)
1. **Billing Task 7-9** adapter VNPAY/MoMo/ZaloPay → cần **sandbox creds + docs chữ ký** từng cổng. Hiện dùng `StubAdapter` (`packages/billing-core/src/payment/adapters/registry.ts`) → route webhook trả **501 `adapter_not_implemented`**. Thay stub bằng impl HMAC thật khi có creds. **KHÔNG tự chế scheme chữ ký.**
2. **Redirect deploy (CF)** — logic+test xong, còn: tạo KV namespace + Queue thật (`wrangler.toml` REPLACE_WITH_KV_ID); impl `CacheSync` gọi CF KV REST API (hiện interface + fake test); deploy worker + consumer; **web-performance-auditor đo p95 <500ms thật** (CP3); `/ship` (CP5).
3. **CP5 `/ship`** cho toàn bộ modules — cần: Resend key (email), Turnstile key (captcha), Google OAuth creds, Redis thật cho rate-limit.

---

## 7. Việc tiếp theo (ưu tiên)

### Đã xong (2027-01-02)

18. **Logo gợi ý** (`588a574`, `8280caf`) — 15 logo mẫu trong thẻ Logo ở trang chủ và wizard dashboard, QR STUDIO đứng đầu, Zalo thứ hai. Danh sách ở `apps/web/lib/logo-presets.ts`: thêm logo mới thì bỏ file SVG vào `public/social/` và thêm tên vào đó.

17. **Sửa 20 lỗi giao diện trang công khai** (nhánh `claude/sua-ui-qr-stu`, tách từ `main` `344fd9d`, chưa phát hành) — Xem trước trên điện thoại là thanh dính dưới đáy công cụ, không che ô nhập. Nút cookie nổi bỏ hẳn, tùy chọn nằm ở chân trang. Header, nội dung, chân trang chung một khung (`--site-width`, `--site-gutter`, lớp `site-container`). Đăng nhập và đăng ký dùng chung một khung. Tên hiển thị thống nhất là QR STUDIO. **Còn chờ:** link mạng xã hội thật để điền vào `SOCIAL_PROFILES` trong `components/site-chrome.tsx` (đang để trống nên chân trang không hiện icon); xác nhận dải logo Canon, Samsung, Viettel… trên trang chủ có phải khách hàng thật không.

### Đã xong (2027-01-01)

16. **Công cụ mã vạch đầy đủ** (`644c2f0`: lõi + API + dashboard; phần trang chủ và `/tao-ma-vach` **còn chưa commit**, đi cùng đợt làm lại giao diện trang chủ) — trang chủ, thư viện mã vạch trong dashboard (`/workspaces/[id]/barcodes`) và trang `/tao-ma-vach`. Form riêng cho 10 loại, gợi ý số kiểm tra, GS1-128 có cấu trúc, thanh đo giải mã thật, 6 định dạng. Miễn phí, không trừ hạn mức QR, trần 1.000 mã/workspace. **Trước khi deploy phải chạy `bun run db:migrate`** (migration `0020_barcodes`). Chi tiết + nợ: `log_quy_trinh.md` entry cùng ngày.

15. **Nền mã QR** (`629700d`) — Gộp Khung nền và Ảnh nền vào cùng tab trên trang chủ, tải ảnh riêng bên dưới.

### Đã xong (2026-12-27)

14. **Chỉnh sửa mã QR** (`f0ce25f`) — Xác nhận trước khi bỏ thay đổi trong hộp thông tin QR và Menu, chỉ gửi trường quản lý đã sửa. Link đích hỗ trợ Enter và Escape. Chưa phát hành phần này.

### Đã xong (2026-12-26)

13. **Tạo mã QR mới** (`49f6885`) — Thanh dưới mở xem trước trên điện thoại, khung phải đổi tab trên máy tính. Chuyển bước đưa focus về nội dung, kiểm tra lại khi nhảy bước. Nút cookie thu gọn nằm trong chân trang của wizard. 4 ca E2E đạt.

12. **Tài khoản** (`efa643c`) — /settings dùng dialog tắt 2FA và xoá tài khoản, nhận mã 6 số có khoảng trắng, cho huỷ thiết lập, mở rộng phiên đăng nhập. 2 ca E2E đạt, giả lập lỗi xoá tài khoản.

11. **Cài đặt** (`b1cbb25`) — Dùng chung thanh điều hướng dọc/ngang, giữ nháp tên và logo khi đổi mục, Huỷ về bản đã lưu. Máy chủ cung cấp danh sách múi giờ. Thông báo chỉ xem thử, Mô tả chưa có API lưu. 4 ca E2E đạt.

10. **Thanh toán** (`b0436ed`) — Đổi kỳ xem giá bằng cảm ứng và bàn phím, giữ kỳ gia hạn hiện tại. Hạ gói yêu cầu xác nhận trước khi gọi API. Hiện lỗi tạo phiên trong hộp thoại, hiển thị lịch chuyển gói khi có ngày hiệu lực. Đã thử với API mô phỏng.

9. **Nhóm** (`8d74d4c`) — Mở biểu mẫu mời ở đầu trang, kiểm tra trùng email, giới hạn vai trò theo quyền. Xác nhận gỡ thành viên, thu hồi và chuyển quyền bằng dialog. Dịch vụ hiện dùng NoopInviteEmail, chỉ tạo bản ghi lời mời.

8. **Phân tích** (`7527e83`) — Kéo ngang, chạm hoặc dùng bàn phím để đọc biểu đồ theo kỳ và theo giờ. CSV và Excel áp dụng bộ lọc QR. Bảng Thành phố dùng dữ liệu 30 ngày khi có thông tin. Chuyển Ngày, Tuần, Tháng chỉ đổi biểu đồ, báo cáo vẫn xuất toàn thời gian.

7. **Tạo hàng loạt** (`0dd34d9`) — Xem QR theo dòng, chọn đúng dòng lỗi, xuất cả dòng bỏ qua trong CSV. Chỉnh sửa sau khi tạo chỉ nạp lại dòng chưa tạo được. Xem trước ở cổng 4120 chuyển sang chế độ phát triển vì bản production cần cấu hình Cloudflare KV.

6. **Tạo chiến dịch mới** (`4f57048`) — Chọn mục tiêu cập nhật KPI, kênh không nhảy vị trí. Tìm QR theo tên và thành viên theo email, chọn nhiều mục, Esc giữ lựa chọn. Kiểm tra tên, ngày và KPI tại ô nhập. Tóm tắt nằm trước nút tạo trên điện thoại. Hai kiểm tra Chrome đạt với luồng lưu nháp và cảm ứng giả lập.

5. **Chiến dịch** (`b1cf387`) — Tìm và lọc theo trạng thái, chuyển tab Báo cáo và Mã QR, chọn mã theo tên, huỷ xác nhận bằng Esc. Đổi kỳ chỉ tải báo cáo và giữ nội dung đang sửa. Xem `apps/web/e2e/campaigns.spec.ts` và `log_quy_trinh.md`. Đã thử Chrome với cảm ứng giả lập.

4. **Quản lý mã QR** (`f5b16d7`) — Dùng chung bộ lọc và lựa chọn giữa Bảng và Lưới. Có thể gỡ từng điều kiện và xem menu từng mã ở 320 px. Thanh thao tác bám cạnh dưới. CSV chỉ gồm các dòng chọn trên trang hiện tại và cần quyền phân tích cùng gói có xuất báo cáo. Xem `apps/web/app/(app)/workspaces/[id]/qr/list-client.tsx`, `list-filters.tsx` và `apps/web/e2e/qr-list.spec.ts`. Đã chạy 6 tình huống Chrome và 10 bài đơn vị. Chưa thử thiết bị thật, Firefox hoặc Safari.

3. **Tương tác dashboard** (`044f076`) — Rê chuột, chạm hoặc dùng phím mũi tên để xem lượt quét từng ngày trong `AreaChart`. `DashboardHeader` giữ vị trí cuộn và nhận lần chọn khoảng ngày cuối cùng kể cả khi đang tải. `TopbarSearch` mở rộng trên điện thoại, hỗ trợ Esc rồi ↓ để mở lại gợi ý trên máy tính. Đã chạy 7 bài `apps/web/e2e/dashboard.spec.ts` trên Chrome và 19 bài đơn vị. Chưa thử thiết bị thật, Safari hoặc Firefox. Xem `log_quy_trinh.md` để biết các mẫu tham khảo.

2. **Menu điều hướng công khai** (`081cf08`) — Tạo mã QR, Tính năng và Mẫu dùng chung khung neo dưới thanh điều hướng. Có thể rê chéo sang liên kết, đổi cột bằng phím ← → và dùng cảm ứng. Khi bật giảm chuyển động, nội dung đổi ngay. Đã sửa hai đích đến lỗi ở bản tiếng Anh. Xem `apps/web/components/marketing-navigation.tsx` và `apps/web/e2e/marketing-navigation.spec.ts`. Đã chạy Chrome, Firefox và WebKit qua Playwright. Chưa thử thiết bị thật.

1. **Chuyển động khi đổi tab ở trang chủ** (`b6cd094`) — dấu chọn trượt sang tab mới, cột nội dung vào từ phía đó, thanh tab và ô xem trước đứng yên. Hook dùng chung `apps/web/components/use-tab-motion.ts`, test `apps/web/e2e/tab-motion.spec.ts`. **Còn nợ:** thử trên điện thoại thật và Safari/Firefox. Chi tiết: `log_quy_trinh.md`.

### Đã xong (2026-12-25)

1. **Mã QR nghệ thuật** (PR #48) — tab mới cạnh "Mẫu nền 3D" ở trang chủ: ảnh đan vào chi tiết mã mà vẫn quét được. Bộ mã hoá ở `apps/web/lib/qr-art/` (giải thích + số đo: `docs/qr-art-gallery.md`). Dùng mức sửa lỗi **Q đến version 6 rồi M**, không phải H như kế hoạch, vì ô to quét xa tốt hơn; H chỉ hơn rõ khi mã bị che 16–20%. Chi tiết + nợ: `log_quy_trinh.md`.

### Đã xong (2026-07-26)

2. **Hạn mức QR không phân biệt tĩnh/động + card "Gói hiện tại" ở sidebar** (`e8e96c4`) — xoá hẳn `dynamicQrLimit`; chỉ còn `qrLimit`. Pro/Business/Enterprise vốn có `dynamicQrLimit == qrLimit` nên **chỉ Free đổi hành vi**, và đổi theo hướng sửa bug: `POST /qr` chọn `mode = contentType === "wifi" ? static : dynamic` nên với Free (`dynamicQrLimit: 0`, không được dùng wifi) **mọi lượt tạo QR đều bị chặn** dù bảng giá quảng cáo 3 mã. Nay Free = 3 QR bất kỳ loại, dùng được QR động — **cần thông báo khách trước khi deploy, đây là đổi giá trị sản phẩm.** Sidebar card chuyển sang số **theo tài khoản** (trước còn đọc tier + đếm QR theo từng workspace, lệch với enforce của `6901545`), 2 row: Mã QR + Lượt quét/tháng. `accountQrCounts → accountQrCount` dùng `count()` aggregate thay vì kéo một row mỗi QR về đếm trong JS (trả món nợ perf của entry #1). `listForUser` trả thêm `ownerId`. Verify: typecheck 9/9, `bun test` 625/0, lint 0 mới. **Chưa chạy app thật.** Chi tiết + nợ: `log_quy_trinh.md` entry cùng tên.
1. **Cập nhật toàn bộ gói dịch vụ (Free / Pro / Business / Enterprise)** (`6901545`) — 4 gói + số mới, enforce hạn mức **theo tài khoản** (`workspaces.owner_id`, tier = max trong các ws user sở hữu), gate feature qua `apps/web/lib/plan-guard.ts`, copy bảng giá dùng chung `apps/web/lib/plan-copy.ts` cho landing + billing panel. Bảng `plans` trong DB thành dead schema (không reader). Chi tiết + nợ: `log_quy_trinh.md`.

### Đã xong (2026-07-04)
1. ~~**Apply all DB migrations**~~ ✅ — 0008_jazzy_puff_adder được record vào `drizzle.__drizzle_migrations` (bảng đã tồn tại từ apply thủ công); generate + apply `0009_vengeful_black_panther` (ab_tests, ab_test_variants). Tổng 10 migrations applied.
2. ~~**Commit seed scripts**~~ ✅ — đã commit từ phiên trước.
3. ~~**Process UI mock files**~~ ✅ — Campaign Create (status draft/active khi tạo + validate API), Campaigns list (filter styling), Campaign detail (confirm modal Kết thúc/Xoá, nút Chạy lại, chặn về Nháp khi có scan, breadcrumb tên), sidebar logo workspace, settings danger zone (xoá workspace).
4. ~~**Nợ UI QR Wizard**~~ ✅ — logo upload (FileReader) + download PNG/SVG/JPG thật (logo composite trên canvas) đã có từ phiên trước.
5. ~~**Nợ UI: SSO settings + login page dynamic buttons**~~ ✅ — `SsoSection` trong Settings > Tài khoản & Bảo mật (CRUD OIDC provider, toggle status, callback URL hint); `POST /api/auth/sso/lookup` (email domain → provider id+label, public); login page nút "Đăng nhập SSO" động, auto-redirect khi 1 provider.
6. ~~**Nợ UI: Integrations connect UI**~~ ✅ — đã nối API thật từ phiên trước.
7. Bonus fix: `rowsToXlsx` trả `Uint8Array` thật (trước đó cast sai `ArrayBuffer`).

### Đã xong (2026-07-24)

1. **Color picker QR wizard** (`2139752`) — popover HSV + brand colors persist (migration `0010_brand_colors` cần apply DB).
2. **Reset DB → 1 demo account** (`datjoker96@gmail.com` / `Demo@2026`) — 1 ws, 1 QR, 5329 scans, 1 campaign.
3. **Map Bubble — Bản đồ lượt quét** (`1146422`) — `MapBox` heat-dot → map bubble SVG zero-dep (equirectangular, scale diện tích √value, tooltip/legend). KHÔNG cài Highcharts (dep nặng + license). Chỉ typecheck, chưa render dev. Nợ: `GEO_LL` hardcode 15 nước.

### Đã xong (2026-07-25)

6. **Redesign preview ở wizard "Tạo mã QR mới"** (`e9a7e49`) — panel Xem trước: bỏ 3 tầng khung lồng + gradient glow, tile QR tô đúng `design.background` (thấy tương phản thật của file xuất), chuỗi QR data copy được, tab active đổi sang `bg-primary/15` vì `bg-background` tối hơn thanh chứa ở dark mode. Bước 3 Thiết kế: file mới `design-swatches.tsx` vẽ swatch pattern/mắt/khung bằng SVG **theo đúng hình học `frameExtension`** và theo màu đang chọn — swatch cũ vẽ sai (badge = hình tròn, banner = viền trên, speech = hộp bo góc); nút mắt QR thêm `aria-pressed`. `QrCodeRenderer` có skeleton đúng ô grid; iframe scan `vh → dvh`, `min-h` 480 → 360px. Verify: typecheck + lint sạch, `bun test` 570/0, Playwright trên dev server (16 screenshot light/dark, 1440/390px). **Còn nợ:** E2E `qr-wizard.spec.ts` chưa chạy (cần DB `qr_saas_test` — đã tạo + migrate sẵn — và phải tắt dev server :4000 vì Next 16 chặn 2 dev server cùng thư mục); assert "không scroll ngang ở 390px" trong spec đó sẽ fail vì `AppTopbar.tsx:80` overflow **có sẵn từ trước** (`scrollWidth` 546 trên cả HEAD).
5. **Redesign toàn app: landing page, global states, dark-mode tokens, a11y** (`884b223`) — chi tiết trong `log_quy_trinh.md` (entry cùng tên); chưa được ghi vào HANDOVER ở phiên trước nên bổ sung ở đây.
4. **Perf: index `qr_destinations` + song song hoá query đọc** — migration `0011_perf_indexes` (unique partial `(qr_id) WHERE is_current` + `(qr_id)` cho cascade + partial `(qr_id, scanned_at) WHERE is_bot = false` trên `qr_scan_events`); 4 hàm đọc đổi query tuần tự → `Promise.all` (`lib/analytics.ts` 13 query, `lib/qr-detail.ts` 11, `getCampaignReport` 4, `api/internal/qr/[slug]` 2). Bench DB local: analytics 31.2ms → 8.8ms, qr-detail 12.6ms → 4.8ms; output đối chiếu HEAD vs mới **identical** trên data demo. Còn nợ 3 mục perf (xem `log_quy_trinh.md`).
3. **Trang Phân tích — 5 hạng mục** — Làm mới (thêm phản hồi pending; chức năng vốn đã đúng); chart chính đổi sang **bar 2 cột liền kề** Tổng|Duy nhất có hover tooltip; **sửa 3 bug số liệu** ở `lib/analytics.ts` (ngày thiếu hôm nay / tuần lệch mốc thứ Hai nên toàn 0 / tháng query 90 ngày mà render 12 tháng); Realtime 10 dòng + "Xem thêm"; donut Thiết bị và chart Theo giờ có hover tooltip. Test `tests/analytics-buckets.integration.test.ts` 3/3 + đối chiếu chart với SQL khớp tuyệt đối.
2. **Chart "Lượt quét theo thời gian" (Tổng quan)** — `components/AreaChart.tsx` viết lại thành client component: trục X ngày, trục Y có gridline + nhãn (`niceTicks`), hover/touch ra crosshair + tooltip `ngày + số lượt quét`. `lib/dashboard.ts` `daily` đổi `{label,value}` → `{date,value}` (ISO UTC). Test `AreaChart.test.tsx` 8/8 + verify Playwright trên dev server.
1. **Tạo lại tài khoản demo** — DB dev bị test rác làm hỏng (5 user rác, 6 ws rỗng, 0 QR/scan/campaign). `TRUNCATE users, workspaces CASCADE` + chạy lại 2 seed. Kết quả: 2 user (`datjoker96@gmail.com` login được / `an.nguyen@demo.local` collaborator), 1 ws `9chum Demo` (business), 1 QR `9chum-tet26` **5235 scans**, 1 campaign `Tet 2026`. Số scan random mỗi lần reseed — đừng hardcode trong test.

### Ngay (không cần creds)
- **Mã QR nghệ thuật:** quét thử bằng iPhone + Android thật và một bản in, vì mới đo trên ảnh chụp mô phỏng.

### Khi có creds / hạ tầng
- **AI cho Mã QR nghệ thuật:** đặt `QR_ART_MASTER_KEY` trong `/opt/qrstu/.env`, nhập khoá ở `/admin/ai` rồi tạo thử 1 ảnh với mỗi nhà cung cấp (mới test bằng máy chủ giả lập).
7. **Billing adapters** — thay StubAdapter → CP4 security-auditor audit → CP5 `/ship`.
8. **Redirect deploy CF** — KV/Queue/CacheSync REST → đo p95 → `/ship`.
9. **CP5 `/ship` full** — ResendEmailSender, Turnstile, Google OAuth, Redis thật.
10. **S3 storage** — set env vars `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` để dùng `createS3Storage()` thay local filesystem.

### Phase 5 (mở rộng, chưa có trong roadmap gốc)
```
Mobile apps (React Native), AI features (QR content gen, auto-tagging),
Integration marketplace, Public API documentation, Multi-language support,
Advanced team features (audit export, SAML IdP, SCIM provisioning)
```

### Thứ tự dependency MVP
```
Auth(✅) → Workspace/RBAC(✅) → QR core(✅) → Redirect edge(✅ logic) → Scan pipeline(✅)
→ Analytics(✅) → Billing(✅ logic) → Admin(✅) → Phase 2(✅) → Phase 3(✅) → Phase 4(✅)
→ DB migrations(✅) → Còn lại: Billing adapter, Redirect deploy + CP5 ship (cần creds)
```

---

## 8. Quyết định quan trọng đã chốt (`docs/04_decisions.md` — đọc kỹ)
- **Plans (cập nhật 2026-07-26 — nguồn duy nhất `packages/billing-core/src/plans.ts`):** hạn mức tính **theo tài khoản** (`workspaces.owner_id`), quota quét reset theo tháng, annual = 12 × giá-tháng-trả-năm (giảm 20%).
  - **Hạn mức QR KHÔNG phân biệt tĩnh/động (2026-07-26):** chỉ còn một `qrLimit`, field `dynamicQrLimit` đã bị **xoá**. Lý do: `POST /qr` chọn `mode = contentType === "wifi" ? static : dynamic`, mà Free `dynamicQrLimit: 0` + không được dùng wifi → **Free vốn không tạo được QR nào**. Cột DB `plans.dynamic_qr_limit` + `usage_counters.dynamic_qr_count` giờ không còn reader (dead schema, chờ migration dọn).
  - Free 0đ: 1 ws / **3 QR bất kỳ loại (dùng được QR động)** / 1 chiến dịch / 1k quét / 1 thành viên; chỉ url+pdf+links; xuất png+jpeg @512; thống kê 7 ngày; không bulk, không báo cáo, không analytics nâng cao.
  - Pro 199k (159k trả năm) **= gói "Phổ biến"**: 5 ws / 50 QR / 5 chiến dịch / 100k quét / 5 thành viên; đủ loại QR + mọi định dạng xuất; bulk + analytics nâng cao + xuất báo cáo.
  - Business 299k (239k trả năm): 10 ws / QR ∞ / 20 chiến dịch / quét ∞ / 20 thành viên. **Không** có thương hiệu-tên miền, **không** có API/webhook.
  - Enterprise (**sắp ra mắt**, liên hệ): tuỳ chỉnh + thương hiệu/tên miền + API/webhook/SSO.
  - `accountTier` = tier **CAO NHẤT** trong các workspace user sở hữu (subscription vẫn per-workspace, không migrate schema).
- **unique scan** = `(qr_id, visitor_hash, ngày)`; `visitor_hash`=hash(IP+UA+daily salt), KHÔNG lưu IP thô.
- **Bot filter** must-have: redirect vẫn chạy, flag is_bot, không tính quota.
- **Webhook idempotency** = unique `(gateway,event_id)` insert-first.
- **Retention** scan theo tier: Free 30d / Pro 12m / Business+ 24m; aggregate vĩnh viễn.
- **Checkout:** chọn cổng → PaymentSession TTL 10' → STK+nội dung+QR → IPN verify mới hoàn tất.
- **Grace 3 ngày**; **proration** áp ngay theo ngày; **refund** chỉ khi trừ-tiền-không-nâng-gói.
- **API Key format:** `qr_live_<24-char-base62>` / `qr_test_<24-char-base62>`. Hash SHA-256 lưu DB.
- **SSO:** OIDC flow generic (discovery → authorize → callback). SAML có thể thêm sau.
- **Moderation:** QR flag → admin review → dismiss hoặc take_down (status → "taken_down").
- **Integrations:** Discord/Slack/Zapier = incoming webhook. Google Sheets = OAuth2 + Sheets API v4.

---

## 9. Git
- Repo **local-only** (không remote) tại project root. `agent-skills/`, `node_modules`, `next-env.d.ts` gitignored.
- **117+ commits** (2026-06-14 → 2026-06-27, 1 author). Branch: `main`.
- Git history gần nhất (main → cũ):
  ```
  15c4368 docs: update HANDOVER for Phase 2 completion
  5f255ca feat(phase2): Bulk queue + File QR (8L)
  a89d4e5 feat(phase2): Folder feature
  0aa3e79 feat(qr-list): wire up Tags + Date Range filters
  ...
  9f13e15 chore: scaffold QR SaaS monorepo + billing core
  ```
- Convention: TDD, commit khi feature + test xanh. Co-authored-by: Claude AI.
- Bàn giao = copy folder kèm `.git`.

---

## 10. Lưu ý gotcha
- **Phải dùng bun 1.4.4** (đúng `packageManager`). Bun cũ như 1.3.x không đọc được `bun.lock` version 3: chạy `bun add`/`bun install` sẽ phân giải lại hàng trăm gói. Máy chưa nâng cấp thì gọi `bunx bun@1.4.4 install`.
- **Mã vạch:** quy tắc dữ liệu chỉ sửa ở `apps/web/lib/barcode-data.ts` (form và API dùng chung). Đừng truyền `height` hay `textxalign: "center"` cho mọi loại trong `lib/barcode.ts`: Data Matrix sẽ méo, số EAN/UPC/ISBN bị vạch cắt ngang. Đừng phóng ảnh theo tỉ lệ lẻ (`rasterScale` phải ra số nguyên). `@zxing/library` không đọc được UPC-E nên có `lib/barcode-upce.ts`.
- **Migration mới phải viết tay** và tự thêm mục vào `_journal.json`: snapshot drizzle dừng ở 0009 nên `db:generate` sẽ sinh diff sai. `drizzle-kit migrate` chỉ chạy bản có `when` **lớn hơn** bản đã chạy gần nhất, bản cũ hơn bị bỏ qua mà không báo.
- **Migration mã vạch mang số 0020** vì `main` đã có `0018_qr_art` và `0019_qr_starts_at`. Database local `qr_saas_pro_trial_local` đã chạy 0020 khi chưa có 0019, nên sau khi gộp `main` phải chạy tay trên database đó: `ALTER TABLE "qr_codes" ADD COLUMN "starts_at" timestamp with time zone;`
- **`bun run db:migrate` mặc định nhắm vào `qr_saas`**, còn `next dev` đọc `DATABASE_URL` trong `apps/web/.env.development.local`. Truyền `DATABASE_URL` rõ ràng khi hai nơi khác nhau.
- `@qr/db` dùng **lazy `getDb()`** (không throw lúc import) — gọi `getDb()` trong route, đừng import eager client.
- Integration test tự skip nếu Postgres không reachable (`describe.skip`).
- Tiền **luôn integer** (đồng) — không float.
- Container local tên `qr-stu-postgres`/`qr-stu-redis`.
- `apps/redirect/wrangler.toml` cần KV id thật khi deploy CF.
- **Redirect consumer** (`scan-consumer.ts`) dùng postgres-js → deploy dạng Node worker, hoặc CF Queue consumer + Hyperdrive (Worker không chạy TCP postgres trực tiếp).
- **CF KV/Queue test:** logic test bằng FakeKv/fake queue (Miniflare không bắt buộc); integration KV thật = deploy concern.
- `CacheSync` (`apps/web/lib/qr-destination.ts`) hiện là interface — cần impl gọi CF KV REST API khi nối edge thật.
- `eslint.config.mjs` dùng `eslint-config-next/core-web-vitals` + `next/typescript` trực tiếp (không FlatCompat).
- Route `POST /api/workspaces/[id]/reports/export` dùng `periodToDates` → `getExportRows` — cần scan data thật để test.
- Next.js dev server port **4000** (không phải 3000).
- **S3 storage:** set `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` để dùng S3 thay local fs.
- **Webhook signing:** HMAC-SHA256, header `X-Webhook-Signature`. Secret format: `whsec_<hex>`.
- **SSO OIDC:** provider cần endpoint `/.well-known/openid-configuration` discovery.
- **Integration Google Sheets:** cần `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` env vars với scope `https://www.googleapis.com/auth/spreadsheets`.
- **Migration `0010_brand_colors`:** cột `workspaces.brand_colors` (jsonb `[]`) cho bộ chọn màu QR wizard step 3. **Phải apply lên DB dev/prod trước deploy** (drizzle insert/select luôn kèm cột này → thiếu cột = lỗi `42703`). Brand colors lưu qua `PATCH /api/workspaces/[id]/branding` body `{ brandColors: string[] }`.
- **Gating theo gói (2026-07-26):** mọi gate đọc `PLANS` qua `apps/web/lib/plan-guard.ts` (`featureGate` → 402) hoặc `packages/billing-core/src/quota/account.ts`. Copy bảng giá sinh từ `apps/web/lib/plan-copy.ts` — **landing và billing panel dùng chung**, đừng hardcode lại. Client component import `@qr/billing-core/plans` (subpath) chứ **không** import `@qr/billing-core` (index kéo `@qr/db` vào bundle).
- **Bảng `plans` trong DB là dead schema** — không còn reader, không có seed. Seat/limit đọc từ `PLANS`. Đừng thêm reader mới.
- **Tải QR chạy hoàn toàn client-side** → không có endpoint để gate export; giới hạn định dạng/kích thước nằm ở `downloadFormatOptions`/`downloadSizeOptions` trong `apps/web/lib/qr-renderer.ts`. Hai hàm này **không lọc** — trả đủ mọi option kèm cờ `locked` để UI hiện hết rồi khoá cái ngoài gói (nhãn PRO + `Lock`, bấm vào hiện CTA nâng cấp). Muốn "ẩn" option là đi ngược ý định: user phải thấy mình đang thiếu gì. `downloadStyledQr()` nhận `tier` **bắt buộc** và `assertDownloadAllowed()` throw trước khi render — chốt chặn cuối chống lệch state giữa UI và biến size (bug cũ: default `useState(1024)` trong khi Free chỉ được 512, select hiện 512 nhưng tải ra file 1024). Default size lấy từ `defaultDownloadSize(tier)`, đừng hardcode 1024 lại.
- **Loại QR ngoài gói ở wizard bước 1 vẫn xem thử được:** bấm thẻ bị khoá → `lockedPeek` (state ở `QrWizard`, không phải `TypeSelector`) đổi **riêng khung xem trước** sang loại đó và nhảy tab "Sau khi quét"; `buildPreviewContent` tự trộn `SAMPLE_CONTENT[type]` nên loại nào cũng có bản mẫu. **Đừng "đơn giản hoá" bằng cách ghi loại bị khoá vào `state.type`** — validate/submit/stepper đều đọc `state.type`, làm vậy là phải rào thêm guard ở bước 2–4 và vẫn hở đường stepper khi `maxStep` đã là 4. Peek bị xoá khi chọn loại thật hoặc đổi bước.
- **Migration `0011_perf_indexes`:** 3 index (viết tay như `0008`/`0010`, journal drizzle-kit vẫn dừng ở `0009`). **Apply lên prod phải verify trước:** `select qr_id from qr_destinations where is_current group by 1 having count(*) > 1` — có dupe thì `qr_dest_current_idx` (UNIQUE partial) sẽ fail. Sau khi có index, 2 row `is_current` cùng QR ra lỗi `23505` thay vì âm thầm sai — đúng ý định, `updateDestination()` hạ cờ cũ rồi mới insert nên không đụng.
- **DB dev cạn connection:** `getDb()` gọi `postgres(url)` **không set `max`** (default 10/instance). 2 next-server + workerd + script là đủ kín 100 slot → `FATAL: sorry, too many clients already (53300)`, kể cả slot reserved của superuser, chỉ `docker restart qr-stu-postgres` mới cứu. Nên set `{ max: 5, idle_timeout: 20 }` ở `packages/db/src/index.ts` (chưa làm).
- **Reset DB demo:** `TRUNCATE TABLE users, workspaces CASCADE` rồi `bun scripts/seed-demo-account.ts` + `bun scripts/seed-demo-campaigns.ts`. KHÔNG `DELETE FROM users` (FK `workspaces.owner_id` không cascade → fail). Login demo: `datjoker96@gmail.com` / `Demo@2026`. Seed tạo 2 dòng users: chỉ `datjoker96` login được, `an.nguyen@demo.local` là collaborator không password. **Số scan random mỗi lần reseed** (~4.6k từ `seed-demo-qr` + ~600 từ `seed-demo-campaigns`) — đừng assert con số cứng. `seed-demo-qr` skip sinh scan nếu QR đã có scan; `seed-demo-campaigns` skip nếu campaign `Tet 2026` đã tồn tại → muốn dữ liệu sạch phải TRUNCATE trước.
- **Bucket thời gian (`lib/analytics.ts`):** mốc lặp trong JS **phải khớp key `date_trunc` của Postgres**, nếu không map lookup trượt sạch và chart ra toàn 0 (đã dính đúng bug này với tuần). `date_trunc('week')` = **thứ Hai**, session TZ của DB = **UTC**. Cửa sổ query luôn phải phủ hết dải render (12 tuần / 12 tháng), và "30 ngày qua" = 30 bucket **kết thúc hôm nay** để tổng cột == `stats.last30`.
- **Integration test làm mất tài khoản demo:** hầu hết `apps/web/tests/*.integration.test.ts` mở đầu bằng `TRUNCATE ... users ... CASCADE` → chạy `bun test` là xoá sạch demo, phải seed lại. Test mới nên theo kiểu `tests/analytics-buckets.integration.test.ts`: tự tạo workspace riêng, `afterAll` chỉ xoá dữ liệu của chính nó.
- **Chart dashboard:** `components/AreaChart.tsx` là **client component** (hover tooltip) nhận `data: {date: "YYYY-MM-DD", value}[]`. Ngày format bằng `Intl` với `timeZone: "UTC"` — bắt buộc giữ, đổi sang giờ local sẽ lệch SSR/CSR và lệch với cách `lib/dashboard.ts` gom nhóm theo UTC. Chart cục bộ trong `analytics-view.tsx` là bản khác (2 series), chưa gộp.
- **Bulk create QR:** trang `/workspaces/[id]/qr/bulk` + `POST /api/workspaces/[id]/qr/bulk-create` (chỉ loại URL, đồng bộ ≤200/lần, quota check upfront). `DesignStep` được export từ `qr/new/wizard.tsx` để reuse. Link vào: nút trang danh sách QR + item sidebar. **Item điều hướng giờ khai báo ở `lib/nav.ts`, không sửa trong `AppSidebar.tsx` nữa** (xem gotcha "Điều hướng").
- **Search header:** `AppTopbar.tsx` là `<form role="search">` + `<input name="search">` → submit đẩy sang `/workspaces/{ws}/qr?search=...` (dùng param `search` sẵn có của `qr/page.tsx`). Workspace đích = `wsId` parse từ pathname, fallback prop `defaultWorkspaceId` do `(app)/layout.tsx` truyền (`workspaces[0]?.id`) — **bắt buộc giữ fallback**, không có thì search chết ở mọi trang ngoài `/workspaces/:id/...`. Chưa có workspace → input `disabled`. `⌘K`/`Ctrl+K` = focus input, KHÔNG phải command palette (repo không có `cmdk`). Placeholder hứa "QR, chiến dịch, link" nhưng thực tế chỉ tìm QR.
- **Gợi ý search header:** `GET /api/workspaces/[id]/search?q=` (auth `qr:read`, `q` < 2 ký tự → rỗng) → `searchWorkspace()` ở `packages/qr-core/src/search.ts`, trả 3 nhóm `{qr, campaigns, links}`. **Không có bảng `links`** — "link" = `qr_codes.slug` + `qr_destinations.url` (bản `is_current`). QR khớp cả tên lẫn link chỉ hiện ở nhóm QR. UI ở `components/TopbarSearch.tsx` (tách khỏi `AppTopbar`), debounce 250ms + `AbortController`. Mọi search theo tên phải dùng `escapeLike()` từ `search.ts` — `listQr` trước đây thiếu escape (gõ `%` ra tất cả) và `listCampaigns` dùng `like` phân biệt hoa thường (search "tet" không ra "Tet 2026"), cả 2 đã fix, dùng `ilike` + `escapeLike`.
- **Chạy test:** dùng `bun run test` (có `--isolate --max-concurrency=1`), KHÔNG `bun test` trần — integration test dùng Postgres thật và `TRUNCATE`, chạy song song sẽ đạp nhau (~30 fail giả). Chạy integration test xong là **DB dev bị TRUNCATE** → reseed lại bằng `bun scripts/seed-demo-account.ts` + `bun scripts/seed-demo-campaigns.ts`.
- **Điều hướng (`lib/nav.ts`):** một nguồn duy nhất cho sidebar desktop (`AppSidebar.tsx`) và menu mobile (`AppTopbar.tsx`). Thêm/sửa mục nav thì sửa `navGroups(ws, isAdmin)`, **đừng** thêm thẳng vào component nào — thêm 1 nơi là lệch 2 nơi. Mục cần workspace mà chưa có thì set `disabled` (render mờ + `title` giải thích, `href` trỏ `/workspaces`); **không dùng `href="#"`**. Trạng thái active dùng `isNavItemActive()` (mục "Nhóm" cố ý không match sub-page).
- **Sidebar ẩn dưới `md`:** trên mobile menu dropdown trong `AppTopbar` là **đường điều hướng duy nhất** — sửa topbar phải giữ nó. Workspace switcher + ô "gói hiện tại" hiện chỉ có trên desktop.
- **Trạng thái toàn cục:** `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx`, và `loading.tsx` ở 7 route (`dashboard`, `admin`, `workspaces`, `workspaces/[id]/{qr,analytics,campaigns,billing}`) — tất cả dùng `components/page-skeleton.tsx`. Route nặng thêm mới nên kèm `loading.tsx` 3 dòng. `global-error.tsx` **phải** tự render `<html>/<body>` và dùng style inline (token app không tồn tại ở tầng đó).
- **Token màu — không hardcode palette Tailwind.** Trạng thái map theo ý nghĩa: `success` / `warning` / `destructive` / `primary` / `secondary`. Lý do có luật này: `admin/sla` và `admin/moderation` từng dùng `bg-red-100 text-red-800` **không có biến thể dark** → dark mode chữ đậm trên nền sáng. Chỉ **một** accent (lime `--primary`) — đừng thêm hue thứ hai (gradient `to-lime-400` cũ đã gỡ).
- **Thang shadow đã bị ghi đè** trong `globals.css` (`@theme inline`): `--shadow-2xs`→`--shadow-2xl` pha `color-mix` với `var(--foreground)` thay vì đen thuần. Mọi `shadow-*` trong repo đi theo thang này.
- **Class tiện ích tự viết** (`globals.css`, `@layer components`): `.skip-link` (đích là `id="content"` — mọi `<main>` mới phải có id này), `.measure` (62ch cho đoạn văn dài), `.grain` (overlay nhiễu, cần parent `relative`).
- **`Button` KHÔNG có `asChild`** (`components/ui/button.tsx` bọc base-ui `ButtonPrimitive`). Muốn một `Link` trông như button thì dùng `className={cn(buttonVariants({ size, variant }))}` — pattern đang dùng ở `qr/page.tsx`, `dashboard/page.tsx`, empty state bảng QR trong `qr/list-client.tsx`.
- **Empty state có CTA:** bảng QR (`qr/list-client.tsx`) và bảng Top QR (`dashboard/page.tsx`) hiện nút "Tạo mã QR đầu tiên" khi list rỗng, **gate `canWrite`**. Nhánh có `search`/`status` cố ý chỉ hiện "Không có kết quả phù hợp." (không mời tạo QR khi rỗng do bộ lọc). Grid view của trang QR chưa có CTA này.
- **`Card` dùng `ring-1`, không dùng `border`** → hover kiểu `hover:border-primary/40` sẽ **không hiện gì**. Dùng `hover:ring-primary/40` (+ `hover:shadow-md`).
- **`next/og` (`app/opengraph-image.tsx`):** satori không chấp nhận `<br/>` trong `<div>` nhiều con — `bun run build` sẽ đổ với `Expected <div> to have explicit "display: flex"…`. Mỗi dòng là một `<div>` con trong flex column. Đổi file này xong phải chạy `bun run build`, `typecheck` không bắt được lỗi đó.
- **Favicon:** `app/icon.svg` (Next tự nhận theo convention, không có thư mục `public/`). Lỗi 404 favicon toàn site trước đây đã hết.
- **Trang pháp lý `/privacy` + `/terms`** (`app/(legal)/`) là **bản nháp kỹ thuật**, nội dung do agent soạn, chưa qua rà soát pháp lý. Số liệu landing page (`1.947 workspace`, `3,28 triệu lượt quét`, `142 ms`, `99,94%`) là **placeholder** — nối số thật hoặc gỡ trước khi lên production.
- **Còn 10 chỗ `confirm()` native** (`members.tsx` ×3, `settings-panel.tsx` ×2, `list-client.tsx` ×2, `detail.tsx` ×2, `admin/moderation` ×1). Chưa đổi vì cần dựng `alert-dialog` primitive; đừng thay lẻ tẻ một hai chỗ (nửa vời còn tệ hơn).
- **Theme có 3 lựa chọn** (`sáng`/`tối`/`system`), lưu ở `localStorage.theme`. Script no-flash trong `app/layout.tsx` phải hiểu cả giá trị `system` — sửa `ThemeToggle.tsx` thì sửa script đó kèm theo.
- **Nền trong suốt của QR** = sentinel string `"transparent"` trong `design.background` (jsonb, không có migration). Chỉ `background` được phép, `foreground`/`gradient.color` vẫn buộc hex 6 ký tự (`packages/qr-core/src/design.ts`, cờ `allowTransparent` của `color()`). `qr-code-styling` nhận thẳng `"transparent"` thành `fill="transparent"` nên `qrOptions()` không phải sửa. **Định dạng KHÔNG giữ được alpha: JPEG, PDF, bản in** (đều white-fill, đúng như copy UI hứa). Thêm định dạng export mới thì phải tự quyết định nền: `createVectorQrEps` là ví dụ — `postscriptColor()` fallback về `000000` cho input không phải 6-hex, nên `"transparent"` từng ra **EPS nền đen**; giờ bỏ hẳn lệnh fill.
- **Ô caro nền trong suốt** nằm **trong** `QrCodeRenderer` (export const `CHECKERBOARD`), không ở call site — wizard/detail/bulk ăn theo tự động. Bọc mã QR bằng `style={{ background }}` thì **phải bỏ inline style khi trong suốt**: `background` là shorthand, nó reset `background-image` và xoá ô caro (đã dính ở `PreviewPanel`).
- **Logo SVG giữ vector:** `resolveLogoImage()` sniff nội dung → SVG thì `sizeSvgLogo()` ép width/height (không ép thì `<img>` cho `naturalWidth = 0` với SVG chỉ có viewBox và `drawQR()` cấp ô logo size 0), truyền vào library dạng `data:image/svg+xml` + **`saveAsBlob: false`** (khai thác `QRSVG` constructor set `_imageUri = options.image`), rồi `inlineSvgLogoExtension` **thay `<image>` bằng `<svg>` lồng thật**. Đã verify trong Chromium: `<svg>` lồng rasterize được qua `<img>` → canvas, nên PNG/JPEG/PDF/in đều ăn theo. **`saveAsBlob: true` phải giữ cho logo raster** — nó nhúng ảnh thành data URL để file SVG xuất ra tự chứa.
- **`namespaceSvgIds()` là bắt buộc, đừng gỡ:** id và class trong SVG là document-global, `<svg>` lồng **không tạo scope mới** → logo dùng `id="a"` hay `.cls-1` (convention Illustrator) sẽ đè gradient/clipPath của mã QR. Chỉ prefix id + class; `<style>` với selector theo tên phần tử (`path{…}`) **vẫn rò**.
- **`applyExtension` của `qr-code-styling` là MỘT slot** (`this._extension = fn`), gọi lần 2 là ghi đè. `createStyledQrRenderer` gộp logo-swap + `frameExtension` vào một hàm, và **logo swap phải chạy trước frame** vì frame dồn toàn bộ child hiện có vào một `<g>`.
- **`loadImage()` của `qr-code-styling` KHÔNG có `onerror`** → logo load fail = promise pending mãi = skeleton treo vĩnh viễn. `resolveLogoImage` tự `fetch` trước và throw, nhờ đó `QrCodeRenderer` đến được nhánh `status === "error"`. Đừng bỏ bước fetch đó để "tiết kiệm request".
- **`/api/files/:id` trả `private, no-store`** → mỗi lần kéo slider thiết kế là tải lại logo. `qr-renderer.ts` memo **một ô** theo `logoUrl` (xoá cache khi lỗi để upload lại thử được).
- **Upload SVG bị kiểm ở ingest** (`apps/web/lib/svg-upload.ts`, gọi từ `POST /api/workspaces/[id]/files` và `PATCH .../files/[fileId]`, **cả nhánh multipart lẫn JSON+base64**): reject chứ không strip, 7 pattern (`<script>`, `<foreignObject>`, thẻ nhúng, `<!ENTITY>`, `on*=`, `javascript:`, tham chiếu ra ngoài), cap 512KB, và **chuẩn hoá `mimeType`** sau khi sniff (trước đây tin verbatim `file.type` do client khai). **Cố ý KHÔNG có allowlist MIME toàn cục** — route này còn phục vụ 10 field `image/*` + 1 field PDF, thêm allowlist là gãy các loại QR khác. `image/svg+xml` vẫn **KHÔNG** nằm trong `SAFE_INLINE_TYPES` của `lib/file-response.ts` — đừng thêm, route `api/public/qr/[qrId]/files/[fileId]` không cần auth.
- **Khung "Sau khi quét" (`components/qr-scan-preview.tsx`) là vỏ máy mô phỏng, KHÔNG theo theme app.** Vỏ máy tối cố định + chrome (`bg-zinc-100`) sáng cố định vì trang bên trong iframe luôn nền sáng; thứ duy nhất ăn theo theme là ranh giới tách vỏ máy khỏi `Card` (`ring-foreground/12` + shadow `color-mix` với `--foreground`) — đổi sang `dark:` cho chrome là gãy ảo giác thiết bị. Thanh địa chỉ dựng từ prop `data` (chuỗi trong QR) qua `browserAddress()`, chỉ nhận `http/https`; loại `wifi` cố ý **không** có thanh địa chỉ vì quét Wi‑Fi không mở trình duyệt. Giờ trên status bar là hằng `MOCK_CLOCK` — dùng `Date` thật sẽ lệch hydration. Vạch home phải nằm ở **dải riêng** dưới iframe, đừng `absolute` đè lên trang (nội dung mô phỏng cao hơn khung nên vạch sẽ cắt ngang chữ). Giữ `data-testid="scan-preview-frame"` + `sandbox="allow-same-origin"`: `e2e/qr-wizard.spec.ts` bám cả hai, và `frame.locator(".url")` bám vào doc trong `lib/qr-scan-preview.ts`.
- **`lib/qr-scan-preview.ts` là doc preview-only, KHÔNG phải trang public.** `websiteRedirectDocument` (loại `url`) + `outcomeDocument` (thực tế chỉ còn `wifi`) chỉ có `buildQrScanPreviewDocument` dùng — sửa thoải mái cho khung xem trước. Trang public thật là `packages/qr-core/src/hosted-page.ts` (8 loại hosted), **đừng sửa nó để preview đỡ trống**. Cả hai doc cố ý **không canh giữa `100vh`**: khung preview cao ~470px (`min(52dvh,470px)`) chứ không phải màn hình thật, canh giữa là thẻ nội dung tràn khỏi đáy (đã dính đúng lỗi đó với thẻ mạng Wi‑Fi). Doc Wi‑Fi hiện cao 439px — thêm hàng vào `.network-card` thì phải đo lại, và nhớ `<p>` có margin `1em` mặc định (`.secret` phải set `margin` tay). `<p class="url">` ở doc redirect là **hợp đồng với e2e** (`frame.locator(".url")`), đừng đổi tên class. Font dùng stack hệ thống, không dùng `"Inter"` — srcDoc không nạp @font-face nào nên khai Inter chỉ là khai suông.
- **Mã QR nghệ thuật (`apps/web/lib/qr-art/`):** migration **`0018_qr_art`** được `deploy/release.sh` tự chạy khi phát hành (DB dev: `bun run db:migrate`). AI chỉ bật khi có `QR_ART_MASTER_KEY` (64 ký tự hex, giống nhau trên mọi máy chủ) và `REDIS_URL`; đổi khoá này thì phải nhập lại mọi khoá API ở `/admin/ai`. Sửa `matrix.ts`/`render.ts` xong phải chạy `bun test ./lib/qr-art` trong `apps/web`. Thứ tự thử lại trong `ATTEMPTS` (đổi cỡ lưới trước) là cố ý: jsQR đếm sai số ô ở vài version trên khung 1200 px.
- **API của xAI là `https://api.grok.com/v1`** (`docs.x.ai` chuyển hướng sang `docs.grok.com`). Khi hỏi một model, xAI có thể trả `id` khác tên đã hỏi, nên `checkConnection` chỉ xét `object === "model"`.
- **Dùng đúng Bun 1.4.4** (`packageManager`): bản 1.3.x viết lại toàn bộ `bun.lock` và âm thầm nâng `axe-core`, làm đỏ `e2e/home-tools.spec.ts`.
- **`next dev` tự sửa `apps/web/AGENTS.md`** (`#` thành `##`): chạy `git checkout -- apps/web/AGENTS.md` trước khi commit.
- **Đừng gỡ cờ `--disable-updater-scheduler` trong hai file cấu hình Playwright.** Trên macOS, Chrome mở quá 19 giây có thể sinh `GoogleUpdater --wake-all` giữ stdout/stderr. Playwright đợi mãi, worker bị buộc dừng sau 300 giây và lần chạy báo lỗi dù mọi test đã đạt. CI Linux không bị.
- **Máy CI chạy E2E chậm khoảng 5 lần máy dev.** Phím bấm ngay sau `goto` có thể bị mất vì trang chưa chạy JavaScript: trên trang công khai, chờ nút của hộp cookie (`Decline` / `Từ chối`) trước, vì hộp này chỉ hiện sau khi trang dùng được. Bài nhiều bước ở trang chủ cần giới hạn dài hơn 30 giây.
- **Xuất PDF/EPS cần Inkscape** trên máy chạy server. Thiếu thì API trả `qr_export_converter_unavailable` và `e2e/qr-wizard.spec.ts` hỏng ở các bước tải PDF/EPS.
