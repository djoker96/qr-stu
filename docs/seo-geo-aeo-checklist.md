# Checklist triển khai SEO, GEO, AEO — QR-Stu

Ngày lập: 24/09/2026. Căn cứ: [kế hoạch 90 ngày](seo-geo-aeo-90-days.md). Ngày 1 tính từ ngày thực sự bắt đầu triển khai.

Mục tiêu: Việt Nam + quốc tế, nội dung VI–EN, chuyển đổi đăng ký → tạo QR đầu tiên → trả phí. Nguồn lực: một người phụ trách cùng Codex; 1–2 chủ đề/tuần. Checklist này dùng để giao từng task, không phải yêu cầu triển khai đồng loạt.

## 1. Cách giao việc và kiểm soát

- Mỗi phiên Codex nhận một ID trong bảng dưới. Hoàn thành phụ thuộc trước; việc cần tài khoản hoặc dữ liệu thật không chặn các task độc lập.
- Trạng thái: `TODO` chưa làm; `DOING` đang làm; `REVIEW` đã làm và chờ kiểm tra đầu ra; `DONE` đạt nghiệm thu và có bằng chứng; `BLOCKED` thiếu đầu vào/quyền truy cập, phải ghi rõ điều cần bổ sung.
- Codex cập nhật trạng thái trong **bảng điều phối**, tick tiêu chí của task và thêm một dòng vào **nhật ký nghiệm thu**. Không tạo nhiều bảng trạng thái khác nhau.
- `DONE` của task code/nội dung nghĩa là đã hoàn tất trong repo và kiểm chứng tại môi trường ghi trong nhật ký. Việc đã lên production được theo dõi riêng ở R01–R04. Không suy ra “đã deploy”, “đã index” hay “đã có chuyển đổi” từ kết quả local.
- Với nội dung, cần người phụ trách xác nhận thông tin sản phẩm/thương hiệu trước khi xuất bản. Codex có thể chuẩn bị bản nháp khi đầu vào chưa đủ, nhưng không điền thông tin giả để đóng task.
- Quy mô dự kiến: **S** = một thay đổi nhỏ hoặc một tài liệu; **M** = một luồng hoặc một cặp trang VI–EN. Nếu vượt một phiên tập trung hoặc phát sinh nhiều hệ thống độc lập, tách `Txx.1`, `Txx.2` trước khi làm tiếp.
- Mỗi 2–3 task liên quan, rà lại diff và các kiểm tra tương ứng. Người dùng có thể kiểm soát bằng nhật ký, không cần duyệt lại từng thao tác sửa code thông thường.
- Task này chỉ tạo checklist. Các lần thực hiện sau tuân thủ quyền đã được giao: không tự commit/push/deploy, sửa hạ tầng production hay gửi outreach khi chưa được yêu cầu. Không yêu cầu lại quyền đã có trong phiên.

### Prompt giao một task cho Codex

```text
Thực hiện task T04 trong docs/seo-geo-aeo-checklist.md.
Đọc kế hoạch nguồn, hướng dẫn AGENTS.md và code liên quan trước khi sửa.
Kiểm tra phụ thuộc; giữ nguyên thay đổi của người khác. Chỉ làm phạm vi task này.
Tái sử dụng code và bộ kiểm thử hiện có; không thêm dependency nếu không cần.
Kiểm chứng theo tiêu chí nghiệm thu, kiểm tra diff rồi cập nhật bảng trạng thái,
các checkbox và nhật ký bằng chứng trong checklist.
Nếu bị chặn, ghi rõ phần đã làm, phần chưa xác minh và đầu vào cần bổ sung.
Báo cáo ngắn: kết quả, file thay đổi, kiểm tra đã chạy, trạng thái, task tiếp theo.
Không tự commit, push, deploy hoặc gửi tin nhắn bên ngoài.
```

Thay `T04` bằng ID muốn giao. Khi giao một nhóm, ghi rõ các ID và yêu cầu làm theo phụ thuộc. Chỉ chạy song song các task không sửa cùng file; routing, sitemap, navigation và dữ liệu dùng chung cần một người tích hợp tuần tự.

### Điều kiện nghiệm thu chung

**C — cho mỗi cặp trang VI–EN:**

- Hai URL đúng bảng kế hoạch; nội dung chính render trong HTML, một H1, title/description riêng, canonical tự tham chiếu, hreflang đối ứng chỉ tới bản dịch có thật. URL hợp lệ trả 200; URL không tồn tại trả 404.
- Nội dung trả lời trực tiếp nhu cầu, có ví dụ/dữ liệu thật, CTA dùng luồng hiện có và giới hạn gói chính xác. Không hứa tải QR không cần đăng ký, tính năng chưa có hoặc dùng thử chưa được xác minh.
- Có liên kết dẫn vào từ hub/menu/footer hoặc trang liên quan; có liên kết ra tới landing, Pricing/hướng dẫn phù hợp. Thêm vào sitemap khi sẵn sàng xuất bản; không liên kết đến trang còn 404.
- Mobile, bàn phím, heading và alt ảnh được kiểm tra; không nhúng toàn bộ wizard vào từng trang. Kiểm tra cả VI lẫn EN và giá VND/USD nếu có.
- Landing có FAQ đúng chủ đề; bài hướng dẫn có tác giả/đơn vị biên tập có thật, ngày cập nhật thật, nguồn cho nhận định kỹ thuật và schema `Article`, `BreadcrumbList`. Schema khớp nội dung; không tạo rating/review giả.

**V — cho task sửa code:** đọc script hiện hành trước khi chạy; dùng kiểm thử tập trung trong bộ có sẵn, lint/typecheck cho phần thay đổi; build và các hành trình liên quan tại checkpoint trước phát hành. Ghi lệnh, kết quả và môi trường; lệnh không chạy được phải ghi lý do, không báo pass.

Điểm bắt đầu đã có: `bun run typecheck`, `bun run lint`, `bun run build` ở root; `bun run test:e2e` và `bun run test:e2e:domains` trong `apps/web`. Chọn test/filter phù hợp sau khi đọc cấu hình. E2E auth/billing dùng dữ liệu và thanh toán sandbox; không chạy migration hay kiểm thử phá dữ liệu trên production. Không dựng framework SEO test mới.

## 2. Bảng điều phối

Tất cả task bắt đầu ở `TODO`; chưa có công việc triển khai nào được đánh dấu hoàn thành khi tạo tài liệu. Vai trò mặc định là Codex; “+ Chủ web” chỉ ra đầu vào hoặc kiểm chứng cần người phụ trách sản phẩm.

| ID | Công việc | Mốc dự kiến | Phụ thuộc bắt buộc | Vai trò | Cỡ | Trạng thái |
|---|---|---|---|---|---|---|
| T01 | Audit production ban đầu | Ngày 1–3 | — | Codex | S | DONE |
| T02 | Xác minh GSC, GA4, Bing và số liệu nền | Ngày 1–3 | — | Codex + Chủ web | S | DONE |
| T03 | Bản đồ intent, truy vấn và URL | Ngày 1–5 | — | Codex | S | DONE |
| T04 | Ổn định URL/ngôn ngữ marketing | Ngày 1–7 | — | Codex | M | DONE |
| T05 | Sửa locale và redirect legal | Ngày 1–7 | T04 | Codex | S | DONE |
| T06 | Hoàn thiện canonical, hreflang, sitemap | Ngày 1–10 | T04, T05 | Codex | M | DONE |
| T07 | Chuẩn hóa thông tin sản phẩm và schema trang chủ | Ngày 1–10 | — | Codex + Chủ web | M | DONE |
| T08 | Trang About VI–EN | Ngày 1–14 | T06, T07 | Codex + Chủ web | M | DONE |
| T09 | Hợp đồng analytics, consent và lọc dữ liệu | Ngày 1–7 | — | Codex | M | TODO |
| T10 | Sự kiện bắt đầu tạo QR | Ngày 5–12 | T09 | Codex | S | TODO |
| T11 | Sự kiện đăng ký thành công | Ngày 5–12 | T09 | Codex | S | TODO |
| T12 | Sự kiện lưu QR thành công | Ngày 5–12 | T09 | Codex | S | TODO |
| T13 | Sự kiện mở checkout thành công | Ngày 5–12 | T09 | Codex | S | TODO |
| T14 | Sự kiện thanh toán đã xác nhận | Ngày 5–12 | T09 | Codex | M | TODO |
| T15 | Kiểm chứng funnel từ đầu đến cuối | Ngày 10–14 | T10–T14 | Codex | M | TODO |
| T16 | Đo và xử lý vấn đề hiệu năng thực tế | Ngày 10–14 | T08 | Codex | M | TODO |
| T17 | Trang Pricing VI–EN | Ngày 15–30 | T06, T07 | Codex | M | DONE |
| T18 | Trang QR động VI–EN | Ngày 15–30 | T17 | Codex | M | DONE |
| T19 | Trang QR PDF VI–EN | Ngày 15–30 | T17 | Codex | M | DONE |
| T20 | Hub Guides VI–EN | Ngày 15–30 | T06 | Codex | M | DONE |
| T21 | Trang QR menu VI–EN | Ngày 31–60 | T17 | Codex | M | DONE |
| T22 | Trang QR analytics VI–EN | Ngày 31–60 | T17 | Codex | M | DONE |
| T23 | Hướng dẫn QR tĩnh và động | Ngày 31–60 | T18, T20 | Codex | M | DONE |
| T24 | Hướng dẫn đổi đích QR | Ngày 31–60 | T18, T20 | Codex | M | DONE |
| T25 | Hướng dẫn cập nhật PDF | Ngày 31–60 | T19, T20 | Codex | M | DONE |
| T26 | Hướng dẫn thời hạn QR | Ngày 31–60 | T17, T20 | Codex | M | DONE |
| T27 | Thử nghiệm gốc về quét QR in | Ngày 31–60 | T07 | Codex + Chủ web | M | BLOCKED |
| T28 | Hướng dẫn in QR | Ngày 61–90 | T20, T27 | Codex | M | BLOCKED |
| T29 | Hướng dẫn đọc báo cáo lượt quét | Ngày 61–90 | T20, T22 | Codex | M | DONE |
| T30 | Hướng dẫn tạo QR từ CSV | Ngày 61–90 | T17, T20 | Codex | M | DONE |
| T31 | Hướng dẫn xử lý QR không quét được | Ngày 61–90 | T20, T28 | Codex | M | BLOCKED |
| T32 | Video demo và transcript VI–EN | Ngày 31–60 | T18, T19 | Codex + Chủ web | M | TODO |
| T33 | Đồng nhất hồ sơ thương hiệu hiện có | Ngày 15–30 | T07, T08 | Codex + Chủ web | S | TODO |
| T34 | Chuẩn bị thử nghiệm tiếp cận người dùng | Ngày 15–21 | T03, R01 | Codex + Chủ web | S | TODO |
| T35 | Mẫu báo cáo tuần và bộ câu hỏi AI | Ngày 1–14 | T09 | Codex | S | TODO |
| T36 | Cải thiện các trang dựa trên dữ liệu | Ngày 31–90 | T35; ít nhất R02 | Codex + Chủ web | M | TODO |
| T37 | Đánh giá ngày 90 và chọn ưu tiên tiếp | Ngày 90 | T35; các kết quả hiện có | Codex + Chủ web | S | TODO |

T01/T02 thiếu quyền truy cập không chặn sửa code local. Tuy nhiên, các kiểm tra production/tài khoản còn thiếu phải được ghi ở checkpoint phát hành, không được bỏ qua. T03 được bắt đầu bằng giả thuyết trong kế hoạch và bổ sung dữ liệu T02 khi có; không cần mua công cụ.

## 3. Nền tảng kỹ thuật và đo lường

### T01 — Audit production ban đầu

**Đầu ra:** bảng URL/status/redirect/canonical/robots/crawler kèm thời điểm kiểm tra. Đọc `docs/deployment.md`, `apps/web/proxy.ts`, `apps/web/app/robots.ts`; chỉ kiểm tra đọc.

- [x] Kiểm tra homepage VI/EN, legal, robots, sitemap, HTTPS và www→apex; ghi redirect chain, host cuối, canonical/noindex, CSP và khả năng tải ảnh OG.
- [x] Kiểm tra phân tách marketing/dashboard/manager/scan và khả năng truy cập marketing của Googlebot, Bingbot, OAI-SearchBot. Nếu cần log/CDN mà chưa có quyền, ghi rõ; đổi User-Agent đơn thuần chưa chứng minh bot thật truy cập được.
- [x] Mỗi lỗi có URL, kết quả quan sát và hướng xử lý. Lỗi DNS/network của môi trường kiểm tra được ghi riêng, không kết luận website ngừng hoạt động.

**Kiểm chứng:** lưu mẫu HTTP/HTML hoặc ảnh chụp đã loại thông tin nhạy cảm. Việc cần chỉnh hạ tầng được chuẩn bị thành thay đổi cụ thể tại R01, không tự sửa trong task audit.

### T02 — Xác minh tài khoản và số liệu nền

**Đầu ra:** bản ghi property/stream/site đã kiểm tra và số liệu nền có khoảng ngày; cần chủ web cung cấp truy cập hoặc bản xuất, không ghi credentials vào repo.

- [x] Xác minh GSC của `qr-stu.com`, trạng thái sitemap/indexing và quyền tham gia Search generative AI theo giao diện/tài liệu hiện hành; ghi thiết lập quan sát được, không tự suy ra mặc định.
- [x] Xác minh GA4 hiện dùng, timezone, stream, lọc traffic nội bộ; xác minh Bing Webmaster Tools và sitemap. Cấu hình còn thiếu được liệt kê để thực hiện trong đợt được giao quyền.
- [x] Lưu baseline 28 ngày gần nhất nếu có: impressions, clicks, trang index, traffic và conversion; phân biệt `0` với “chưa có dữ liệu/chưa truy cập được”.

**Kiểm chứng:** bằng chứng từ tài khoản hoặc export có ngày. Đối chiếu `apps/web/components/google-analytics-consent.tsx` với stream thực tế để tránh tạo GA4 mới hoặc gắn hai lần.

### T03 — Bản đồ intent, truy vấn và URL

**Đầu ra:** một bảng 15 chủ đề × VI/EN, gồm truy vấn, intent, URL mục tiêu, CTA, nguồn và ngày khảo sát.

- [x] Bao phủ đúng 5 landing, About, Guides và 8 hướng dẫn; mỗi nhu cầu chính có trang chịu trách nhiệm, phân biệt landing với bài hướng dẫn.
- [x] Đối chiếu kết quả tìm kiếm VI/EN cho các cụm sản phẩm ưu tiên và dữ liệu GSC nếu có; ghi giả thuyết và dữ liệu thật riêng, không bịa volume/độ khó.
- [x] Xếp thứ tự nội dung theo kế hoạch, xác định liên kết giữa hub, bài và landing; giữ phạm vi 30 URL mới, không mở thêm tag/category mỏng.

**Kiểm chứng:** đối chiếu từng URL với mục 3 của kế hoạch; kiểm tra trùng intent và nguồn dẫn. Khi thực hiện khảo sát, dùng dữ liệu hiện tại.

### T04 — Ổn định URL/ngôn ngữ marketing

**Phạm vi:** `apps/web/proxy.ts`, `apps/web/i18n/config.ts`, `apps/web/components/LanguageSwitcher.tsx` và test liên quan; tái sử dụng helper hiện có.

- [x] URL marketing không prefix luôn là VI, `/en/...` luôn là EN, không tự chuyển theo cookie hoặc `Accept-Language`; thao tác đổi ngôn ngữ chủ động vẫn hoạt động.
- [x] Danh sách nhỏ các route/bản dịch đã xuất bản được dùng nhất quán; trang mới chỉ VI/EN, giữ nguyên 8 bản homepage và hành vi locale của dashboard.
- [x] Route sai/locale chưa xuất bản không trả trang giả 200; host routing và auth redirect không hồi quy.

**Kiểm chứng:** V; mở rộng test locale/domain hiện có với cookie/header trái ngôn ngữ URL, `/vi` chuẩn hóa và đường dẫn không tồn tại.

### T05 — Sửa locale legal

**Phạm vi:** metadata/nội dung legal, proxy và liên kết legal đang dùng.

- [x] Privacy/Terms chỉ khai báo VI và EN khi chỉ hai nội dung này tồn tại; canonical và `html lang` đúng.
- [x] Legal FR/ES/DE/JA/KO/RU chuyển 308 về EN tương ứng, không vòng lặp hoặc chuyển nhầm homepage.
- [x] Switcher và mọi liên kết legal phù hợp với chính sách mới; không xóa các bản homepage khác ngôn ngữ.

**Kiểm chứng:** V; kiểm tra hai trang × các locale bị chuyển hướng, locale VI/EN và chuỗi redirect trên site host.

### T06 — Canonical, hreflang và sitemap

**Phạm vi:** `apps/web/app/sitemap.ts`, `apps/web/app/layout.tsx`, metadata public và danh sách route của T04.

- [x] Sitemap có từng URL/bản dịch đã xuất bản, kể cả homepage hiện hữu; alternate đối ứng đúng nội dung, x-default nhất quán.
- [x] Canonical dùng marketing host, tự tham chiếu theo locale; sitemap không có localhost, auth, dashboard, manager, scan hoặc trang nháp. `lastmod` lấy ngày sửa nội dung thật hoặc bỏ khi không có nguồn đáng tin.
- [x] Có kiểm tra hồi quy cho metadata/SSR, URL hợp lệ 200 và URL sai 404; thêm một cặp trang mới không phải duy trì các danh sách lệch nhau.

**Kiểm chứng:** V; parse sitemap và kiểm tra các URL đại diện cùng reciprocity; dùng bộ `home-qr-wizard`/domain hiện có. Production được kiểm chứng lại tại R01.

### T07 — Thông tin sản phẩm và schema trang chủ

**Phạm vi:** trang chủ, dữ liệu dịch, `packages/billing-core/src/plans.ts`, `apps/web/lib/plan-copy.ts`; người phụ trách xác nhận danh tính/liên hệ thương hiệu.

- [x] Giá, quota, QR Free/Pro/Premium và thông điệp đăng ký khớp sản phẩm; sửa số loại QR tĩnh/động. Không quảng cáo Enterprise, custom domain hoặc trial như tính năng đang có nếu chưa được xác minh.
- [x] Có dữ liệu thương hiệu được xác nhận để dùng cho About/Organization; thêm hoặc chỉnh `Organization`, `WebSite`, `SoftwareApplication` đúng nội dung thật, offer dùng nguồn giá chung nếu có.
- [x] JSON-LD an toàn, parse được; giữ FAQ hữu ích và kiểm tra ảnh OG có sẵn, không lấy FAQ rich result làm tiêu chí thành công.

**Kiểm chứng:** V; đối chiếu VI/EN với plan source, đọc JSON-LD render và phản hồi ảnh OG. Chưa có thông tin đơn vị vận hành thì chỉ hoàn tất phần có bằng chứng, ghi blocker cho phần còn lại.

### T08 — About VI–EN

**URL:** `/about`, `/en/about`. **Đầu vào:** thông tin thương hiệu đã xác nhận ở T07.

- [x] Đạt C, mô tả người/đơn vị vận hành có thật, phạm vi sản phẩm, liên hệ/hỗ trợ và liên kết chính sách.
- [x] Không có con số khách hàng, địa chỉ, pháp nhân, chứng nhận hoặc testimonial do AI tự tạo.
- [x] Chủ web kiểm tra thông tin và ghi xác nhận trong nhật ký; footer/menu dẫn tới About ở cả hai ngôn ngữ.

**Kiểm chứng:** V + kiểm tra nội dung/đường dẫn VI–EN tại preview.

### T09 — Hợp đồng analytics, consent và lọc dữ liệu

**Phạm vi:** GA4/consent hiện có và nơi gắn tracking trên marketing/dashboard; không thay nền tảng analytics.

- [ ] Ghi rõ hợp đồng 5 event trong kế hoạch: điều kiện thành công, thuộc tính cho phép, chống trùng, consent, định nghĩa activation/người mua lần đầu và nguồn đối chiếu backend. Bổ sung nơi phát event thực tế sau khi trace code.
- [ ] Cơ chế dùng chung chỉ gửi sau consent; page location/referrer được lọc token, PII, URL đích/nội dung QR và mật khẩu trước khi gửi; không có double pageview. Từ chối/rút consent không làm hỏng sản phẩm.
- [ ] Kiểm tra chuyển marketing→dashboard về consent, session và nguồn; không gắn UTM nội bộ. Không mở rộng phạm vi đồng ý sang subdomain âm thầm hoặc tạo self-referral.

**Kiểm chứng:** V; mở rộng `analytics-consent.spec.ts`, kiểm tra request analytics với dữ liệu giả có token/query nhạy cảm và cả consent đồng ý/từ chối. Xác minh thực tế GA4 ở T15/R01.

### T10 — `qr_tool_start`

**Phạm vi:** `apps/web/components/home-qr-creator.tsx` và wizard hiện có; dùng cơ chế T09.

- [ ] Chỉ gửi khi người dùng thực sự bắt đầu tương tác; định nghĩa rõ một phiên thao tác, không gửi chỉ vì pageview.
- [ ] Render lại hoặc đổi bước không ghi trùng cùng phiên; không gửi nội dung người dùng nhập.
- [ ] Consent bị từ chối không có request tracking, tạo QR vẫn hoạt động.

**Kiểm chứng:** V; test tương tác, rerender/đổi bước và phiên thao tác tiếp theo.

### T11 — `sign_up`

**Phạm vi:** luồng tạo tài khoản hiện có; trace các cách đăng ký được sản phẩm hỗ trợ trước khi đặt event.

- [ ] Event chỉ xuất hiện sau backend xác nhận tạo tài khoản mới, không khi bấm đăng ký, đăng nhập lại hoặc lỗi xác thực.
- [ ] Các đường đăng ký hiện hữu được bao phủ, không gửi email/token hay tạo event trùng khi refresh/callback lại.
- [ ] Không làm hỏng draft QR và đường quay về sau đăng ký; consent vẫn được tôn trọng.

**Kiểm chứng:** V; mở rộng auth E2E với tài khoản mới, thất bại, tài khoản đã có và quay lại luồng QR.

### T12 — `qr_created`

**Phạm vi:** điểm xác nhận API lưu QR thành công trong wizard; tái sử dụng phản hồi backend.

- [ ] Gửi khi QR đã lưu thành công; không gửi lúc xem trước, tạo draft, lỗi API hoặc sửa QR cũ.
- [ ] Xác định số người tạo QR đầu tiên từ dữ liệu lưu thật; không dùng số event lặp làm số người activation.
- [ ] Chỉ gửi thuộc tính được phép như loại QR/gói/ngôn ngữ; không chứa payload QR, URL đích hoặc mật khẩu Wi-Fi.

**Kiểm chứng:** V; QR đầu tiên, QR tiếp theo, thất bại và retry; đối chiếu bản ghi synthetic trong môi trường test.

### T13 — `begin_checkout`

**Phạm vi:** luồng nâng cấp/checkout hiện có.

- [ ] Event chỉ gửi khi checkout được tạo/mở thành công, không khi click CTA rồi API thất bại.
- [ ] Thông tin gói/kỳ thanh toán/currency lấy từ checkout thật; không hardcode khác billing source.
- [ ] Double-click/rerender không ghi hai lần cùng một lần bắt đầu checkout; không phát event purchase ở bước này.

**Kiểm chứng:** V; dùng payment sandbox để thử thành công, lỗi tạo checkout và thao tác lặp.

### T14 — `purchase`

**Phạm vi:** đường xác nhận trạng thái đơn đã thanh toán hiện có; không thay nghiệp vụ thu tiền.

- [ ] Backend xác nhận paid là điều kiện bắt buộc; trang thank-you/query return không đủ để kết luận thanh toán thành công.
- [ ] Transaction ID chống ghi trùng cùng đơn, value/currency đúng đơn đã trả; mô tả rõ cách gửi lại/retry và đối chiếu backend. Không bỏ consent để tăng coverage.
- [ ] Đơn pending/failed/cancelled không thành purchase; refresh, callback/webhook lặp không nhân đôi. Phân biệt người mua lần đầu với tổng số đơn/thanh toán lặp.

**Kiểm chứng:** V; kiểm thử sandbox paid/pending/failed/cancelled và duplicate, đối chiếu event với đơn. Nếu cần đổi schema hoặc kiến trúc ngoài phạm vi tracking, nêu phương án tối thiểu và tách quyết định trước khi mở rộng.

### T15 — Kiểm chứng funnel xuyên subdomain

**Đầu ra:** bảng test case → event mong đợi → kết quả thực tế, không chứa thông tin khách hàng.

- [ ] Chạy website → bắt đầu wizard → đăng ký → lưu QR → checkout → paid bằng tài khoản/đơn sandbox; ghi nguồn ban đầu và sự kiện ở từng bước.
- [ ] Bao phủ consent từ chối/rút lại, lỗi từng bước, retry/refresh và nguồn không thành self-referral; kiểm tra bằng browser network và GA4 DebugView khi có quyền.
- [ ] Có cách đối chiếu số tài khoản thật, người tạo QR đầu tiên, người mua lần đầu và doanh thu từ backend; loại dữ liệu test/nội bộ, ghi rõ GA4 là phần đo được.

**Kiểm chứng:** bộ auth/QR/billing/consent E2E hiện có và bằng chứng DebugView hoặc ghi rõ chưa xác minh tài khoản. Kiểm chứng GA4 thiếu không được đánh dấu đã xong ở R01.

### T16 — Hiệu năng mobile

**Đầu ra:** kết quả đo homepage và trang mới đại diện, ghi môi trường/thiết bị/phương pháp; chỉ sửa vấn đề có bằng chứng.

- [ ] Có baseline lab mobile; nếu có dữ liệu field thì ghi riêng. Thiếu field data không được kết luận Core Web Vitals đạt.
- [ ] Ưu tiên vấn đề ảnh/font/JS/render thực đo; trang nội dung không tải toàn bộ wizard. Không đổi kiến trúc hoặc thêm thư viện chỉ để tăng điểm.
- [ ] Nếu sửa, có số đo trước/sau cùng điều kiện và kiểm tra CTA/locale/layout; nếu không cần sửa, ghi kết quả và lý do giữ nguyên.

**Kiểm chứng:** V khi có code thay đổi; đo lại mẫu Pricing tại R02, không chạy tối ưu hàng loạt chỉ dựa trên một điểm số.

## 4. Landing page và nội dung

Các task T17–T26, T28–T31 đều phải đạt **C** và được chủ web duyệt trước phát hành. Mỗi task tạo đúng một cặp VI–EN; lấy dữ liệu gói từ nguồn chung, tái sử dụng giao diện hiện có và lưu nội dung trong repo. Không tạo CMS, API công khai hoặc framework SEO mới.

### T17 — Pricing

**URL:** `/pricing`, `/en/pricing`.

- [x] Đạt C; Free–Pro–Premium hiển thị đúng giá tháng/năm, giới hạn và tiền tệ theo nguồn billing hiện có.
- [x] CTA dùng đường đăng ký/nâng cấp hiện tại; giải thích rõ điều kiện trả phí, không tự thêm trial hoặc Enterprise đang bán.
- [x] Bảng giá, metadata, FAQ và schema offer nếu có thống nhất; switch tháng/năm hoạt động bằng bàn phím và mobile.

**Kiểm chứng:** V; đối chiếu trực tiếp nguồn gói và chạy thử CTA ở cả locale/kỳ thanh toán, không thanh toán thật.

### T18 — QR động

**URL:** `/dynamic-qr-code`, `/en/dynamic-qr-code`.

- [x] Đạt C; trả lời QR động là gì, đổi đích sau khi in thế nào và những điều kiện duy trì hoạt động.
- [x] Demo/ảnh thật cho thấy đổi URL nhưng giữ hình QR; nêu đúng QR động đã có ở Free và giới hạn nâng cấp.
- [x] CTA mở công cụ hiện có, có liên kết Pricing và bài liên quan khi bài đã xuất bản.

**Kiểm chứng:** V; dùng dữ liệu demo để thử quét trước/sau đổi đích; không chỉ dùng ảnh minh họa giả làm bằng chứng chức năng.

### T19 — QR PDF

**URL:** `/pdf-qr-code`, `/en/pdf-qr-code`.

- [x] Đạt C; có tài liệu mẫu do QR-Stu tạo, các bước tạo QR và cập nhật tài liệu.
- [x] Giải thích quyền truy cập, giới hạn file/gói đã đối chiếu code, và yêu cầu đăng ký để lưu/tải.
- [x] CTA hoạt động, ví dụ không dùng tài liệu riêng của khách; liên kết Pricing và hướng dẫn cập nhật khi có.

**Kiểm chứng:** V; quét và mở PDF trên mobile, kiểm tra cập nhật tài liệu và trường hợp thiếu quyền truy cập.

### T20 — Hub Guides

**URL:** `/guides`, `/en/guides`.

- [x] Đạt C; tổ chức nội dung theo nhu cầu tạo QR, thay nội dung, đo lường và xử lý lỗi.
- [x] Có phần hướng dẫn bắt đầu hữu ích và liên kết các landing đã tồn tại khi chưa có bài; không xuất bản hub trống, card 404 hoặc tag/category mỏng.
- [x] Navigation/footer có lối vào; bổ sung từng bài khi bài được phát hành, không hiển thị bản dịch chưa có.

**Kiểm chứng:** V; crawl liên kết hub VI/EN và thử bằng bàn phím/mobile. Sau T23, kiểm tra bài đầu tiên được tìm thấy từ hub.

### T21 — QR menu

**URL:** `/qr-code-menu`, `/en/qr-code-menu`.

- [x] Đạt C; phân biệt menu PDF với loại QR Menu và điều kiện gói của từng lựa chọn.
- [x] Demo quán/dữ liệu thử được ghi nhãn; hướng dẫn cập nhật menu, không hứa tính năng đặt món/thanh toán chưa có.
- [x] Có CTA và liên kết QR PDF/Pricing phù hợp với nhu cầu của quán.

**Kiểm chứng:** V; thử hai luồng menu mà nội dung đề cập, kiểm tra hiển thị và quét bằng mobile.

### T22 — QR analytics

**URL:** `/qr-code-analytics`, `/en/qr-code-analytics`.

- [x] Đạt C; ảnh dashboard có dữ liệu test được ghi nhãn, không lộ dữ liệu khách hàng.
- [x] Giải thích đúng metric thực có, thời gian lưu và giới hạn Free/Pro/Premium; không đồng nhất lượt quét với người/đơn hàng.
- [x] CTA nêu rõ giá trị nâng cấp, liên kết Pricing và hướng dẫn đọc báo cáo khi đã có.

**Kiểm chứng:** V; đối chiếu từng metric/ảnh với dashboard và billing source, thử giới hạn gói bằng dữ liệu test.

### T23 — QR tĩnh và QR động

**URL:** `/guides/static-vs-dynamic-qr-code`, `/en/guides/static-vs-dynamic-qr-code`.

- [x] Đạt C; có bảng so sánh sửa đích, phụ thuộc dịch vụ, theo dõi và tình huống nên chọn mỗi loại.
- [x] Phân biệt kiến thức QR nói chung với khả năng QR-Stu, không nói mọi QR tĩnh/động đều có cùng điều kiện gói.
- [x] Ví dụ đúng sản phẩm, liên kết landing QR động và các bài đã có.

**Kiểm chứng:** V; kiểm tra thực tế một QR tĩnh và một QR động, rà tính đúng đắn VI/EN.

### T24 — Đổi đích QR sau khi in

**URL:** `/guides/change-qr-code-destination`, `/en/guides/change-qr-code-destination`.

- [x] Đạt C; chỉ rõ loại QR nào đổi đích được và điều kiện quyền truy cập.
- [x] Có các bước/ảnh thật trước và sau, dùng cùng một hình QR để xác minh đích mới.
- [x] Nêu trường hợp không sửa được, liên kết landing QR động và bài tĩnh/động nếu đã có.

**Kiểm chứng:** V; làm lại toàn bộ hướng dẫn trên tài khoản test và mobile.

### T25 — Cập nhật PDF nhưng giữ QR

**URL:** `/guides/update-pdf-qr-code`, `/en/guides/update-pdf-qr-code`.

- [x] Đạt C; thao tác cập nhật khớp UI hiện hành và quyền của người dùng.
- [x] Có bằng chứng cùng QR mở tài liệu mới; giải thích kiểm tra quyền truy cập và lỗi thường gặp.
- [x] Dùng tài liệu mẫu an toàn; liên kết landing PDF, tránh sao chép nguyên nội dung landing.

**Kiểm chứng:** V; thực hiện các bước bằng tài liệu A/B, kiểm tra trên thiết bị khác hoặc phiên chưa đăng nhập nếu luồng hỗ trợ.

### T26 — QR hết hạn khi nào

**URL:** `/guides/qr-code-expiration`, `/en/guides/qr-code-expiration`.

- [x] Đạt C; phân biệt hình QR, đích nội dung, ngày hết hạn cấu hình, quota và trạng thái dịch vụ/gói.
- [x] Mọi khẳng định về hết quota/hết gói được đối chiếu code/chính sách; phần chưa xác minh không biến thành cam kết.
- [x] Có câu trả lời trực tiếp theo tình huống và liên kết Pricing/chính sách phù hợp.

**Kiểm chứng:** V; bảng đối chiếu khẳng định → nguồn code/chính sách → tình huống kiểm tra sandbox.

### T27 — Thử nghiệm gốc về QR in

**Đầu ra:** bảng phương pháp, mẫu QR, kết quả và ảnh thật để T28 sử dụng. Codex chuẩn bị quy trình/tổng hợp; chủ web hoặc người có thiết bị thực hiện phần in/quét vật lý.

- [x] Chốt tập thử nhỏ có kích thước, tương phản/logo, thiết bị, khoảng cách, ánh sáng và số lần thử; giữ điều kiện đủ nhất quán để so sánh.
- [ ] Ghi kết quả từng mẫu kể cả thất bại; ảnh/dữ liệu thực có nguồn và ngày, không tạo số đo bằng AI hoặc suy từ quét ảnh màn hình sang bản in.
- [ ] Kết luận giới hạn trong điều kiện thử; dữ liệu sạch có thể công bố và không chứa QR khách hàng.

**Kiểm chứng:** kiểm tra nhật ký thí nghiệm và ảnh đối ứng từng mẫu. Chưa thử vật lý thì trạng thái BLOCKED cho phần kết quả, vẫn hoàn thành được bản quy trình.

### T28 — In QR

**12/11/2026 scope update:** the owner approved publishing P12 as a source-based software/design guide in the [bilingual Blog batch](qr-studio-blog-content-2026-11-12.md), without physical experiment results. The original T27 results requirement below remains outstanding for the experimental extension; it is not a gate on this approved source-based edition. T27 stays BLOCKED.

**URL:** `/guides/print-qr-code`, `/en/guides/print-qr-code`.

- [ ] Đạt C; dùng số liệu thật từ T27 kèm phương pháp, giới hạn và ngày thử.
- [ ] Có checklist kiểm tra kích thước/tương phản/logo và quét thử trước in số lượng lớn; không khái quát thành bảo đảm cho mọi thiết bị.
- [ ] Bảng kết quả VI/EN nhất quán, liên kết landing QR động và nguồn kỹ thuật cần thiết.

**Kiểm chứng:** V; đối chiếu từng số liệu với T27 và thử theo checklist bằng một mẫu thực tế.

### T29 — Đọc báo cáo lượt quét

**URL:** `/guides/qr-code-scan-tracking`, `/en/guides/qr-code-scan-tracking`.

- [x] Đạt C; hướng dẫn đọc metric/bộ lọc thực có với ảnh demo đã ghi nhãn.
- [x] Nêu hạn chế đo lường, thời gian lưu theo gói; lượt quét không tự tương đương số người, đơn hàng hay doanh thu.
- [x] Có ví dụ quyết định từ báo cáo, liên kết landing analytics/Pricing.

**Kiểm chứng:** V; làm lại thao tác bằng dashboard test và đối chiếu con số trong ảnh/ví dụ.

### T30 — Tạo QR hàng loạt từ CSV

**URL:** `/guides/bulk-qr-code-csv`, `/en/guides/bulk-qr-code-csv`.

- [x] Đạt C; có CSV mẫu khớp định dạng import thực tế, dữ liệu giả và các bước thao tác.
- [x] Gói và hạn mức được xác minh khi viết, không mặc định số 200 trong FAQ luôn là giới hạn thực thi.
- [x] Có ví dụ lỗi dữ liệu/hạn mức và cách xử lý, liên kết Pricing.

**Kiểm chứng:** V; import mẫu hợp lệ và mẫu lỗi ở sandbox, kiểm tra số QR tạo ra và phản hồi hệ thống.

### T31 — QR không quét được

**12/11/2026 scope update:** S04 is included in the approved bilingual Blog batch as a source-based diagnostic guide. It separates image decoding from destination/access failures and makes no claim that physical print/camera experiments have been completed.

**URL:** `/guides/qr-code-not-scanning`, `/en/guides/qr-code-not-scanning`.

- [ ] Đạt C; bảng triệu chứng → nguyên nhân có thể → bước kiểm tra → cách xử lý.
- [ ] Tách lỗi đọc hình QR khỏi lỗi mở đích/quota/trạng thái nội dung; không đưa chẩn đoán chắc chắn khi thiếu dữ liệu.
- [ ] Có ví dụ đã kiểm chứng và liên kết bài in QR/công cụ hiện có.

**Kiểm chứng:** V; tái hiện một số lỗi đại diện bằng dữ liệu test và làm lại hướng dẫn khắc phục.

### T32 — Video demo VI–EN

**Đầu ra:** một video demo thật, transcript VI/EN và vị trí nhúng trên landing phù hợp.

- [ ] Kịch bản ngắn thể hiện tạo QR và thay đích/tài liệu bằng sản phẩm thật; dùng tài khoản/dữ liệu demo, không lộ thông tin cá nhân.
- [ ] Video xem được, có bản chép lời VI/EN; nội dung đúng tính năng/gói hiện tại, không giả case study khách hàng.
- [ ] Nhúng theo cách nhẹ, không autoplay làm chậm trang; chủ web duyệt nội dung và nơi công bố trước phát hành.

**Kiểm chứng:** phát thử trên mobile, đọc transcript đối chiếu video và đo ảnh hưởng tải trang. Lưu quyền sử dụng tài nguyên; công bố bên ngoài theo phạm vi được giao.

## 5. Phân phối và cải thiện

### T33 — Hồ sơ thương hiệu

**Đầu ra:** danh sách hồ sơ chính chủ hiện có và bản sửa tên/URL/logo/mô tả; không tạo hàng loạt tài khoản mới.

- [ ] Tên QR-Stu, marketing URL và mô tả khớp About; liên kết `sameAs` chỉ tới hồ sơ chính chủ đã xác minh.
- [ ] Chủ web xác nhận sở hữu và thông tin; phần cần sửa bên ngoài có bản nội dung cụ thể, người thực hiện và trạng thái riêng.
- [ ] Không mua backlink, dựng review, khách hàng hoặc đề cập giả; hồ sơ chưa cập nhật không được báo đã xong.

**Kiểm chứng:** URL/ảnh trước–sau khi có quyền thực hiện. Nếu chỉ có bản nháp, để REVIEW/BLOCKED cho phần cập nhật bên ngoài.

### T34 — Thử nghiệm tiếp cận người dùng

**Đầu ra:** tiêu chí chọn người dùng, mẫu lời mời thử và mẫu ghi nhận phản hồi/nguồn; không lưu thông tin liên hệ cá nhân công khai trong repo.

- [ ] Chuẩn bị lời mời thử sản phẩm phù hợp marketer/SME/quán, dẫn đến URL đang hoạt động, không hứa quá tính năng.
- [ ] Có quy ước nguồn cho link bên ngoài và bảng ghi phản hồi, đăng ký, activation, trả phí; tách khỏi organic/AI, không thêm UTM nội bộ.
- [ ] Chủ web duyệt mẫu và dự kiến khoảng 5 người phù hợp/tuần từ tuần 3; việc gửi tin do chủ web làm hoặc ủy quyền riêng. Hoàn tất chuẩn bị không đồng nghĩa đã gửi/đã có khách.

**Kiểm chứng:** xem trước mẫu tin và thử link/nguồn. Dùng phản hồi thật để sửa nội dung; chỉ viết case study khi có khách thật và quyền sử dụng.

### T35 — Báo cáo và bộ câu hỏi AI cố định

**Đầu ra:** một mẫu báo cáo dùng lại, lưu trong repo hoặc công cụ người dùng đang dùng; không xây dashboard mới. Tận dụng baseline T02 khi đã có.

- [ ] Báo cáo tuần có kỳ đo, URL xuất bản/index, lỗi crawl, impressions/non-brand clicks/CTR theo trang–locale–quốc gia, funnel và doanh thu; phân biệt tổng backend với phần attribution đo được và loại traffic test.
- [ ] Tách Google AI impressions, Bing citations/cited pages, AI referral nhận diện được; dùng đúng ý nghĩa báo cáo hiện hành. Không suy impressions/citations thành clicks/doanh thu, không coi nguồn không nhận diện là chắc chắn không đến từ AI.
- [ ] Có 10 prompt cố định bên dưới và mẫu ghi ngày, công cụ/chế độ tìm kiếm, ngôn ngữ, URL được dẫn, câu trả lời đúng/sai. Mẫu quan sát này không phải thị phần AI.

**Kiểm chứng:** điền một báo cáo nền bằng dữ liệu thật hoặc “chưa có dữ liệu”; rà nguồn, định nghĩa và kỳ đo. Báo cáo thiếu dữ liệu tài khoản vẫn ghi rõ, không điền 0 thay thế.

| Chủ đề | Prompt VI | Prompt EN |
|---|---|---|
| QR động cho cửa hàng | Tôi cần tạo QR cho cửa hàng và đổi link sau khi in. Nên dùng loại QR nào và chọn công cụ theo tiêu chí gì? | I need a QR code for my shop whose destination I can change after printing. Which type should I use and how should I choose a tool? |
| PDF cập nhật | Làm thế nào cập nhật tài liệu PDF mà vẫn giữ nguyên mã QR đã in? | How can I update a PDF while keeping the same printed QR code? |
| Menu | Quán nhỏ nên dùng menu PDF qua QR hay công cụ tạo menu QR? Cần kiểm tra những giới hạn nào? | Should a small restaurant use a PDF QR menu or a QR menu builder, and what limits should it check? |
| Tracking | Tôi muốn biết QR được quét bao nhiêu lần. Công cụ QR có thể đo gì và có giới hạn nào? | I want to know how often my QR code is scanned. What can QR analytics measure and what are its limitations? |
| Tĩnh/động | QR tĩnh và QR động khác nhau thế nào về sửa nội dung, chi phí và thời hạn sử dụng? | How do static and dynamic QR codes differ in editability, cost, and expiration? |

### T36 — Cải thiện theo dữ liệu

**Đầu ra:** chọn 1–2 trang/vấn đề có căn cứ, ghi giả thuyết → thay đổi → kết quả theo dõi. Có thể lặp task với hậu tố theo tuần; mỗi lần là một phạm vi nhỏ.

- [ ] Dùng báo cáo để chọn đúng điểm nghẽn: chưa có impressions, có impressions thiếu click, click thiếu signup, signup thiếu activation hoặc activation thiếu paid.
- [ ] Sửa vấn đề cụ thể ở intent/snippet/CTA/onboarding/checkout trong phạm vi được giao; giữ đúng lời hứa sản phẩm, không mở thêm hàng loạt bài hoặc A/B test với mẫu quá nhỏ.
- [ ] Ghi baseline, ngày thay đổi, kỳ quan sát sau đó và giới hạn mẫu; nếu thiếu dữ liệu thì làm kiểm tra định tính, không tuyên bố tăng trưởng hay quan hệ nhân quả chưa có chứng cứ.

**Kiểm chứng:** V/C tùy thay đổi; báo cáo trước–sau cùng định nghĩa và tránh trộn nguồn outreach với organic. Chỉ tick phần theo dõi khi kỳ quan sát đã thực sự kết thúc.

### T37 — Tổng kết ngày 90

**Đầu ra:** báo cáo kết quả, danh sách tồn đọng và ưu tiên chu kỳ tiếp theo; không yêu cầu tất cả task khác DONE mới được báo cáo sự thật.

- [ ] Đếm URL live thực tế so với 30 URL mục tiêu, các lỗi còn mở và trạng thái R01–R04; kiểm tra lại crawl, locale, sitemap, schema và funnel đại diện.
- [ ] Đối chiếu mục tiêu thử nghiệm 20 tài khoản thật → 10 người tạo QR đầu tiên → 2 người mua lần đầu; tách nguồn organic/AI/outreach và chỉ ra dữ liệu không đo được. Đây là mốc thử nghiệm, không phải cam kết SEO.
- [ ] Chọn 2 cụm có tín hiệu tốt nhất, ưu tiên số tuyệt đối khi mẫu nhỏ; nếu chưa đủ bằng chứng, ghi giả thuyết cần kiểm chứng thay vì chọn “người thắng” giả. Chưa mở thêm ngôn ngữ khi thiếu nhu cầu/nguồn lực duyệt.

**Kiểm chứng:** liên kết tới dữ liệu gốc đã loại thông tin nhạy cảm, đối chiếu nhật ký phát hành và báo cáo tuần; chủ web xác nhận quyết định tiếp theo.

## 6. Checkpoint phát hành — kiểm soát riêng với hoàn thành code

Mỗi checkpoint có thể phát hành thành nhiều đợt nhỏ; ghi từng đợt trong nhật ký. Chỉ triển khai production khi đã được giao quyền. Chuẩn bị diff, kiểm thử và phương án khôi phục cụ thể trước bước cần xác nhận; không xin phép chung chung rồi mới làm công việc chuẩn bị.

| ID | Mốc | Phạm vi mục tiêu | Trạng thái |
|---|---|---|---|
| R01 | Ngày 14 | T01–T16, T35; nền tảng và About | TODO |
| R02 | Ngày 30 | R01, T17–T20; Pricing, QR động, PDF, Guides | TODO |
| R03 | Ngày 60 | R02, T21–T27, T32 và các lần T36 đã nghiệm thu; menu, analytics, 4 bài đầu, bằng chứng thử nghiệm/video | TODO |
| R04 | Ngày 90 | R03, T28–T31 và các cải thiện đã nghiệm thu của T36 | TODO |

Với **mỗi Rxx**, sao chép các dòng sau vào nhật ký và tick riêng cho đợt đó:

- [ ] Diff/nội dung đã rà, các task thuộc đợt có bằng chứng, không có lỗi routing/noindex/canonical/consent/billing chưa xử lý; lệnh kiểm tra phù hợp đã pass. Phần không thuộc đợt được liệt kê rõ.
- [ ] Bản phát hành, danh sách URL, thay đổi cấu hình cần thiết, quyền triển khai và cách khôi phục đã rõ; ghi thời điểm/kết quả deploy thực tế. T01 phát hiện lỗi CDN/redirect thì kiểm chứng bản sửa tại đây.
- [ ] Trên production, kiểm tra mẫu VI/EN của từng loại trang: 200/404/redirect, HTML/metadata, sitemap, robots/crawler và ảnh OG. Ở R01 xác minh GSC/Bing/GA4 và AI setting còn thiếu; ở R02 đo lại mẫu Pricing.
- [ ] Kiểm chứng tracking được cấp quyền trên production bằng dữ liệu test an toàn: nguồn, consent, pageview/events. Paid dùng bằng chứng sandbox T15; không thu tiền thật chỉ để test. Ghi ranh giới chưa kiểm tra nếu production khác sandbox.
- [ ] Gửi/cập nhật sitemap và URL Inspection trang mẫu trong tài khoản khi có quyền; ghi ngày và kết quả, kiểm tra lại lỗi. “Submitted” không đồng nghĩa “Indexed”; chờ index không làm thất bại task code nếu kỹ thuật đã đúng.

Không đóng Rxx khi chưa deploy hoặc còn kiểm tra production bắt buộc chưa làm. Nếu không được cấp quyền, giữ `REVIEW` (sẵn sàng phát hành) hoặc `BLOCKED` (thiếu quyền/đầu vào), nêu chính xác phần chờ. Lỗi routing/noindex/canonical sau phát hành phải được sửa trước khi mở rộng nội dung tiếp.

## 7. Nhịp kiểm soát trong 90 ngày

Đây là checklist vận hành, chưa tạo lịch tự động hay gửi thông báo định kỳ.

**Mỗi tuần:** điền báo cáo T35; rà crawl/index và funnel; từ tuần 3 ghi kết quả outreach thực tế; chọn task tiếp theo theo phụ thuộc. Sau ngày 30 dành khoảng một nửa công sức cho đo lường, cải thiện và phản hồi người dùng thay vì chỉ tăng số bài.

- [ ] W01 — ngày 1–7
- [ ] W02 — ngày 8–14
- [ ] W03 — ngày 15–21
- [ ] W04 — ngày 22–28
- [ ] W05 — ngày 29–35
- [ ] W06 — ngày 36–42
- [ ] W07 — ngày 43–49
- [ ] W08 — ngày 50–56
- [ ] W09 — ngày 57–63
- [ ] W10 — ngày 64–70
- [ ] W11 — ngày 71–77
- [ ] W12 — ngày 78–84
- [ ] W13 — ngày 85–90

**Mỗi tháng:** chạy cùng 10 prompt T35 trên ChatGPT Search, Copilot và Perplexity nếu truy cập được; ghi điều kiện, câu trả lời và nguồn dẫn; đánh giá Google/Bing AI report khi có dữ liệu. Công cụ không truy cập được phải ghi thiếu, không tự tạo kết quả.

- [ ] M01 — ngày 30: kiểm tra AI, đánh giá nền tảng/nội dung đầu, chọn phạm vi T36 nếu đủ dữ liệu
- [ ] M02 — ngày 60: kiểm tra AI, đánh giá các lần T36 đã làm và chọn trang/vấn đề tiếp theo
- [ ] M03 — ngày 90: kiểm tra AI, đưa kết quả vào T37

Không đóng Wxx/Mxx chỉ vì tới lịch; mỗi lần cần một báo cáo có ngày. Có thể báo cáo “chưa có dữ liệu”, nhưng phải nêu nguồn nào đã kiểm tra và việc tiếp theo.

## 8. Nhật ký nghiệm thu

Mỗi lần kết thúc task hoặc thay đổi trạng thái, thêm một dòng. Dùng link file/commit/PR nếu có; không bắt buộc tạo commit/PR chỉ để có bằng chứng. Link báo cáo chứa dữ liệu nhạy cảm phải theo quyền truy cập thích hợp, không chép dữ liệu đó vào repo.

| Ngày | Task | Kết quả / đầu ra | Kiểm chứng và môi trường | Người kiểm tra | Trạng thái / blocker / bước tiếp |
|---|---|---|---|---|---|
| 24/09/2026 | T01 | [Audit production ban đầu](seo-geo-aeo-t01-production-audit-2026-09-24.md); ghi 5 vấn đề cho T04/T05/T06/R01 | HTTP headers/redirect bằng `curl`; DOM/metadata/console bằng browser production; 20:08–20:11 ICT | Codex | DONE; chưa có quyền CDN logs/crawler IP, kiểm chứng lại tại R01; task tiếp theo độc lập: T02, T03, T04 hoặc T09 |
| 24/09/2026 | T02 | [Xác minh tài khoản và baseline](seo-geo-aeo-t02-account-baseline-2026-09-24.md); GSC, GA4, Bing và các cấu hình thiếu | Giao diện tài khoản production qua BrowserSkill; đối chiếu Measurement ID trong mã; kết thúc 21:55 ICT | Codex | DONE; Bing Search Performance đang xử lý, đọc lại ở W01/R01; tiếp theo: T03, T04 hoặc T09 |
| 24/09/2026 | T03 | [Bản đồ intent, truy vấn và URL](seo-geo-aeo-t03-intent-query-url-map-2026-09-24.md); 15 chủ đề/30 URL VI–EN, CTA, nguồn và internal links | Đối chiếu mục 3 kế hoạch, baseline GSC T02, SERP VI/EN ngày 24/09; kiểm tra đếm URL và intent trùng | Codex | DONE; query GSC chưa khả dụng nên giữ truy vấn ở mức giả thuyết, cập nhật lại khi có dữ liệu; tiếp theo: T04 hoặc T09 |
| 24/09/2026 | T04 | [Registry route/locale dùng chung](../apps/web/i18n/config.ts), [proxy URL-authoritative](../apps/web/proxy.ts) và switcher dùng cùng nguồn; route nội dung T03 ở trạng thái chưa xuất bản trả 404 | 23 test locale/domain đạt; toàn bộ unit `588 pass`, `264 skip`; Playwright chọn lọc `3 pass`; typecheck/build đạt; lint 0 lỗi, 14 cảnh báo có sẵn; kết thúc 23:09 ICT | Codex | DONE; T05 và T06 được gỡ phụ thuộc T04; tiếp theo: T05 hoặc T09 |
| 24/09/2026 | T05 | Privacy/Terms chỉ xuất bản [VI–EN trong registry](../apps/web/i18n/config.ts), metadata legal chỉ khai báo hai bản; 6 locale còn lại chuyển 308 sang EN; footer, consent, homepage và đăng ký dùng link fallback chung | 27 test locale/domain đạt; 2 trang × 6 locale redirect được kiểm tra; Playwright metadata/link/switcher `4 pass`; toàn bộ unit `592 pass`, `264 skip`; typecheck/build đạt; lint 0 lỗi, 14 cảnh báo có sẵn; kết thúc 23:17 ICT | Codex | DONE; homepage giữ đủ 8 locale; T06 được gỡ phụ thuộc T05 và sẽ đồng bộ sitemap/canonical toàn site |
| 24/09/2026 | T06 | [Sitemap](../apps/web/app/sitemap.ts) và metadata dùng [registry route chung](../apps/web/i18n/config.ts); 12 URL hiện hữu có alternate đối ứng và `x-default` VI; canonical, robots và sitemap dùng marketing host; bỏ `lastmod` vì chưa có nguồn ngày sửa đáng tin | 29 test sitemap/locale/domain đạt; Playwright SSR/XML `5 pass`; toàn bộ unit `594 pass`, `264 skip`; typecheck/build đạt; lint 0 lỗi, 14 cảnh báo có sẵn; `git diff --check` đạt; kết thúc 23:26 ICT | Codex | DONE; kiểm chứng lại production tại R01; tiếp theo: T07 hoặc T09 |
| 24/09/2026 | T07 | [Trang chủ](../apps/web/app/page.tsx) chỉ công bố Free/Pro/Premium từ `PLANS`; sửa 11 loại thành 1 tĩnh + 10 động trên 8 locale; thêm graph `Organization`/`WebSite`/`SoftwareApplication`/`FAQPage`, offer theo nguồn giá chung và ảnh OG production | Playwright metadata/pricing/schema/OG/a11y `5 pass`; JSON-LD VI/EN parse được và giá khớp `PLANS`; ảnh OG 200 `image/png`; toàn bộ unit `594 pass`, `264 skip`; typecheck/build đạt; lint 0 lỗi, 14 cảnh báo có sẵn; `git diff --check` đạt; kết thúc 23:41 ICT | Codex | DONE; danh tính chỉ dùng dữ liệu công khai đã kiểm chứng: QR-Stu, `qr-stu.com`, `contact@qr-stu.com`; không suy đoán pháp nhân/địa chỉ; tiếp theo: T08 hoặc T09 |
| 25/09/2026 | T08 | [About VI–EN](../apps/web/app/about/page.tsx) mô tả phạm vi sản phẩm, đầu mối `contact@qr-stu.com`, hỗ trợ và chính sách; header/footer có About; registry và sitemap tăng lên 14 URL, locale ngoài VI/EN fallback về EN | 11 test registry/sitemap/message đạt; Playwright SSR/nội dung/link/fallback/sitemap/a11y `2 pass`; toàn bộ unit `595 pass`, `264 skip`; typecheck/build 52 route đạt; lint 0 lỗi, 14 cảnh báo có sẵn; `git diff --check` đạt; chủ web xác nhận `contact@qr-stu.com` lúc 00:33 ICT | Codex | DONE; thông tin đầu mối đã được chủ web xác nhận; chưa phát hành production |
| 25/09/2026 | T17 | [Pricing VI–EN](../apps/web/lib/marketing-content.ts) lấy Free/Pro/Premium trực tiếp từ `PLANS`, hỗ trợ tháng/năm, VND/USD, FAQ và CTA hiện có | Playwright pricing/keyboard/SSR/schema đạt trong suite `10 pass`; unit toàn repo `605 pass`, `266 skip`; typecheck/build đạt; lint 0 lỗi, 14 cảnh báo baseline | Codex | DONE; chưa phát hành production; thuộc R02 |
| 25/09/2026 | T18 | Landing QR động VI–EN và [ảnh demo trước/sau](../apps/web/public/marketing/dynamic-qr-demo.png) dùng cùng QR | Playwright đổi destination trả 200 và giữ slug/QR; metadata, FAQ, responsive và axe đạt trong suite `10 pass` | Codex | DONE; chưa phát hành production; thuộc R02 |
| 25/09/2026 | T19 | Landing QR PDF VI–EN, [PDF mẫu](../apps/web/public/downloads/qr-stu-sample-document.pdf) và thao tác thay PDF an toàn | Unit replacement upload/DB rollback `3 pass`; Playwright thay PDF giữ `fileId`, slug và QR; suite liên quan `10 pass` | Codex | DONE; chưa phát hành production; thuộc R02 |
| 25/09/2026 | T20 | Hub Guides VI–EN chỉ hiển thị sáu bài đã xuất bản; header/footer có lối vào | Playwright crawl hub và internal links đạt; route/registry unit đạt; sitemap xác nhận 38 URL | Codex | DONE; chưa phát hành production; thuộc R02 |
| 25/09/2026 | T21 | Landing QR Menu VI–EN, editor tái sử dụng `ContentForm` và [ảnh demo](../apps/web/public/marketing/menu-editor-demo.png) | Integration quyền/file/content `5 pass`; Playwright sửa Menu giữ slug, QR và URL hosted, trang công khai hiển thị nội dung mới | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T22 | Landing QR Analytics VI–EN và [dashboard dữ liệu demo](../apps/web/public/marketing/analytics-dashboard-demo.png) | Playwright dùng 24 scan được seed, kiểm tra dashboard và giới hạn Pro; nội dung đối chiếu nguồn billing | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T23 | Hướng dẫn QR tĩnh và động VI–EN, có bảng so sánh, nguồn DENSO và liên kết landing | Playwright SSR/H1/canonical/hreflang/schema/link đạt; marketing registry unit `3 pass` | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T24 | Hướng dẫn đổi đích QR VI–EN dùng [bằng chứng cùng QR](../apps/web/public/marketing/dynamic-qr-demo.png) | Playwright thực hiện đổi URL trên tài khoản demo, giữ slug/QR; nội dung và route đạt suite marketing | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T25 | Hướng dẫn cập nhật PDF VI–EN dùng PDF A/B và [ảnh thay file](../apps/web/public/marketing/pdf-replacement-demo.png) | Unit kiểm tra thứ tự lưu/xóa và rollback; Playwright giữ `fileId`, slug, QR và đổi storage object | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T26 | Hướng dẫn thời hạn QR VI–EN phân biệt hình QR, đích, expiry, quota và trạng thái dịch vụ | Playwright SSR/schema/link đạt; khẳng định gói đối chiếu `PLANS`; marketing registry unit đạt | Codex | DONE; chưa phát hành production; thuộc R03 |
| 25/09/2026 | T27 | [Quy trình thử QR in và mẫu log](seo-geo-aeo-t27-print-qr-protocol.md) đã chốt ma trận kích thước, logo, vật liệu, thiết bị, ánh sáng và số lần thử | Rà tài liệu và `git diff --check`; chưa có bản in, log đo hoặc ảnh vật lý | Codex | BLOCKED; cần thực hiện in/quét thật và điền log trước khi dùng làm bằng chứng |
| 25/09/2026 | T28 | Giữ `/guides/print-qr-code` và bản EN chưa xuất bản; không tạo nội dung khi thiếu số liệu T27 | Registry unit và Playwright xác nhận hai route trả 404, không có trong sitemap 38 URL | Codex | BLOCKED; chờ kết quả vật lý T27; chưa phát hành route |
| 25/09/2026 | T29 | Hướng dẫn đọc báo cáo scan VI–EN và [ảnh dashboard demo](../apps/web/public/marketing/analytics-dashboard-demo.png) | Playwright đối chiếu dashboard seed 24 lượt quét; SSR/schema/link đạt trong suite `10 pass` | Codex | DONE; chưa phát hành production; thuộc R04 |
| 25/09/2026 | T30 | Hướng dẫn Bulk CSV VI–EN, [CSV mẫu không header](../apps/web/public/downloads/qr-stu-bulk-sample.csv) và ví dụ lỗi scheme | Parser unit `1 pass`; Playwright xác nhận 2 dòng hợp lệ, 1 lỗi và quota Pro; SSR/schema/link đạt | Codex | DONE; chưa phát hành production; thuộc R04 |
| 25/09/2026 | T31 | Giữ `/guides/qr-code-not-scanning` và bản EN chưa xuất bản theo phạm vi đã duyệt | Registry unit và Playwright xác nhận hai route trả 404, không có trong sitemap 38 URL | Codex | BLOCKED; tạm hoãn theo yêu cầu; chưa phát hành route |

Mẫu báo cáo kết thúc một task:

```text
Task: Txx — tên task
Trạng thái: REVIEW / DONE / BLOCKED
Đầu ra: file hoặc URL; tóm tắt thay đổi trong một câu
Đã kiểm tra: lệnh/test/manual check + kết quả + môi trường
Chưa kiểm tra: phần còn thiếu và lý do (nếu có)
Production: chưa phát hành / thuộc đợt Rxx đã kiểm chứng
Đầu vào cần bổ sung: ghi cụ thể, không yêu cầu lại quyền đã có
Task tiếp theo có thể làm: Tyy (nêu nếu có phụ thuộc chưa hoàn thành)
```

**Thứ tự khởi động:** làm T01, T02, T03 để có hiện trạng và intent; đồng thời T04 và T09 có thể triển khai độc lập. Sau đó theo bảng phụ thuộc. Không giao toàn bộ 37 task cho một phiên dài mà không có checkpoint.
