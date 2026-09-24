# T02 — Xác minh tài khoản và số liệu nền

Ngày kiểm tra: 24/09/2026, kết thúc 21:55 ICT (UTC+7).

Phạm vi: kiểm tra đọc trên Google Search Console, Google Analytics 4 và Bing Webmaster Tools bằng các tài khoản đang đăng nhập; không thay đổi thiết lập, không gửi lại sitemap và không liên kết tài khoản. Báo cáo không lưu email, cookie, token hoặc credentials.

## Kết luận

Ba tài sản của `qr-stu.com` đều truy cập được. GSC và Bing đã nhận sitemap với 3 URL. Measurement ID trong ứng dụng khớp stream GA4 đang nhận dữ liệu. Baseline hiện rất nhỏ: GSC có 2 click/3 impression, GA4 có 2 active users/17 events/0 key events, còn Bing Search Performance đang xử lý dữ liệu.

T02 hoàn tất ở mức kiểm chứng và ghi baseline. Các cấu hình còn thiếu đã được chuyển thành đầu vào cho T06, T09–T15 và checkpoint R01; task này không tự thay đổi tài khoản production.

## Google Search Console

| Hạng mục | Kết quả quan sát ngày 24/09/2026 |
|---|---|
| Property | Domain property `sc-domain:qr-stu.com`; tài khoản hiện tại là verified owner; property được thêm 20/09/2026 |
| Search generative AI | `Include` |
| Sitemap | `https://qr-stu.com/sitemap.xml`; gửi và đọc lần cuối 23/09/2026; `Success`; phát hiện 3 trang |
| Page indexing | Báo cáo cập nhật 21/09/2026: 2 trang indexed, 6 trang not indexed |
| Lý do chưa index | 404: 1; page with redirect: 1; alternate page with proper canonical: 1; crawled — currently not indexed: 3 |
| Crawl | 110 crawl requests trong 90 ngày; robots.txt được báo hợp lệ |

### Baseline Search Performance

Preset `Last 28 days`; giao diện chỉ có dữ liệu từ 19–21/09/2026 trong kỳ:

| Chỉ số | Giá trị |
|---|---:|
| Total clicks | 2 |
| Total impressions | 3 |
| Average CTR | 66,7% |
| Average position | 1 |
| Indexed pages | 2 |
| Not indexed pages | 6 |

Bảng query hiển thị `No data`. Đây là dữ liệu chi tiết không được cung cấp trong giao diện với mẫu hiện tại, không được diễn giải thành 0 truy vấn.

## Google Analytics 4

| Hạng mục | Kết quả quan sát ngày 24/09/2026 |
|---|---|
| Property | `QR-STU`, property ID `555323784` |
| Timezone / currency | `(GMT+07:00) Vietnam Time`; USD |
| Web stream | `QR STUDIO`; URL `https://qr-stu.com`; stream ID `15826012169` |
| Measurement ID | `G-JW9DME4QFX` |
| Thu thập dữ liệu | Web stream báo đang nhận traffic trong 48 giờ gần nhất |
| Enhanced measurement | Đang bật; giao diện hiển thị Page views, Scrolls, Outbound clicks và ba mục khác chưa mở chi tiết |
| Internal Traffic filter | Có filter loại trừ nhưng trạng thái `Testing`, chưa `Active` |
| Data redaction | Email đang bật; URL query parameter keys đang tắt |
| Search Console link | Chưa liên kết; GA4 hiện đề xuất liên kết property `sc-domain:qr-stu.com` |

### Baseline GA4

Preset `Last 28 days`, dữ liệu qua 23/09/2026:

| Chỉ số | Giá trị |
|---|---:|
| Active users | 2 |
| New users | 2 |
| Event count | 17 |
| Key events (conversion) | 0 |

`0` key events là số được GA4 hiển thị. Hai người dùng chưa thể coi là khách thật vì filter traffic nội bộ mới ở trạng thái `Testing` và chưa có funnel events để phân biệt traffic vận hành/test.

### Đối chiếu mã nguồn

`apps/web/components/google-analytics-consent.tsx` dùng đúng Measurement ID `G-JW9DME4QFX` của stream hiện tại và chỉ nạp Google Analytics sau khi người dùng đồng ý. `apps/web/e2e/analytics-consent.spec.ts` cũng kiểm tra cùng ID. Không cần tạo property hoặc stream GA4 mới.

## Bing Webmaster Tools

| Hạng mục | Kết quả quan sát ngày 24/09/2026 |
|---|---|
| Site | `qr-stu.com` có trong danh sách website của tài khoản |
| Sitemap | `https://qr-stu.com/sitemap.xml`; gửi 24/09/2026; crawl 24/09/2026; `Success` |
| Sitemap totals | 1 sitemap đã biết; 0 lỗi; 0 cảnh báo; 3 URL được phát hiện |
| Search Performance | Chưa có baseline: Bing báo dữ liệu đang được chuẩn bị và yêu cầu kiểm tra lại sau 48 giờ |
| AI Performance | Preset 30 ngày, 25/08–23/09/2026: 0 citations, 0 cited pages; bảng grounding queries không có dữ liệu |

Báo cáo AI được ghi theo preset 30 ngày của Bing, không quy đổi thành 28 ngày. Hai số AI là 0 được báo cáo trực tiếp cho 30 ngày; Search Performance là **chưa có dữ liệu**, không phải 0 impression/click.

## Baseline hợp nhất và cách hiểu

| Nguồn | Kỳ đo | Search / traffic | Index / discovery | Conversion / AI |
|---|---|---|---|---|
| GSC | Last 28 days; dữ liệu thực tế 19–21/09 | 3 impressions; 2 clicks; CTR 66,7%; position 1 | 2 indexed; 6 not indexed | Không áp dụng |
| GA4 | Last 28 days, qua 23/09 | 2 active users; 2 new users; 17 events | Không áp dụng | 0 key events |
| Bing Search | Chưa khả dụng, đang xử lý tối đa 48 giờ | Chưa có dữ liệu | Sitemap phát hiện 3 URL | Không áp dụng |
| Bing AI | 30 ngày, 25/08–23/09 | Không áp dụng | Không áp dụng | 0 citations; 0 cited pages |

Các nguồn có định nghĩa và độ trễ khác nhau, vì vậy không cộng số liệu giữa GSC, GA4 và Bing. Baseline quá nhỏ để kết luận xu hướng hoặc hiệu quả nội dung.

## Cấu hình còn thiếu và nơi xử lý

| Việc cần làm | Bằng chứng | Task / checkpoint |
|---|---|---|
| Mở rộng sitemap và xử lý các URL chưa index/canonical/redirect | GSC chỉ phát hiện 3 URL; 6 trang chưa index | T04–T06; kiểm tra lại ở R01 |
| Liên kết GSC với GA4 | GA4 đang hiển thị đề xuất liên kết property hiện có | T09 hoặc R01 khi được giao quyền thay đổi tài khoản |
| Xác minh rule traffic nội bộ rồi chuyển filter khỏi `Testing` | Internal Traffic filter chưa Active | T09; kiểm tra production ở R01 |
| Quyết định danh sách query parameter cần redaction | Email redaction bật, query parameter redaction tắt | T09 |
| Định nghĩa và triển khai funnel/key events | GA4 có 17 events nhưng 0 key events; chưa phân biệt được activation và mua hàng | T09–T15 |
| Đọc lại Bing Search Performance sau khi xử lý xong | Bing yêu cầu quay lại sau tối đa 48 giờ | W01 hoặc R01; không thay số chưa có bằng 0 |

## Bằng chứng và giới hạn

Bằng chứng được đọc trực tiếp từ giao diện tài khoản ngày 24/09/2026 bằng BrowserSkill trong phiên Chrome đã đăng nhập. Không tải export vì mọi giá trị cần cho T02 đã hiện trong giao diện; không ghi thông tin nhận dạng tài khoản vào repo.

T02 không chứng minh người dùng GA4 là khách thật, không chứng minh sitemap đã được index toàn bộ và không coi trạng thái `Submitted`/`Success` là `Indexed`. Search Console query rows và Bing Search Performance chưa cung cấp dữ liệu chi tiết; các ô đó được giữ là “chưa có dữ liệu”.
