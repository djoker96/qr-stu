# Kế hoạch SEO, GEO và AEO cho QR-Stu — 90 ngày

Ngày lập: 24/09/2026. Ngày 1 là ngày bắt đầu triển khai, không mặc định là ngày lập tài liệu.

Checklist giao việc, phụ thuộc và nghiệm thu từng task: [Checklist triển khai SEO, GEO, AEO](seo-geo-aeo-checklist.md).

## 1. Mục tiêu và căn cứ

**Mục tiêu:** thu hút người dùng có nhu cầu thật, chuyển thành đăng ký, tạo QR đầu tiên và mua gói Pro/Premium. Triển khai đồng thời nội dung tiếng Việt và tiếng Anh, với một người phụ trách cùng Codex hỗ trợ.

- **SEO:** giúp các trang phù hợp được tìm thấy qua Google/Bing.
- **AEO:** trả lời rõ những câu hỏi trước khi người dùng quyết định tạo hoặc mua QR.
- **GEO:** giúp các hệ thống tìm kiếm có AI truy cập, hiểu và có cơ sở trích dẫn nội dung QR-Stu.

Ba nhóm dùng chung nền tảng kỹ thuật và nội dung. Google xác nhận SEO vẫn là nền tảng của tìm kiếm AI, không có schema riêng bắt buộc cho GEO và không sử dụng `llms.txt` để cải thiện thứ hạng. Vì nguồn lực nhỏ, không đưa `llms.txt`, CMS mới hay công cụ chấm “điểm GEO” trả phí vào đợt này. [Hướng dẫn Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)

### Hiện trạng đã xác minh trong repo

| Đã có | Khoảng trống cần xử lý |
|---|---|
| Next.js render nội dung trang chủ phía server; metadata, canonical, hreflang cho 8 ngôn ngữ | Marketing chủ yếu nằm trên một trang; chưa có trang riêng cho các nhu cầu mua hàng |
| Sitemap, robots, FAQ JSON-LD, ảnh Open Graph dạng file convention | Sitemap mới liệt kê 3 URL chính: trang chủ, privacy, terms; cần mở rộng theo từng bản dịch thực tế |
| Phân tách marketing, dashboard, manager, scan; nhiều trang nội bộ có noindex | Public routing và bộ chọn ngôn ngữ đang dùng danh sách đường dẫn cố định |
| GA4 tải sau khi người dùng đồng ý | Chưa thấy sự kiện đăng ký, tạo QR, mua gói hoặc xác minh nguồn truy cập xuyên subdomain |
| Người dùng xác nhận đã có Search Console và GA4 | Chưa có người dùng; chưa có số liệu tài khoản để đánh giá traffic, index hay conversion |

Hai lỗi cần ưu tiên: URL marketing không prefix có thể tự chuyển sang ngôn ngữ khác theo cookie/header; legal đang khai báo nhiều bản dịch nhưng phần thân ngoài VI dùng tiếng Anh. Nguồn kiểm tra chính: `apps/web/proxy.ts`, `apps/web/app/sitemap.ts`, metadata của các trang legal.

Giá và giới hạn lấy từ `packages/billing-core/src/plans.ts`: Free có 3 QR, 1.000 lượt quét/tháng, URL/PDF/danh sách liên kết; Pro/Premium mở thêm tính năng. Enterprise vẫn “sắp ra mắt”. Không quảng cáo QR động là tính năng chỉ có ở gói trả phí, không hứa tải không cần đăng ký, không tự suy diễn có dùng thử Pro miễn phí. Sửa câu “11 loại nội dung còn lại” trong bảng tĩnh/động: danh mục hiện có 11 loại tổng cộng, gồm Wi-Fi tĩnh.

**Giới hạn của khảo sát:** đã kiểm tra code và tài liệu chính thức; chưa xác minh production, số liệu GSC/GA4, lượng tìm kiếm hay độ khó từ khóa. Không coi lỗi truy cập từ môi trường khảo sát là bằng chứng website đang hỏng.

## 2. Lộ trình triển khai

| Thời gian | Công việc và đầu ra | Người phụ trách |
|---|---|---|
| Ngày 1–14 | Kiểm tra production, sửa URL/ngôn ngữ và indexability; xác minh GSC/GA4; hoàn thiện tracking; lập danh sách truy vấn nền; xuất bản trang About VI–EN | Codex/dev xử lý code; chủ sản phẩm xác minh tài khoản, thông tin và nội dung |
| Ngày 15–30 | Xuất bản Pricing, QR động, QR PDF và hub Guides bằng VI–EN; hoàn thiện mẫu trang và internal link | Codex dựng trang, chủ sản phẩm duyệt nội dung và thử luồng |
| Ngày 31–60 | Xuất bản QR menu, QR analytics và 4 hướng dẫn đầu; làm 1 video demo và 1 bài thử nghiệm gốc | Chủ sản phẩm thử sản phẩm; Codex hỗ trợ biên tập, dịch và triển khai |
| Ngày 61–90 | Xuất bản 4 hướng dẫn còn lại; cập nhật trang có impressions/click nhưng ít đăng ký; kiểm tra lại crawl và funnel; tổng kết nhóm nội dung tạo chuyển đổi | Cùng thực hiện; chủ sản phẩm quyết định ưu tiên chu kỳ tiếp theo |

Nhịp làm việc mặc định: 1–2 chủ đề/tuần, mỗi chủ đề có VI và EN; duyệt thủ công trước xuất bản. Ngân sách công cụ mới mặc định bằng 0. Sau ngày 30 dành khoảng một nửa công sức cho cải thiện các trang đã có, đo lường và tìm hiểu người dùng.

### Nền tảng kỹ thuật: hoàn thành trước khi mở rộng nội dung

1. **URL ổn định:** URL không prefix của marketing luôn là tiếng Việt; `/en/...` luôn là tiếng Anh. Cookie và `Accept-Language` không tự đổi URL/nội dung marketing. Giữ lựa chọn ngôn ngữ chủ động; không đổi cơ chế locale của dashboard trong công việc này.
2. **Định tuyến:** dùng một danh sách nhỏ các trang marketing và bản dịch đã xuất bản để đồng bộ proxy, switcher, sitemap và alternates. Trang mới chỉ có VI–EN; các bản dịch homepage hiện hữu vẫn hoạt động. Ngôn ngữ chưa có bản dịch không xuất hiện như một alternate của trang mới.
3. **Legal:** chỉ công bố alternates VI–EN cho nội dung hiện có. Các URL legal FR/ES/DE/JA/KO/RU chuyển 308 tới bản tiếng Anh tương ứng; cập nhật liên kết. Không giữ một URL khai báo tiếng Pháp nhưng toàn bộ thân bài tiếng Anh.
4. **Indexability:** mỗi URL công khai có canonical tự tham chiếu trên `https://qr-stu.com`, title/description riêng và nội dung chính trong HTML. Sitemap liệt kê từng URL/bản dịch thật, alternates đối ứng; `lastmod` chỉ dùng ngày thay đổi nội dung thực tế nếu có.
5. **Domain:** kiểm tra HTTPS, chuyển `www` về apex, chuỗi redirect, CSP, robots và CDN. Kiểm tra Googlebot, Bingbot, OAI-SearchBot có thể đọc trang marketing. Giữ nguyên bảo vệ dashboard/admin và chính sách scan/nội dung khách hàng; không đưa chúng vào sitemap marketing.
6. **Thông tin có cấu trúc:** dùng `Organization` và `WebSite` cho thương hiệu; `SoftwareApplication` mô tả đúng sản phẩm; `Article` và `BreadcrumbList` cho hướng dẫn. Giá/offer khi sử dụng phải lấy từ dữ liệu gói chung. Không thêm rating, review, tác giả hay chứng nhận không có thật. Kiểm tra ảnh OG đã có trước khi sửa.
7. **Hiệu năng:** đo PageSpeed mobile trên homepage và mẫu trang mới, ưu tiên vấn đề thực đo. Tránh nhúng toàn bộ wizard vào mọi bài hướng dẫn; CTA dẫn tới công cụ hiện có. Chưa có đủ dữ liệu thực địa thì báo “chưa đủ dữ liệu”, không suy ra Core Web Vitals tốt từ điểm lab.

Thay đổi giao diện công khai gồm các URL ở mục 3, chính sách locale marketing và sự kiện analytics ở mục 5. Tái sử dụng Next.js/next-intl, giao diện hiện có và dữ liệu pricing; nội dung lưu trong repo. Không cần API công khai mới, thay đổi schema nghiệp vụ hay xây hệ thống quản lý nội dung.

## 3. Bộ trang và nội dung Việt–Anh

Đối tượng khởi đầu: marketer cá nhân, SME và quán/cửa hàng cần thay đổi tài liệu hoặc đích QR sau khi in và theo dõi lượt quét. Homepage tiếp tục phục vụ nhu cầu tạo QR miễn phí; các trang bên dưới giải thích rõ khi nào nên nâng cấp.

URL dùng cùng slug cho hai ngôn ngữ: ví dụ `/pdf-qr-code` là VI, `/en/pdf-qr-code` là EN. Dịch nội dung và cách diễn đạt theo thị trường; không chỉ thay vài từ khóa. Dùng VND/USD theo logic giá hiện có.

| Trang | Nhu cầu tìm kiếm VI / EN | Nội dung và hành động chính |
|---|---|---|
| `/pricing` | giá tạo QR động / dynamic QR code pricing | Bảng Free–Pro–Premium, giới hạn, thanh toán tháng/năm; đăng ký rồi nâng cấp theo luồng hiện có |
| `/dynamic-qr-code` | tạo mã QR động, đổi link QR / editable QR code | Demo đổi URL sau khi in, điều kiện hoạt động, giới hạn gói; bắt đầu với Free |
| `/pdf-qr-code` | tạo mã QR cho PDF / PDF QR code generator | Demo tài liệu thật do QR-Stu tạo, hướng dẫn cập nhật, quyền truy cập; CTA mở công cụ |
| `/qr-code-menu` | tạo menu QR cho quán / restaurant QR code menu | Phân biệt menu PDF với tính năng Menu; nêu đúng gói, không hứa tính năng đặt món/thanh toán chưa có |
| `/qr-code-analytics` | theo dõi lượt quét QR / QR code scan tracking | Ảnh dashboard có dữ liệu thử nghiệm được ghi nhãn, giải thích metric và giới hạn Free/Pro |
| `/about` | QR-Stu là gì / about QR-Stu | Đơn vị/người vận hành có thật, liên hệ hiện có, cách hỗ trợ, chính sách và phạm vi sản phẩm |
| `/guides` | hướng dẫn sử dụng QR / QR code guides | Hub liên kết các bài theo nhu cầu, không tạo trang tag/category mỏng |

Từ khóa trên là giả thuyết ưu tiên theo sản phẩm, chưa có số liệu volume. Tuần đầu đối chiếu với Search Console và kết quả tìm kiếm VI/EN; ghi lại intent, trang đang xuất hiện và khoảng trống có thể bổ sung. Không đưa volume hay độ khó ước đoán vào báo cáo như số liệu thật.

### Tám bài hướng dẫn, theo thứ tự xuất bản

1. `/guides/static-vs-dynamic-qr-code`: QR tĩnh và QR động khác gì, nên chọn loại nào? Liên kết trang QR động.
2. `/guides/change-qr-code-destination`: đổi đường link sau khi in QR, có ảnh trước/sau từ sản phẩm. Liên kết trang QR động.
3. `/guides/update-pdf-qr-code`: thay tài liệu PDF mà giữ hình QR, các bước kiểm tra quyền truy cập. Liên kết trang QR PDF.
4. `/guides/qr-code-expiration`: QR hết hạn khi nào; phân biệt ngày hết hạn, quota và trạng thái dịch vụ/gói. Liên kết Pricing.
5. `/guides/print-qr-code`: kiểm tra QR trước khi in; thử nghiệm kích thước, tương phản và logo, công bố điều kiện thử. Liên kết QR động.
6. `/guides/qr-code-scan-tracking`: đọc báo cáo lượt quét và hiểu giới hạn đo lường; không đồng nhất lượt quét với số người hay đơn hàng. Liên kết QR analytics.
7. `/guides/bulk-qr-code-csv`: tạo QR hàng loạt từ CSV bằng dữ liệu mẫu, nêu đúng hạn mức đang áp dụng. Liên kết Pricing.
8. `/guides/qr-code-not-scanning`: chẩn đoán lỗi quét bằng bảng triệu chứng–nguyên nhân–cách kiểm tra. Liên kết bài in QR và công cụ.

Tổng đầu ra dự kiến: **5 landing page, About, hub Guides và 8 bài**, mỗi trang có VI–EN: **30 URL mới**. Đếm đầu ra riêng với chỉ số kinh doanh; đủ 30 URL không đồng nghĩa chiến dịch hiệu quả.

Mỗi landing page có câu trả lời ngắn ngay đầu, demo/ảnh thật, hướng dẫn, giới hạn và giá liên quan, FAQ đúng chủ đề, CTA rõ ràng. Bài hướng dẫn tập trung giải quyết vấn đề; tránh lặp nguyên nội dung landing page. Mỗi bài liên kết tới landing liên quan, Pricing khi phù hợp và 1–2 hướng dẫn liên quan; hub và menu/footer giúp tìm được toàn bộ trang mới.

## 4. AEO, GEO và xây dựng độ tin cậy

- Viết đáp án trực tiếp dưới câu hỏi, sau đó giải thích bằng bước thực hiện, bảng so sánh hoặc ví dụ. Không đặt quota số từ hay mật độ từ khóa để “chiều AI”.
- Thêm tác giả/đơn vị biên tập có thật, ngày cập nhật thật và nguồn cho nhận định kỹ thuật. Giá, quota, loại QR phải khớp sản phẩm ở cả hai ngôn ngữ.
- Tạo một thử nghiệm gốc về khả năng quét bản in: ghi thiết bị, kích thước, khoảng cách, ánh sáng và kết quả thực đo. Dùng kết quả trong bài in QR; không khái quát thành cam kết cho mọi thiết bị.
- Làm một video demo ngắn và bản mô tả/bản chép lời VI–EN gắn trong trang liên quan. Demo là dữ liệu thử nghiệm; chỉ viết case study khách hàng sau khi có khách thật và được phép sử dụng thông tin.
- Giữ FAQ hữu ích hiện có, không lấy FAQ rich result làm KPI: Google đã ngừng hiển thị tính năng này từ 07/05/2026. [Thông báo Google](https://developers.google.com/search/updates#may-2026)
- Xác minh quyền xuất hiện trong mục **Settings → Search generative AI** của Search Console; mục tiêu là cho phép các trang marketing tham gia. [Tài liệu về điều khiển AI Search](https://support.google.com/webmasters/answer/16908024)
- Kiểm tra CDN và robots không chặn OAI-SearchBot. Quyền crawl tìm kiếm độc lập với quyền huấn luyện của GPTBot; giữ nguyên chính sách huấn luyện hiện có trong phạm vi này. [Tài liệu crawler OpenAI](https://developers.openai.com/api/docs/bots)
- Chuẩn hóa tên QR-Stu, website, logo và mô tả trên các hồ sơ thương hiệu chính chủ hiện có. Chủ sản phẩm chọn cộng đồng/đối tác liên quan để chia sẻ demo hữu ích, không mua backlink hay tạo đánh giá/đề cập giả.

Từ tuần 3, chủ sản phẩm chủ động tiếp cận khoảng 5 khách phù hợp mỗi tuần để mời thử luồng thật; Codex có thể chuẩn bị nội dung nháp. Việc gửi tin/đăng bài do chủ sản phẩm thực hiện hoặc ủy quyền riêng. Gắn nguồn cho hoạt động này và báo cáo tách khỏi organic search. Những câu hỏi thực tế nhận được dùng để sửa nội dung, không mở rộng hàng loạt bài viết theo từ khóa biến thể.

## 5. Đo lường, nghiệm thu và quyết định sau 90 ngày

### Funnel và hợp đồng sự kiện

GA4 dùng chung một web stream cho marketing và dashboard. Lựa chọn consent v2 nói rõ phạm vi cả hai. Cookie consent dành cho tên miền chung của hai host đã cấu hình. Người đã chọn ở banner cũ được hỏi lại vì phạm vi sử dụng thay đổi. Có thể đổi hoặc rút đồng ý trong mục Tùy chọn phân tích.

| Sự kiện | Điều kiện và dữ liệu gửi |
|---|---|
| `page_view` | Google Tag dùng `send_page_view: false`. Ứng dụng gửi mỗi lượt tải hoặc đổi đường dẫn sau consent, dùng đường dẫn nội dung công khai hoặc mẫu đường dẫn dashboard. Referrer chỉ giữ origin ngoài site ở lần vào marketing. Dashboard bỏ referrer để duy trì nguồn từ phiên marketing, gồm cả lúc quay về từ Google/SSO hoặc thanh toán. UTM chỉ lấy nguồn và medium trong danh sách cho phép tại điểm vào marketing. |
| `qr_tool_start` | Lần đầu chọn loại hoặc tiếp tục từ bước chọn trong mỗi lần thao tác wizard. Gửi loại QR, ngôn ngữ và bề mặt. Khôi phục draft trên dashboard là phần tiếp theo của lần thao tác trước đó. |
| `sign_up` | Backend xác nhận vừa tạo tài khoản và đã mở session thành công qua email, Google hoặc SSO. Dấu hiệu một lần trên dashboard hết hạn sau hai phút và chỉ chứa phương thức đăng ký. Đăng nhập tài khoản cũ, magic link đăng nhập và lỗi xác thực không tạo dấu hiệu này. |
| `qr_created` | Wizard nhận ID và QR đã lưu từ API. Gửi loại QR, gói và ngôn ngữ. Trong trang hiện tại, mỗi ID phản hồi chỉ được phát một lần. |
| `begin_checkout` | Billing nhận phiên checkout thành công. Gửi gói, chu kỳ, tiền tệ, giá trị và hạng mục từ phiên backend. Một checkout ID chỉ được phát một lần trong bộ nhớ trình duyệt còn hiệu lực. |
| `purchase` | Endpoint trạng thái trả `paid` kèm bản ghi `payments.status='success'` của phiên. Gửi ID bản ghi thanh toán làm `transaction_id`, số tiền của bản ghi, tiền tệ và hạng mục. Billing có thể đọc lại phiên được lưu trong tab khi quay về hoặc tải lại. Khoản thanh toán hoàn tất sau khi phiên trình duyệt mất được tính trong backend. |

Mọi sự kiện chỉ gửi khi có consent. Payload loại bỏ query và hash khỏi URL, chuẩn hóa ID đường dẫn, và không nhận email, payload QR, URL đích, mật khẩu hoặc tên do người dùng nhập. IDs QR và checkout chỉ dùng để chống ghi trùng phía trình duyệt. Purchase dùng đơn vị tiền tệ chính, ví dụ 1.900 cent là 19 USD.

**Đối chiếu backend theo cohort.** Đếm ID tài khoản từ `users.created_at`. Với luồng wizard, lấy lần thành công đầu tiên của mỗi `audit_logs.actor_user_id` theo `MIN(created_at)` với action `qr:create`. Khi đối chiếu activation toàn sản phẩm, tính thêm audit `qr:bulk_create` có số QR tạo thành công. Đối chiếu `target_id` với QR test sau mỗi lần kiểm. Các đường tạo QR chưa ghi audit theo người thao tác nằm ngoài chỉ số này. Với lần mua đầu, lấy lần `payments.status='success'` có `amount > 0` đầu tiên theo chủ workspace và tính theo từng tiền tệ. Lọc tài khoản test/nội bộ ở bước báo cáo, áp dụng khoảng ngày sau khi tìm lần đầu. Tỷ lệ GA4 chỉ tính trên lưu lượng đo được sau consent.

**Kiểm tra trước khi phát hành.** Trong GA4 Web Stream, tắt Enhanced Measurement tự động để tránh pageview theo history và các sự kiện tự động có URL/form đầu vào. Kiểm tra stream dùng cùng cookie GA trên marketing và dashboard, không có self-referral, và không có tag thứ hai phát `page_view`. Dùng DebugView kiểm tra năm sự kiện với tài khoản test, bật key event phù hợp sau khi đã xác nhận, rồi lọc traffic nội bộ khỏi báo cáo vận hành. [GA4 pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views) · [GA4 sự kiện đề xuất](https://developers.google.com/analytics/devguides/collection/ga4/reference/events)

### Kiểm chứng T15 cục bộ

| Tình huống | Kết quả quan sát |
|---|---|
| Từ chối hoặc rút consent | Trang và wizard vẫn hoạt động. Chrome không tải Google Tag khi từ chối và dừng gửi sự kiện sau khi rút. |
| Vào từ nguồn mẫu ChatGPT, chọn loại QR, chuyển sang dashboard | Một `qr_tool_start`; nguồn ở pageview marketing và không có referrer nội bộ ở pageview dashboard. Consent dùng chung qua hai host HTTPS. |
| Đăng ký lỗi, thử lại thành công, tải lại và đăng nhập | Một `sign_up` cho tài khoản tạo thật trong DB test. |
| Lưu QR lỗi rồi lưu thành công | Một `qr_created`. Có một QR và một audit tạo QR cho tài khoản test. |
| Checkout lỗi, phiên chờ, có giao dịch thành công, tải lại | Một `begin_checkout` khi trả phiên thành công và một `purchase` sau khi endpoint đọc bản ghi thanh toán thành công. |

Phép thử dùng Chrome, PostgreSQL và Redis cục bộ, cùng phản hồi giả lập cho nhà cung cấp ngoài. Test bắt payload qua mạng trình duyệt với Google Tag giả lập. R01 còn bước DebugView và kiểm chứng cổng thanh toán sandbox.

### Bảng theo dõi hàng tuần

- **SEO:** URL đã xuất bản/được index, lỗi crawl, impressions, non-brand clicks và CTR theo VI/EN, trang đích, quốc gia. Theo dõi từ khóa theo cụm nhu cầu; không dùng một lần tìm thủ công làm số hạng chính thức.
- **Kinh doanh:** đăng ký thật, người tạo QR đầu tiên, người mua lần đầu và doanh thu theo nguồn trong phần dữ liệu đo được. Loại tài khoản thử nghiệm/nội bộ.
- **Google AI:** dùng Generative AI performance report khi đủ dữ liệu; báo cáo hiện mô tả impressions theo trang, quốc gia, thiết bị. Không diễn giải impressions thành lượt truy cập hay doanh thu. [Tài liệu báo cáo](https://support.google.com/webmasters/answer/16984139)
- **Bing AI:** thiết lập/xác minh Bing Webmaster Tools, gửi sitemap và theo dõi citations/cited pages trong AI Performance. Đây là dữ liệu các bề mặt Microsoft được hỗ trợ, không đại diện cho toàn bộ ChatGPT/Perplexity. [Tài liệu Bing](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/)
- **AI referral:** theo dõi nguồn truy cập nhận diện được trong GA4. Mỗi tháng kiểm tra thủ công 10 câu hỏi cố định, gồm 5 VI và 5 EN trên ChatGPT Search/Copilot/Perplexity; ghi ngày, chế độ tìm kiếm, URL được dẫn và câu trả lời đúng/sai. Dùng các chủ đề QR động cho cửa hàng, PDF cập nhật, menu, tracking và QR tĩnh/động. Đây là mẫu quan sát, không phải “thị phần AI”.

**Mốc thử nghiệm đến ngày 90:** có 20 tài khoản thật, 10 người tạo QR đầu tiên và 2 khách trả phí lần đầu từ tổng các hoạt động trong kế hoạch; báo cáo riêng phần organic/AI và phần chủ động tiếp cận. Đây là mục tiêu thử nghiệm ban đầu, không phải dự báo hoặc cam kết SEO. Không dùng tăng trưởng phần trăm từ nền 0.

### Tiêu chí nghiệm thu triển khai

1. Trang marketing trả 200, URL sai trả 404; HTML có nội dung chính, một H1, canonical đúng host và locale. Cookie/header EN không làm URL VI đổi ngôn ngữ; các URL EN hoạt động đúng trên mô hình nhiều domain.
2. Sitemap chứa đủ URL/bản dịch đã xuất bản; không có auth, dashboard, admin, scan hoặc localhost; hreflang đối ứng, chỉ trỏ trang thực sự tồn tại. Legal redirect không tạo vòng lặp.
3. JSON-LD parse được và khớp nội dung hiển thị; giá/quota VI–EN thống nhất với dữ liệu gói. OG image trả ảnh hợp lệ. Không yêu cầu FAQ được Rich Results Test coi là một tính năng còn hỗ trợ.
4. Kiểm thử đăng ký → lưu QR → checkout bằng tài khoản và thanh toán sandbox: sự kiện thành công không phát lúc thất bại, refresh không nhân đôi purchase; từ chối consent không gửi analytics; nguồn không biến thành self-referral.
5. Mở rộng bộ Playwright đang có cho metadata, locale, sitemap và hành trình liên quan; chạy typecheck, build và kiểm thử phù hợp. Không tạo thêm một hệ thống SEO test riêng.
6. Sau mỗi đợt phát hành, kiểm tra URL Inspection trên trang mẫu VI/EN và theo dõi lỗi. Nếu sai routing/noindex/canonical, dừng xuất bản thêm để sửa; không coi việc Google index ngay là tiêu chí kỹ thuật có thể bảo đảm.

### Quy tắc điều chỉnh

- Chưa có impressions: kiểm tra discovery/indexability, internal link và mức phù hợp intent trước khi tăng số bài.
- Có impressions nhưng ít click: kiểm tra truy vấn, tiêu đề/mô tả và đối thủ trong kết quả thực tế; ưu tiên trang có dữ liệu đủ thay vì chỉnh mọi trang.
- Có click nhưng không đăng ký: thử luồng mobile, sự rõ ràng về đăng ký/giới hạn Free và sự khớp giữa lời hứa trên trang với sản phẩm.
- Có đăng ký nhưng chưa tạo QR: ưu tiên lỗi hoặc ma sát trong onboarding; lấy phản hồi thực tế, chưa chạy A/B test khi mẫu quá nhỏ.
- Có activation nhưng chưa trả phí: kiểm tra nhu cầu nâng cấp và checkout trước khi tăng traffic.
- Cuối ngày 90: ưu tiên 2 cụm nội dung có tín hiệu đăng ký/activation tốt nhất, chọn theo số tuyệt đối khi mẫu nhỏ; chỉ mở rộng thêm ngôn ngữ khi đã đủ nguồn lực duyệt và có bằng chứng nhu cầu.

Việc lập kế hoạch không bao gồm sửa ứng dụng, thay cấu hình production, gửi outreach hay xuất bản nội dung. Các công việc đó triển khai theo từng đợt khi bắt đầu thực hiện kế hoạch.
