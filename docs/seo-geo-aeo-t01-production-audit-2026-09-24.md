# T01 — Audit production ban đầu

Thời gian kiểm tra: 24/09/2026, 20:08–20:11 ICT (UTC+7).

Phạm vi: kiểm tra đọc trên production theo `docs/seo-geo-aeo-checklist.md`; không đăng nhập, không thay đổi cấu hình, không deploy. Đã đối chiếu `docs/deployment.md`, `apps/web/proxy.ts`, `apps/web/app/robots.ts` và `apps/web/app/sitemap.ts`.

## Kết luận

Production phục vụ được homepage VI/EN, legal, robots, sitemap và ảnh Open Graph qua HTTPS. Marketing robots cho phép crawl; homepage trả 200 khi dùng chuỗi User-Agent của Googlebot, Bingbot và OAI-SearchBot. Dashboard và scan chặn crawl; manager trả `X-Robots-Tag: noindex, nofollow` trên trang quản trị.

T01 hoàn tất với **5 vấn đề cần xử lý ở các task sau**:

1. `http://qr-stu.com/` trả 200 thay vì chuyển 308 sang HTTPS.
2. URL marketing không prefix thay đổi theo `Accept-Language`/cookie: `/` có thể 307 tới `/en`, `/privacy` có thể 307 tới `/en/privacy`.
3. Legal FR và các locale ngoài VI/EN tự canonical nhưng phần thân chủ yếu là tiếng Anh; chúng vẫn được khai báo trong hreflang và sitemap.
4. `https://manager.qr-stu.com/robots.txt` không có nhóm `User-agent`/`Disallow`, chỉ có phần chú thích content signals của Cloudflare. Trang manager vẫn có `X-Robots-Tag`, nhưng bot không được ngăn crawl từ robots.
5. Sitemap mới có ba `loc` (`/`, `/privacy`, `/terms`) và legal đang khai báo các bản dịch chưa hoàn chỉnh.

## Bảng kiểm URL và host

| URL / kiểm tra | Kết quả production | Chỉ thị SEO / bảo vệ | Đánh giá và việc tiếp theo |
|---|---|---|---|
| `https://qr-stu.com/` | 200, HTML VI render đầy đủ, 1 H1; CSP và HSTS có mặt | canonical `https://qr-stu.com`, `index, follow`, 8 locale + x-default | Đạt baseline; T04 cố định locale theo URL, T07 sửa nội dung sản phẩm |
| `https://qr-stu.com/en` | 200, HTML EN render đầy đủ, 1 H1 | canonical tự tham chiếu, `index, follow`, hreflang đối ứng | Đạt baseline |
| `https://qr-stu.com/privacy` | 200 VI khi không có cookie; sau khi chọn EN, request cùng URL trả 307 tới `/en/privacy` | VI canonical tự tham chiếu ở trạng thái VI; trạng thái EN canonical `/en/privacy` | URL không ổn định; xử lý ở T04 |
| `https://qr-stu.com/terms` | 200 khi request sạch; CSP/HSTS có mặt | canonical/hreflang được render theo locale | Cùng rủi ro locale với public route; xử lý T04/T05 |
| `https://qr-stu.com/fr/privacy` | 200; tiêu đề, heading và chrome FR nhưng nhiều đoạn thân bài bằng EN | `lang=fr`, canonical tự tham chiếu, `index, follow` | Nội dung/ngôn ngữ không khớp; T05 chuyển locale legal ngoài VI/EN sang EN |
| `https://qr-stu.com/seo-audit-not-found` | 404 thực | meta `noindex`, không canonical/hreflang | Đạt |
| `https://qr-stu.com/robots.txt` | 200 `text/plain` | `User-agent: *`, `Allow: /`, khai báo sitemap | Đạt cho marketing |
| `https://qr-stu.com/sitemap.xml` | 200 `application/xml`; 3 `loc`, mỗi mục khai báo 8 locale + x-default | Không có dashboard, manager, scan hoặc localhost | Phạm vi private đạt; legal alternates chưa đúng, nội dung còn thiếu; T06 |
| `https://www.qr-stu.com/` | 308 một bước tới `https://qr-stu.com/` | host cuối đúng apex HTTPS | Đạt |
| `http://www.qr-stu.com/` | 308 một bước tới `https://qr-stu.com/` | host cuối đúng apex HTTPS | Đạt |
| `http://qr-stu.com/` | **200**, trả thẳng HTML marketing qua HTTP | response có HSTS nhưng HSTS từ HTTP không thay thế redirect | Lỗi cấu hình; tại R01 bật redirect apex HTTP→HTTPS 308, giữ path/query rồi kiểm tra lại |
| `https://dashboard.qr-stu.com/` | 307 tới handoff nội bộ; `/login` cũng qua handoff | `robots.txt`: `Disallow: /`; sitemap 307 về marketing sitemap | Phân tách app/marketing đạt ở mức chưa đăng nhập |
| `https://manager.qr-stu.com/` | 307 tới `/login`; `/login` trả 200 | `X-Robots-Tag: noindex, nofollow`, cache private/no-store; robots thiếu `Disallow` | Bảo vệ index đạt, crawl control chưa đủ; bổ sung robots ở R01 rồi kiểm tra lại |
| `https://scan.qr-stu.com/` và path ngẫu nhiên | 404 | `robots.txt`: `Disallow: /` | Đạt cho root/path không phải public content; chưa dùng QR khách để thử `/p/:id` trong audit này |
| Ảnh OG từ homepage | 200 `image/png` | URL cùng marketing host | Đạt |

## Redirect và locale đã tái hiện

```text
GET/HEAD http://www.qr-stu.com/
  308 Location: https://qr-stu.com/

GET/HEAD https://www.qr-stu.com/
  308 Location: https://qr-stu.com/

GET/HEAD http://qr-stu.com/
  200  (không có Location)

HEAD https://qr-stu.com/
Accept-Language: en-US,en;q=0.9
  307 Location: https://qr-stu.com/en

HEAD https://qr-stu.com/privacy
Cookie: NEXT_LOCALE=en
  307 Location: https://qr-stu.com/en/privacy
```

Redirect www đúng một bước. Không dùng `curl -L`, vì vậy bảng không che giấu hop trung gian.

## Canonical, HTML và runtime

- Homepage VI: title `Tạo mã QR miễn phí trực tuyến`, `lang=vi`, một H1, canonical HTTPS apex, `index, follow`, OG image trên cùng host.
- Homepage EN: title `Create QR codes online for free`, `lang=en`, một H1, canonical `/en`, `index, follow`.
- Legal VI được xác minh qua `/vi/privacy` → 308 `/privacy`: nội dung VI và canonical `/privacy`.
- Legal FR có metadata/headings FR nhưng body trộn EN. Đây là lỗi nội dung thật trên production, không phải suy luận từ code.
- Một tab trình duyệt mới tải homepage không có console error/warning. Một lỗi React minified #418 xuất hiện trong tab audit đã điều hướng nhiều locale nhưng không tái hiện trên tab mới, nên chưa ghi thành lỗi xác nhận; nếu xuất hiện lại, chuyển sang task chẩn đoán riêng.
- CSP production chặn object, giới hạn frame ancestor, khai báo nguồn script/frame/form; có `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` và HSTS trên HTTPS. Audit này chỉ xác nhận header hiện diện, không phải security audit đầy đủ.

## Crawler

| Tác nhân kiểm tra | Homepage | robots marketing | Kết luận giới hạn |
|---|---:|---|---|
| Googlebot User-Agent | 200 | Allow `/` | Chuỗi UA không bị chặn |
| Bingbot User-Agent | 200 | Allow `/` | Chuỗi UA không bị chặn |
| OAI-SearchBot User-Agent | 200 | Allow `/` | Chuỗi UA không bị chặn |

Các request trên chỉ đổi chuỗi `User-Agent`. Chưa có quyền xem Cloudflare WAF/CDN logs, IP allowlist hoặc request từ crawler thật, nên **chưa xác minh bot thật theo IP có truy cập được**. Việc này phải kiểm tra lại ở R01; không suy 200 của UA giả lập thành bằng chứng crawler thực đã crawl/index.

## Các vấn đề và hướng xử lý

| Mức | Vấn đề | Ảnh hưởng | Task / checkpoint |
|---|---|---|---|
| Cao | Apex HTTP trả 200 | Tồn tại bản HTTP có cùng nội dung; redirect HTTPS không nhất quán | R01: cấu hình Cloudflare 308 HTTP→HTTPS và kiểm tra path/query |
| Cao | Locale của URL không prefix phụ thuộc header/cookie | Cùng URL không ổn định theo ngôn ngữ; gây redirect và trải nghiệm/crawl khó dự đoán | T04 |
| Cao | Legal locale ngoài VI/EN trộn EN nhưng tự canonical/hreflang | Nội dung không đúng ngôn ngữ và gửi tín hiệu quốc tế sai | T05, sau đó T06 |
| Trung bình | Manager robots thiếu `Disallow` | Bot có thể crawl login/admin dù response có noindex | R01: phục vụ robots `Disallow: /`, giữ `X-Robots-Tag` |
| Trung bình | Sitemap chỉ có 3 loc và legal alternates chưa đúng | Discovery hạn chế, hreflang legal không đáng tin | T06 |
| Thấp | Marketing HTML trả `Cache-Control: private, no-cache, no-store` | CDN không cache HTML; có thể tăng latency/cost nhưng chưa có số đo hiệu năng | T16 chỉ sửa nếu đo được tác động |
| Thấp | Legal production còn nhắc `qrstudio.vn` và email domain cũ | Thương hiệu/domain không nhất quán | T07/T08, cần chủ web xác nhận thông tin đúng |

## Bằng chứng và giới hạn

Phương pháp: `curl -I` không theo redirect để ghi status/header/hop; GET đọc robots/sitemap; browser runtime đọc DOM đã render, canonical, robots meta, hreflang, H1 và console. Dữ liệu trong báo cáo đã bỏ nonce CSP, Cloudflare Ray ID/NEL endpoint và cookie value không cần thiết.

Hai lần GET bằng môi trường sandbox ban đầu gặp lỗi DNS tạm thời; các lần HEAD cùng thời điểm và lần GET chạy ngoài sandbox đều thành công. Vì vậy lỗi DNS không được coi là website down.

Không kiểm tra trong T01: GSC/GA4/Bing accounts (T02), authenticated dashboard, QR khách hàng, crawler theo IP/log CDN, URL Inspection, deploy hoặc thay đổi Cloudflare. Những việc này vẫn phải được xác minh ở R01 hoặc task tương ứng.
