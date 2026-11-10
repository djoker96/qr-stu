# QR STUDIO — đợt nội dung Việt Nam, 10/11/2026

Phạm vi đã duyệt: viết và phát hành chung 6 bài tiếng Việt, 3 bản Anh, ảnh thao tác và cập nhật các trang P1/P2. Độc giả ưu tiên là marketer, chủ cửa hàng và doanh nghiệp nhỏ tại Việt Nam. Mục tiêu là đăng ký và tạo QR đầu tiên. Các mốc 7/30/60/90 ngày là đo lường sau phát hành.

## Bản đồ từ khóa và trang phụ trách

| Cụm từ khóa chính | Slug sau `/guides/` | Bản dịch |
|---|---|---|
| tạo mã QR cho file/thư mục Google Drive | `google-drive-qr-code` | VI, EN |
| tạo mã QR Google Form khảo sát khách hàng | `google-forms-qr-code` | VI, EN |
| tạo mã QR đánh giá Google cho cửa hàng | `google-review-qr-code` | VI |
| mã QR Zalo OA, theo dõi lượt quét tại quầy | `zalo-oa-qr-code` | VI |
| mã QR chỉ đường Google Maps đúng chi nhánh | `google-maps-location-qr-code` | VI |
| tạo mã QR có mật khẩu dẫn tới tài liệu | `password-protected-qr-code` | VI, EN |

Bản Anh có tiền tố `/en`. Ưu tiên dựa vào mức phù hợp sản phẩm, nhu cầu triển khai và thị trường đã chọn; chưa có số volume hoặc keyword difficulty được xác minh. Thương hiệu QR STUDIO thuộc trang chủ, giới thiệu thương hiệu thuộc About, gói thuộc Pricing. Các bài thao tác giữ intent riêng, không dùng các bài mới để tranh truy vấn thương hiệu.

Nội dung đầy đủ, SEO title, description, H1, H2, nguồn, CTA, alt và chú thích nằm trong `apps/web/lib/business-qr-guides.ts`. Mở bài trả lời trực tiếp, tiếp theo giải thích chuẩn bị, thao tác, kiểm tra kết quả và lỗi thường gặp. Không thêm FAQ schema chỉ để kỳ vọng được trích dẫn bởi AI.

## Tích hợp

- VI bắt buộc, EN tùy chọn trong kiểu nội dung. Registry, hub, sitemap, hreflang và bộ chọn ngôn ngữ theo đúng các bản đã xuất bản.
- Hub VI có 24 chủ đề, EN có 21; tổng 45 URL bài Guides và 71 URL sitemap. Ba URL EN của Reviews, Zalo OA và Maps trả 404; không fallback sang bản khác.
- Giữ template và schema Article/BreadcrumbList hiện có, canonical riêng, hreflang đối ứng cho ba cặp VI–EN. Bài chỉ có VI khai báo VI và x-default, không khai báo EN.
- Trang chủ/About có tên QR STUDIO và lối đọc Drive/Forms. Trang QR động, PDF, Analytics và Pricing giải thích lựa chọn công cụ, quyền nguồn và giới hạn gói.
- Bổ sung câu trả lời và liên kết ở bài thay PDF, đổi đích, hết hạn, tĩnh/động, báo cáo quét, Bulk CSV, menu và UTM. Không viết lại các bài giữ nguyên intent.
- Ngày biên soạn/phát hành dự kiến 10/11/2026 (ICT); ngày của bài cũ chỉ cập nhật khi có thay đổi nội dung. Release phải dùng ngày phát hành thực tế nếu lịch thay đổi.

## Nguồn và kiểm chứng

- [Drive: chia sẻ file và quyền](https://support.google.com/drive/answer/2494822?hl=vi).
- [Forms: xuất bản và chia sẻ cho người trả lời](https://support.google.com/docs/answer/2839588?hl=vi).
- [Business Profile: link và QR mời đánh giá](https://support.google.com/business/answer/16816815?hl=vi).
- [Maps: chính sách nội dung](https://support.google.com/contributionpolicy/answer/7400114?hl=vi).
- [Zalo OA: mã QR và đường dẫn Official Account](https://oa.zalo.me/home/resources/library/5-cong-cu-giup-tang-nguoi-quan-tam-cho-zalo-oa_4732330345424569014).
- [Maps: chia sẻ địa điểm và đường đi](https://support.google.com/maps/answer/144361?hl=vi).

Cấu hình sản phẩm đối chiếu `packages/billing-core/src/plans.ts`, trình tạo QR và Worker chuyển hướng. Các liên kết ngoài dùng loại Website; Free hỗ trợ loại này trong hạn mức. Mật khẩu kiểm tra trên đường dẫn QR động, không thay đổi quyền của URL tài liệu nguồn. Số lượt quét, câu trả lời Forms, đánh giá Google và lượt Quan tâm Zalo được trình bày riêng theo hệ thống cung cấp dữ liệu.

Chín screenshot 1440×960 từ ứng dụng local dùng workspace thử Pro và dữ liệu tổng hợp. DEMO_FOLDER, DEMO_FORM, DEMO_PLACE_ID, DEMO_OA_ID là placeholder có ghi rõ trong chú thích; bản Maps dùng địa điểm công khai làm ví dụ, bản mật khẩu dùng PDF mẫu của dự án và che giá trị nhập. Không có tài liệu hoặc dữ liệu khách hàng trong ảnh.

Tạo lại riêng chín ảnh bằng bộ chụp có sẵn:

```sh
CAPTURE_MARKETING_ASSETS=1 bun run --filter '@qr/web' test:e2e \
  e2e/qr-studio-guide-assets.spec.ts --grep 'capture (google-|zalo-|password-)'
```

Chỉ dùng local `qr_saas_test`, `TEST_DATABASE_URL`, thư mục upload tạm và `NODE_ENV=test` giống CI. Guard từ chối host/database khác. Fixture tự dọn user, workspace và file của lần chạy.

## Nghiệm thu local

| Kiểm tra | Bằng chứng ngày 10/11/2026 |
|---|---|
| Nội dung, locale, sitemap và Worker mật khẩu | 35 test qua; QR chưa có mật khẩu đúng trả 401, đúng mật khẩu mới redirect |
| Chụp ảnh và lưu mã qua UI/API thật | 9/9 test qua; đã xem trực quan toàn bộ ảnh |
| Marketing và homepage trên production build | 26/26 test qua: 57 URL marketing, 71 URL sitemap, metadata, schema, ảnh, liên kết, 404, mobile, bàn phím, axe |
| Toàn bộ unit/integration hiện có | 903 qua, 3 bỏ qua theo điều kiện môi trường, 0 lỗi |
| Typecheck, lint, production build | Qua; lint có 14 cảnh báo cũ, 0 lỗi |
| Dependency audit | Không có lỗ hổng được báo trong 701 package |
| Drive thực tế | Tài liệu mới chỉ chứa dữ liệu demo: anonymous export mở đúng nội dung khi Anyone with link; sau khôi phục Restricted, anonymous export trả 401 |
| Forms thực tế | Tạo form demo riêng, lấy link `/viewform`, gửi một phản hồi tổng hợp; hiện thông báo đã ghi nhận, tab Responses có 1 phản hồi; không thu email vào phản hồi. Đã đóng nhận phản hồi sau thử nghiệm |
| Maps thực tế | URL demo mở đúng Hanoi Opera House / Nhà hát Lớn Hà Nội, địa chỉ 1 Tràng Tiền trên Maps; không dùng tìm kiếm chung theo tên chuỗi làm link chi nhánh |

Đã xem bản bài viết desktop/mobile. Các bài kiểm tra giao diện dùng Chrome và viewport mobile; chưa chứng nhận quét camera/in vật lý hoặc app Zalo/Maps trên điện thoại thật. Không gửi đánh giá Google, không bấm Quan tâm và không gửi tin nhắn cho OA để tạo bằng chứng. Kiểm chứng link Maps và kiểm tra production được ghi cùng kết quả release; không suy ra người đã tới cửa hàng từ số lượt quét.

## Baseline trước đợt phát hành

Dữ liệu GSC được đọc ngày **09/11/2026**, kỳ 28 ngày **11/10–07/11/2026** (chưa bao gồm đợt này):

| Chỉ số | Giá trị quan sát |
|---|---:|
| Impressions | 35 |
| Clicks | 5 |
| CTR | 14,3% |
| Average position | 7,6 |
| Việt Nam | 17 impressions, toàn bộ 5 clicks |
| Trang chủ | 7 impressions, 2 clicks |
| Analytics | 5 impressions, 1 click |
| Pricing | 5 impressions, 1 click |
| QR động | 4 impressions, 1 click |

Chỉ thấy ba truy vấn trong bảng query, đều chưa có click; không gán năm click cho các truy vấn bị ẩn. Năm impressions của bề mặt AI trong cùng kỳ nằm trong tổng, không cộng thêm. Đây là mẫu nhỏ và dữ liệu tài khoản, không phải volume thị trường hoặc bằng chứng hiệu quả của bài mới.

Sitemap GSC lúc đọc có lần đọc cuối 06/11 và 38 URL; production ngày 09/11 đã có 62 URL. Báo cáo index cập nhật 06/11 có 37 indexed/29 not indexed trên toàn property; không gán các con số này riêng cho nội dung marketing. Chưa xác minh organic sign-up/first-QR trong GA4: code hiện có khởi tạo analytics theo consent, không dùng tên event dự kiến như bằng chứng rằng funnel đã đo đầy đủ.

## Release và đo sau phát hành

Một PR cho toàn bộ thay đổi. Chỉ release SHA main có CI push thành công, qua workflow production hiện có với token GHCR ngắn hạn. Ghi image digest và Worker version trước rollout; không sửa hạ tầng hoặc schema cho đợt nội dung này.

Mốc rollback trước phát hành được đọc từ VPS: image `sha-145a837ccfdf0f3a71025ceacd3adc05a917d4f2`, digest `sha256:633267a10e69ce2ae69b4a0e39ab83b635321726fe85aba5cfd0735f4a43edec`. Worker từ release trước: `5904f83f-3ad6-4928-8db9-3117ab635fe3`; đối chiếu lại trước rollout. Đĩa VPS còn 4,4 GiB ở preflight; giữ image rollback và dữ liệu các dịch vụ khác.

Sau rollout kiểm tra chín URL mới và toàn bộ 45 URL Guides, ảnh, H1/title/description/canonical/hreflang/schema, ba EN 404, hai hub, sitemap 71 URL, static assets và health. URL công khai trả 200 không đồng nghĩa Google đã index.

| Mốc từ ngày phát hành | Việc đo |
|---|---|
| D0 | Ghi SHA, Actions release, Worker version, kết quả kiểm tra production và inventory URL; giữ baseline GSC có ngày/kỳ ở trên |
| D7 | URL Inspection mẫu VI/EN, sitemap và lỗi index/crawl; dùng dữ liệu đã cập nhật qua ngày phát hành |
| D30 | Impressions/clicks/CTR theo trang, ngôn ngữ; tách brand và nhu cầu; đối chiếu phần organic activation đã đo được |
| D60 | Sửa title/mở bài khi có impressions nhưng ít clicks; sửa hướng dẫn/CTA khi có truy cập nhưng ít bắt đầu tạo QR |
| D90 | Tổng kết chủ đề, ngôn ngữ và chuyển đổi trong phần đo được; quyết định cập nhật hoặc mở rộng |

Không chờ các mốc đo này để xuất bản. Không cam kết thời gian index, thứ hạng hoặc tăng trưởng từ một đợt deploy.
