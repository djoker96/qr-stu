# QR STUDIO — 12 chủ đề SEO Việt–Anh

Ngày biên soạn: 09/11/2026 (ICT). Độc giả: marketer và doanh nghiệp nhỏ. Đầu ra: 12 chủ đề mới, 24 bản nội dung, giữ 6 bài hướng dẫn trước đó. Ngày 1–12 là thứ tự trong lịch biên tập đã duyệt; các bài được bàn giao cùng đợt để xem trước, không phải lịch đăng tự động.

## Bản đồ nội dung

Trang chủ sở hữu truy vấn thương hiệu `QR STUDIO`, `QR Studio`, `QR-Stu`; About giải thích thương hiệu và tên viết gọn; Pricing sở hữu thông tin giá/gói. Các bài dưới đây sở hữu nhu cầu thao tác. URL VI có dạng `/guides/{slug}`, URL EN là `/en/guides/{slug}`.

| Ngày | Slug | Từ khóa chính VI / EN | Hành động chính |
|---:|---|---|---|
| 1 | `qr-studio-getting-started` | hướng dẫn sử dụng QR STUDIO / getting started with QR STUDIO | Tạo QR website đầu tiên |
| 2 | `qr-code-with-logo` | tạo mã QR có logo / create QR code with logo | Thiết kế QR có logo |
| 3 | `qr-code-campaign-utm` | gắn UTM cho mã QR / QR code UTM parameters | Tạo QR chiến dịch |
| 4 | `qr-code-link-page` | một mã QR nhiều liên kết / one QR code multiple links | Tạo trang liên kết |
| 5 | `qr-code-business-card` | mã QR danh thiếp vCard / vCard business card QR | Tạo hồ sơ BIO & VCard |
| 6 | `qr-code-menu-setup` | tạo và cập nhật menu QR quán cà phê / create and update café QR menu | Xem giải pháp QR Menu |
| 7 | `qr-code-image-gallery` | mã QR bộ sưu tập ảnh / image gallery QR code | Tạo QR Hình ảnh |
| 8 | `qr-code-coupon` | mã QR giảm giá ưu đãi / coupon QR code | Tạo Phiếu giảm giá |
| 9 | `qr-code-app-download` | mã QR tải ứng dụng / app download QR code | Tạo QR Ứng dụng |
| 10 | `qr-code-product-packaging` | mã QR trên bao bì sản phẩm / QR codes on product packaging | Tạo QR động |
| 11 | `qr-code-event-registration` | mã QR đăng ký sự kiện / event registration QR code | Tạo QR dẫn tới form ngoài |
| 12 | `wifi-qr-code` | mã QR Wi-Fi cho khách / guest Wi-Fi QR code | Tạo QR Wi-Fi theo gói |

Tiêu đề SEO, H1, description, mở bài, H2, bước thực hiện, ví dụ, lỗi cần kiểm tra, CTA, nguồn, alt và chú thích ảnh nằm trong `apps/web/lib/qr-studio-guides.ts`. Hai bản được viết riêng theo ngôn ngữ. Hub Guides liên kết đủ 18 bài theo nhóm nhu cầu; bài cũ có liên kết sang nội dung mới phù hợp.

Các cụm truy vấn được đối chiếu tìm kiếm VI–EN ngày 09/11/2026 để nhận diện intent hướng dẫn. Đây là giả thuyết ưu tiên theo sản phẩm, chưa có số liệu volume, keyword difficulty hay thứ hạng tại Việt Nam. Nội dung thao tác dựa trên ứng dụng local, không sao chép bài đối thủ.

## Kiểm chứng sản phẩm và ảnh

- Free hỗ trợ URL, PDF và Danh sách liên kết theo `packages/billing-core/src/plans.ts`; các loại còn lại cần gói hỗ trợ. Bảng giá là nguồn chuẩn cho giá/quota, không chép số giá vào 24 bài.
- Luồng danh thiếp hiện là **BIO & VCard** (`bio`). Bài giữ chủ đề tìm kiếm vCard nhưng dùng đúng tên màn hình và trường nhập thực tế. Không hứa file `.vcf` hoặc đồng bộ danh bạ.
- Trình tạo UTM nằm trong workspace đã đăng nhập. Trang chủ vẫn là điểm bắt đầu tạo QR; không hướng dẫn tìm UTM trong giao diện khách.
- Coupon trình bày ưu đãi; App trình bày link kho; biểu mẫu sự kiện do nhà cung cấp ngoài quản lý. Không hứa áp mã, tự định tuyến kho, cài đặt, phát vé hay check-in.
- Wi-Fi là mã tĩnh: phải thay ảnh khi thông tin mạng thay đổi; không có báo cáo scan từ redirect.
- Bộ ảnh là screenshot thật của ứng dụng local, 1440 × 960, với user/workspace thử riêng trong database `qr_saas_test`, gói Pro. Mỗi locale có ảnh riêng tại `apps/web/public/marketing/guides/{slug}-{locale}.png`.
- Nội dung ảnh dùng example.com, hồ sơ Demo, coupon DEMO20 và mạng Demo Guest. Logo demo dùng favicon của dự án; gallery dùng hình học tạo riêng. Các mẫu vector được xuất PNG trước khi tải lên để ảnh thu nhỏ hiển thị đúng trong demo. Không sử dụng hồ sơ, số liệu hoặc tài liệu khách hàng.

Tái tạo ảnh bằng `apps/web/e2e/qr-studio-guide-assets.spec.ts`: chạy web local với database test và thư mục upload tạm, rồi đặt `CAPTURE_MARKETING_ASSETS=1`, `TEST_DATABASE_URL` trỏ đúng database local và chạy `bun run test:e2e qr-studio-guide-assets.spec.ts` trong `apps/web`. Bài kiểm tra tạo và lưu QR qua giao diện/API thật, sau đó dọn user/workspace/file demo của lần chạy. Mặc định bộ chụp ảnh được bỏ qua; có chặn hostname và tên database để không chạy trên production.

Ảnh chỉ chứng minh thao tác phần mềm. Chưa thử camera điện thoại, lưu danh bạ, router Wi-Fi, liên kết kho trên iOS/Android hoặc in/quét bao bì vật lý. Những bước này được trình bày là việc người triển khai cần thử, không phải kết quả đã đo. Hai bài in QR và xử lý lỗi quét từng bị hoãn vẫn chưa xuất bản.

## Nghiệm thu trước phát hành

- 24 URL mới cùng 24 URL marketing trước đó trả 200; mỗi URL có một H1, title thương hiệu một lần, description riêng, canonical tự tham chiếu và hreflang VI/EN đối ứng.
- `Article` dùng H1 làm headline, tác giả/đơn vị biên tập QR STUDIO và ngày biên soạn thật; `BreadcrumbList` giữ cùng locale. Trang chủ dùng `WebSite.name = QR STUDIO`, `alternateName = QR-Stu`.
- Sitemap có 62 URL công khai sau bổ sung 24 URL; không đưa các trang ứng dụng và hai bài đang hoãn vào sitemap.
- Kiểm tra ảnh, liên kết, bố cục mobile, bàn phím và accessibility bằng bộ marketing hiện có. Chạy unit test nội dung/sitemap/locale, typecheck, lint và build.
- Người phụ trách sản phẩm xem bản local VI–EN trước phát hành. Việc hoàn thành code không đồng nghĩa đã deploy hoặc Google đã index.

Kết quả local ngày 09/11/2026:

| Kiểm tra | Kết quả |
|---|---|
| Unit nội dung, sitemap và locale | 14 pass |
| Chụp ảnh và lưu QR qua giao diện/API thật | 24 pass; chụp lại 4 ảnh upload dưới dạng PNG và xác nhận thumbnail đã tải đầy đủ, 4 pass |
| Marketing và homepage trên production build local | 25 pass; bao gồm 24 bài mới, metadata, schema, ảnh, liên kết, 320 px, bàn phím và axe |
| Typecheck và production build | Pass |
| Lint các file thay đổi | Pass, không có cảnh báo |
| Lint toàn apps/web | 0 lỗi; 14 cảnh báo có sẵn ngoài phạm vi thay đổi |
| Kiểm tra diff và hình ảnh | Không có lỗi whitespace; đã xem ảnh thao tác mẫu và bản bài viết desktop/mobile |

Lệnh kiểm tra: `bun test --isolate apps/web/lib/marketing-content.test.ts apps/web/app/sitemap.test.ts apps/web/i18n/config.test.ts` ở root; `bun run typecheck`, `bun run lint`, `bun run build`, `bun run test:e2e marketing-content.spec.ts home-qr-wizard.spec.ts` trong `apps/web`. Build/chạy local dùng database test; không thực hiện migration, deploy hoặc gửi sitemap tới tài khoản tìm kiếm.

Trong lần chuẩn bị phát hành, CI qua unit/build và cả hai nhóm E2E nhưng bị chặn bởi 15 cảnh báo dependency đã công bố sau bản phát hành trước. Đã vá Next.js/eslint-config-next 16.4.1, sharp 0.35.5, source-map-js 1.2.2, undici 7.30.1, zod 4.6.6 và minimatch 11.0.1 chỉ trong typescript-estree. Bun 1.4.4 được đồng bộ ở packageManager, CI và Docker để áp dụng override có phạm vi, giữ nguyên minimatch 3 của các consumer cũ. Audit local sau cập nhật: không còn cảnh báo trong 701 package. Không bỏ qua gate bảo mật; release vẫn cần CI xanh cho SHA trên main.

## Baseline và theo dõi sau phát hành

Baseline tài khoản mới chưa được truy cập trong đợt này. Số liệu ngày 24/09/2026 trong tài liệu T02 là lịch sử, không dùng làm số liệu hiện tại. Ghi `chưa có dữ liệu` khi chưa lấy được, không điền 0 hoặc tự suy ra tăng trưởng.

| Mốc | Việc cần ghi nhận | Trạng thái |
|---|---|---|
| Trước phát hành (D0) | Ngày phát hành thật, khoảng 28 ngày GSC trước đó; impressions, clicks, CTR, trang đích, ngôn ngữ, quốc gia; baseline organic GA4 và chuyển đổi đo được | Chờ dữ liệu tài khoản và ngày phát hành |
| D1–D7 | Kiểm tra URL Inspection cho mẫu VI–EN, sitemap, index và lỗi crawl; ghi URL nào chưa được index | Thực hiện sau phát hành |
| D30 | So sánh bài và query có impressions; xem CTR, organic landing pages, đăng ký và tạo QR đầu tiên trong phần đo được | Thực hiện sau phát hành |
| D60 | Cập nhật title/mở bài khi có impressions ít clicks; cập nhật hướng dẫn/CTA khi có truy cập nhưng ít bắt đầu tạo QR | Thực hiện sau phát hành |
| D90 | Tổng kết 12 chủ đề theo ngôn ngữ, traffic và activation; quyết định ưu tiên đợt nội dung tiếp theo | Thực hiện sau phát hành |

Tách truy vấn thương hiệu (`QR STUDIO`, `QRStudio`, `QR-Stu`, `qr-stu.com`) với truy vấn nhu cầu. Theo dõi `sign_up` khi đăng ký thành công và `qr_created` khi lưu QR thành công bằng tracking hiện có; kiểm tra consent và nguồn xuyên subdomain trước khi diễn giải chuyển đổi. Không gắn UTM vào liên kết nội bộ của các bài. Backend là nguồn đối chiếu số tài khoản/mã thật, GA4 phản ánh phần traffic đo được.

## Nguồn biên tập

- [Google: tên website và alternateName](https://developers.google.com/search/docs/appearance/site-names).
- [Google: nội dung hữu ích cho người đọc](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).
- [Google Analytics: URL và tham số chiến dịch](https://support.google.com/analytics/answer/10917952).
- [DENSO WAVE: tạo mã QR](https://www.qrcode.com/en/howto/generate.html/1000).
- [ZXing: định dạng Wi-Fi QR](https://github.com/zxing/zxing/wiki/Barcode-Contents#wi-fi-network-config-android-ios-11).
