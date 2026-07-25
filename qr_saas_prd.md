# PRD — Web App QR Code SaaS

## 1. Tổng quan sản phẩm

### 1.1 Tên sản phẩm tạm thời
QR Code SaaS Platform

### 1.2 Mô tả ngắn
Một web app dạng SaaS cho phép người dùng tạo, quản lý, theo dõi và tối ưu QR Code phục vụ marketing, bán hàng, vận hành doanh nghiệp và chia sẻ nội dung. Sản phẩm hỗ trợ cả người dùng cá nhân, SME, agency và doanh nghiệp với mô hình gói trả phí theo tháng/năm.

### 1.3 Tầm nhìn sản phẩm
Trở thành nền tảng tạo và quản lý QR Code chuyên nghiệp, dễ dùng, có analytics, billing và khả năng mở rộng cho thị trường Việt Nam trước, sau đó có thể phục vụ thị trường quốc tế.

### 1.4 Mục tiêu kinh doanh
- Thu hút người dùng miễn phí bằng QR tĩnh và trải nghiệm tạo QR nhanh.
- Chuyển đổi người dùng sang gói trả phí nhờ Dynamic QR, Analytics, Bulk QR, Team và API.
- Tạo doanh thu định kỳ hàng tháng thông qua subscription.
- Hỗ trợ doanh nghiệp với white-label, custom domain, team, audit log và SLA.

### 1.5 Mục tiêu người dùng
- Tạo QR nhanh, đẹp, dễ tải xuống.
- Quản lý nhiều QR ở một nơi.
- Chỉnh sửa link đích sau khi đã in QR.
- Theo dõi lượt quét và hiệu quả chiến dịch.
- Thanh toán gói dễ dàng qua thẻ quốc tế và cổng thanh toán Việt Nam.

---

## 2. Bối cảnh và vấn đề cần giải quyết

### 2.1 Vấn đề hiện tại của người dùng
Người dùng hiện thường gặp các vấn đề sau:
- Công cụ tạo QR miễn phí chỉ hỗ trợ QR tĩnh, không chỉnh sửa được sau khi in.
- Thiếu dashboard để quản lý số lượng lớn QR.
- Không có analytics hoặc analytics quá sơ sài.
- Không có team/workspace cho agency và doanh nghiệp.
- Không có thanh toán phù hợp thị trường Việt Nam.
- Không có cơ chế quản lý gói, quota, gia hạn, hóa đơn và hỗ trợ doanh nghiệp.

### 2.2 Cơ hội sản phẩm
Có thể định vị sản phẩm ở giữa hai nhóm:
- Công cụ miễn phí đơn giản, dễ tiếp cận.
- Nền tảng chuyên nghiệp trả phí cho nhu cầu marketing, sales, event, retail, giáo dục, SME và agency.

---

## 3. Phạm vi sản phẩm

### 3.1 In scope
- Public website: home, pricing, features, FAQ, blog, login/register.
- User app: dashboard, QR management, analytics, billing, settings.
- Dynamic QR, analytics, bulk QR, campaign, file QR, landing page mini.
- Tài khoản, team/workspace, thanh toán, subscription, coupon, invoice.
- Admin panel cho users, plans, subscriptions, payments, support và system logs.

### 3.2 Out of scope giai đoạn đầu
- Mobile app native.
- Marketplace plugin ecosystem.
- On-premise deployment.
- Advanced AI QR generation ngay từ MVP.
- SSO enterprise giai đoạn đầu.
- Custom enterprise integrations riêng theo hợp đồng.

---

## 4. Đối tượng người dùng mục tiêu

### 4.1 Nhóm người dùng chính
1. Cá nhân / freelancer
- Tạo QR cho portfolio, social, chia sẻ file, vCard.

2. SME / chủ doanh nghiệp nhỏ
- Tạo QR cho menu, sản phẩm, khuyến mãi, cửa hàng, bao bì.

3. Marketing team
- Tạo QR cho chiến dịch, đo hiệu quả scan, phân tích theo thiết bị/khu vực.

4. Agency
- Quản lý nhiều workspace, nhiều khách hàng, nhiều chiến dịch.

5. Doanh nghiệp
- Cần team, audit, domain riêng, white-label, billing chuyên nghiệp.

### 4.2 User roles
- Guest
- Registered User
- Workspace Owner
- Workspace Admin
- Workspace Editor
- Workspace Analyst
- Billing Manager
- System Admin
- Support Agent

---

## 5. Mục tiêu và KPI

### 5.1 Product goals
- Người dùng tạo được QR đầu tiên trong dưới 2 phút.
- Người dùng hiểu rõ giá trị của Dynamic QR và Analytics trong ngày đầu sử dụng.
- Có luồng free-to-paid rõ ràng.

### 5.2 KPI gợi ý
- Activation rate: % user tạo QR đầu tiên trong 24h.
- Free to paid conversion rate.
- Trial to paid conversion rate.
- Monthly recurring revenue (MRR).
- Churn rate.
- Average QR per active workspace.
- Number of dynamic QR created per paid workspace.
- Payment success rate.
- Weekly active workspaces.

---

## 6. Giả định sản phẩm
- Người dùng miễn phí sẽ chấp nhận giới hạn quota nếu trải nghiệm tạo QR nhanh và đẹp.
- Người dùng trả phí sẵn sàng thanh toán cho Dynamic QR, Analytics, Bulk và Team.
- Thị trường Việt Nam cần hỗ trợ Visa/Mastercard, MoMo, VNPAY, ZaloPay.
- Admin panel và billing phải được thiết kế từ đầu để tránh nợ kỹ thuật nghiêm trọng.

---

## 7. Kiến trúc trải nghiệm sản phẩm

### 7.1 Public website
- Home
- Features
- Pricing
- Use cases
- Blog
- FAQ
- Contact sales
- Login
- Register

### 7.2 User app
- Dashboard
- QR Codes
- Campaigns
- Bulk Generate
- Analytics
- Landing Pages
- Files
- Team
- Billing
- API
- Support
- Settings

### 7.3 Admin panel
- Overview
- Users
- Workspaces
- Plans
- Subscriptions
- Payments
- Coupons
- QR Moderation
- Tickets
- Logs
- Feature Flags
- CMS

---

## 8. Functional Requirements

# 8A. Auth & Account

## 8A.1 Đăng ký tài khoản
**Mục tiêu:** Cho phép người dùng tạo tài khoản nhanh, an toàn.

**Chức năng:**
- Đăng ký bằng email + mật khẩu.
- Đăng ký bằng Google.
- Xác thực email.
- Đồng ý điều khoản sử dụng và chính sách bảo mật.
- Chống spam bằng CAPTCHA.
- Gửi welcome email sau khi kích hoạt.

**Acceptance criteria:**
- User có thể đăng ký thành công bằng email hợp lệ.
- Email verification phải được gửi ngay sau đăng ký.
- User chưa verify thì bị giới hạn một số tính năng nhạy cảm.

## 8A.2 Đăng nhập
- Email/password login.
- Google login.
- Remember me.
- Magic link login.
- 2FA tùy chọn.
- Rate limiting khi nhập sai nhiều lần.

## 8A.3 Quên mật khẩu
- Gửi email reset password.
- Token reset có hạn sử dụng.
- Sau khi đổi mật khẩu, có tùy chọn logout khỏi các phiên cũ.

## 8A.4 Hồ sơ tài khoản
- Tên, avatar, điện thoại, công ty, quốc gia, timezone, ngôn ngữ.
- Email nhận thông báo.

## 8A.5 Bảo mật tài khoản
- Đổi mật khẩu.
- Bật/tắt 2FA.
- Quản lý session.
- Xem lịch sử đăng nhập.

## 8A.6 Xóa tài khoản
- Soft delete trước.
- Xác nhận bằng mật khẩu hoặc email.
- Cảnh báo mất dữ liệu.
- Có thể export dữ liệu trước khi xóa.

---

# 8B. Workspace & Team

## 8B.1 Workspace
**Mục tiêu:** Cho phép người dùng hoặc agency quản lý QR theo tổ chức/khách hàng.

**Chức năng:**
- Tạo workspace.
- Đổi tên, logo.
- Chuyển đổi giữa nhiều workspace.
- Xóa workspace.

## 8B.2 Team members
- Mời user qua email.
- Chấp nhận lời mời.
- Hủy lời mời.
- Xóa thành viên.

## 8B.3 Roles & permissions
- Owner: toàn quyền.
- Admin: quản lý team, QR, campaign.
- Editor: tạo/sửa QR.
- Analyst: chỉ xem analytics.
- Billing: chỉ xem/quản lý thanh toán.

## 8B.4 Audit log
- Ghi lại hành động tạo/sửa/xóa QR.
- Ghi lại thay đổi role, plan, billing.

---

# 8C. Dashboard

## 8C.1 Dashboard tổng quan
- Tổng số QR.
- QR active / paused / expired.
- Tổng lượt scan.
- Scan hôm nay, 7 ngày, 30 ngày.
- Top QR theo scan.
- Quota usage.
- Gói hiện tại.
- Thanh toán sắp đến hạn.

## 8C.2 Dashboard workspace
- Thống kê hiệu suất theo workspace.
- Recent activity.
- Team activity.

---

# 8D. QR Management

## 8D.1 Tạo QR
**Loại QR hỗ trợ:**
- URL
- Text
- Phone
- SMS
- Email
- WiFi
- vCard
- App download
- File
- Event
- Social
- Form
- Mini landing page

## 8D.2 Static QR
- Lưu dữ liệu cố định.
- Download PNG/SVG/PDF.
- Không sửa destination sau khi tạo.

## 8D.3 Dynamic QR
**Giá trị cốt lõi:** Có thể đổi link đích sau khi in QR.

**Chức năng:**
- Redirect qua short link nội bộ.
- Chỉnh link destination.
- Pause / resume.
- Expire theo ngày.
- Password protection.
- Scan limit.
- Fallback URL.
- Archive.

**Trạng thái:**
- Draft
- Active
- Paused
- Expired
- Archived

## 8D.4 Danh sách QR
- Search.
- Filter theo loại, trạng thái, owner, tag, folder, campaign, date.
- Sort theo lượt scan, ngày tạo, tên, ngày hết hạn.

## 8D.5 QR details
- Tên, mô tả, loại, tags, folder, campaign, owner, created at, updated at.
- Short link, destination, status, scan count.

## 8D.6 Edit QR
- Đổi tên.
- Đổi link.
- Đổi design.
- Đổi rule redirect.
- Đổi expire date.
- Chuyển folder, tag, campaign.

## 8D.7 Duplicate QR
- Clone QR hiện có để tái sử dụng cấu hình.

## 8D.8 Bulk actions
- Delete nhiều QR.
- Gắn tag hàng loạt.
- Chuyển folder hàng loạt.
- Pause hàng loạt.
- Export hàng loạt.

---

# 8E. QR Design & Customization

## 8E.1 Basic design
- Chọn màu foreground/background.
- Chọn pattern.
- Chọn eye style.
- Chèn logo.
- Chọn frame.
- CTA text dưới QR.

## 8E.2 Advanced design
- Gradient.
- SVG logo upload.
- Transparent background.
- Brand preset.
- Error correction level.
- Contrast checker.
- Print-safe mode.

## 8E.3 Templates
- Templates theo ngành.
- Save template riêng của workspace.

## 8E.4 Preview & export
- Preview on light/dark background.
- Preview in print mockup.
- Download PNG, SVG, PDF.
- Bulk ZIP export.

---

# 8F. Redirect Rules

## 8F.1 Rule-based redirect
- Default destination.
- Geo targeting.
- Device targeting.
- Language targeting.
- Time-based redirect.
- Scan-count-based redirect.

## 8F.2 A/B Testing
- Phân bổ traffic theo %.
- Theo dõi hiệu suất từng biến thể.

## 8F.3 Smart fallback
- Nếu link chính lỗi thì chuyển link phụ.
- Nếu app chưa cài thì redirect website.

---

# 8G. Analytics

## 8G.1 Analytics tổng quan
- Total scans.
- Unique scans.
- Repeat scans.
- Scan by day/week/month.
- Top QR.

## 8G.2 Analytics chi tiết theo QR
- Scan timeline.
- Device.
- OS.
- Browser.
- Country.
- City.
- Referral/source nếu có.
- Time-of-day.

## 8G.3 Realtime analytics
- Latest scans feed.
- Bản đồ scan gần realtime nếu triển khai.

## 8G.4 Campaign analytics
- Tổng scan theo campaign.
- So sánh QR trong cùng campaign.

## 8G.5 Export reports
- CSV.
- XLSX.
- PDF.
- Scheduled email reports.

## 8G.6 Alerts
- Quota sắp hết.
- QR sắp hết hạn.
- Payment failed.
- Redirect lỗi.
- Scan spike bất thường.

---

# 8H. Campaigns

## 8H.1 Tạo campaign
- Name.
- Description.
- Start date.
- End date.
- Gắn nhiều QR vào campaign.

## 8H.2 Campaign assets
- Phân loại QR theo poster, bao bì, event, social.

## 8H.3 Campaign reporting
- Tổng scan.
- Top QR.
- Trend theo thời gian.
- Export report.

---

# 8I. Bulk Generator

## 8I.1 Upload file tạo QR hàng loạt
- CSV/XLSX upload.
- Hỗ trợ map cột dữ liệu.

## 8I.2 Validation
- Kiểm tra URL hợp lệ.
- Kiểm tra dữ liệu thiếu.
- Hiển thị lỗi theo dòng.

## 8I.3 Batch processing
- Queue xử lý.
- Theo dõi tiến độ.
- Retry thất bại.

## 8I.4 Output
- ZIP QR images.
- CSV kết quả.
- PDF để in hàng loạt.

---

# 8J. Landing Page Builder

## 8J.1 Mini landing page
- Cho phép user tạo landing page đơn giản để QR trỏ đến.

**Blocks hỗ trợ:**
- Text
- Image
- Button
- Map
- Social links
- Video
- Form
- Product info

## 8J.2 Templates landing page
- Menu nhà hàng.
- Product showcase.
- Event registration.
- Profile/company card.
- Link-in-bio.

## 8J.3 Share settings
- Title.
- Description.
- OG image.
- Slug.

---

# 8K. Forms & Lead Capture

## 8K.1 Form builder cơ bản
- Name, email, phone, company, message.
- Validation.
- Success message.

## 8K.2 Submission management
- Danh sách leads.
- Export leads.
- Email notification.

## 8K.3 Integrations
- Google Sheets.
- Webhook.
- CRM connector về sau.

---

# 8L. Files

## 8L.1 File upload
- PDF, image, doc.
- QR trỏ đến file.
- Giới hạn storage theo plan.

## 8L.2 File analytics
- View count.
- Download count.

## 8L.3 File security
- Password protect.
- Expiring link.
- Replace file không đổi QR.

---

# 8M. API & Integrations

## 8M.1 API keys
- Create/revoke API key.
- Scope permissions.
- Rate limit.

## 8M.2 Public API
- Create QR.
- Update QR.
- List QR.
- Delete QR.
- Get analytics.
- Bulk create.

## 8M.3 Webhooks
- qr.created
- qr.updated
- qr.scanned
- payment.success
- payment.failed
- subscription.renewed

## 8M.4 Integrations
- Google Sheets.
- Slack notifications.
- Zapier/Make ở phase sau.

---

# 8N. Billing & Subscription

## 8N.1 Plans
**Plan gợi ý:**
- Free
- Pro
- Business
- Enterprise

**Giới hạn có thể cấu hình theo plan:**
- Số QR tối đa.
- Dynamic QR.
- Monthly scan quota.
- Storage.
- Số team members.
- API access.
- Export types.
- Branding/white-label.

## 8N.2 Checkout
- Chọn plan.
- Chọn tháng/năm.
- Áp coupon.
- Chọn payment method.
- Xác nhận thanh toán.

## 8N.3 Payment methods
- Visa / Mastercard.
- MoMo.
- VNPAY.
- ZaloPay.
- Manual invoice/chuyển khoản cho enterprise nếu cần.

## 8N.4 Subscription lifecycle
**Trạng thái:**
- Trialing
- Active
- Past due
- Grace period
- Cancelled
- Expired

## 8N.5 Billing management
- Xem plan hiện tại.
- Nâng gói / hạ gói.
- Hủy auto renew.
- Đổi phương thức thanh toán.
- Lịch sử thanh toán.
- Download invoice.

## 8N.6 Tax & invoice info
- Tên công ty.
- MST.
- Địa chỉ.
- Email nhận hóa đơn.
- PDF invoice.

## 8N.7 Coupon & promotion
- % discount.
- Fixed discount.
- Trial extension.
- Usage limits.
- Plan restrictions.

## 8N.8 Usage tracking
- QR count.
- Dynamic QR count.
- Scan usage.
- API calls.
- Team seats.
- Storage used.

## 8N.9 Payment webhook handling
- Verify signature.
- Cập nhật trạng thái thanh toán.
- Retry sync.
- Log webhook.

## 8N.10 Refund/dispute
- User gửi yêu cầu refund.
- Admin xử lý hoàn tiền.
- Log hành động.

---

# 8O. Notifications

## 8O.1 Email notifications
- Verify email.
- Welcome.
- Reset password.
- Payment success/failed.
- Invoice issued.
- Trial ending.
- Subscription expiring.
- Weekly analytics report.
- Team invite.

## 8O.2 In-app notifications
- QR sắp hết hạn.
- Quota sắp hết.
- Payment cần xử lý.
- Team invite pending.

---

# 8P. Support

## 8P.1 Help center
- FAQ.
- Docs.
- Guides.
- Search.

## 8P.2 Ticket support
- Tạo ticket.
- Chọn mức độ ưu tiên.
- Đính kèm file.
- Theo dõi trạng thái.

## 8P.3 Contact sales
- Form yêu cầu demo.
- Form enterprise quote.

---

# 8Q. Settings

## 8Q.1 General settings
- Workspace name.
- Timezone.
- Language.
- Default redirect behavior.

## 8Q.2 Branding settings
- Logo.
- Brand color.
- Custom domain.
- White-label options.

## 8Q.3 Security settings
- Domain allowlist.
- IP restriction.
- SSO settings về sau.

## 8Q.4 Data settings
- Export data.
- Delete data.
- Retention policy.

---

# 8R. Admin Panel

## 8R.1 User management
- Search/filter users.
- Suspend/unsuspend.
- Reset password thủ công nếu cần.
- Xem usage.
- Xem workspaces.

## 8R.2 Workspace management
- Xem team members.
- Xem plan.
- Xem QR count.
- Khóa workspace.
- Gán plan thủ công.

## 8R.3 Subscription management
- Gia hạn thủ công.
- Hủy gói.
- Chỉnh quota.
- Gắn coupon.

## 8R.4 Payment management
- Xem giao dịch.
- Search transaction.
- Refund.
- Retry sync.
- Webhook logs.

## 8R.5 Plans & feature flags
- Tạo/sửa/xóa plan.
- Bật/tắt feature theo plan.
- Bật beta theo workspace.

## 8R.6 QR moderation
- Xem QR bị report.
- Disable QR vi phạm.
- Chặn domain blacklist.

## 8R.7 Support admin
- Xử lý ticket.
- Gán support agent.
- Internal notes.

## 8R.8 Logs & audit
- Auth logs.
- Payment logs.
- API logs.
- Redirect logs.
- Error logs.
- Queue logs.
- Audit logs.

## 8R.9 Revenue analytics
- MRR.
- ARR.
- Conversion.
- Churn.
- Payment failure rate.

## 8R.10 CMS content
- FAQ.
- Pricing page content.
- Feature page content.
- Banner thông báo.

---

## 9. User Stories tiêu biểu

### 9.1 Guest
- Là một khách truy cập, tôi muốn tạo tài khoản nhanh để thử tạo QR đầu tiên.

### 9.2 Free user
- Là một user miễn phí, tôi muốn tạo QR tĩnh và tải PNG để sử dụng ngay.

### 9.3 Paid marketer
- Là một marketer, tôi muốn tạo Dynamic QR để chỉnh link chiến dịch mà không phải in lại mã QR.

### 9.4 Agency owner
- Là một agency owner, tôi muốn có nhiều workspace để quản lý nhiều khách hàng riêng biệt.

### 9.5 Billing manager
- Là người quản lý thanh toán, tôi muốn xem hóa đơn, lịch sử thanh toán và đổi phương thức thanh toán.

### 9.6 Admin
- Là admin hệ thống, tôi muốn xem giao dịch, quản lý plan và xử lý user vi phạm.

---

## 10. User Flows

### 10.1 Signup to first QR
1. User truy cập landing page.
2. Click Sign up.
3. Đăng ký bằng email hoặc Google.
4. Verify email.
5. Vào dashboard.
6. Click Create QR.
7. Chọn loại QR URL.
8. Nhập link.
9. Chọn style cơ bản.
10. Download PNG.
11. Thấy upsell Dynamic QR / Analytics.

### 10.2 Free to paid
1. User đang dùng free plan.
2. User chọn Dynamic QR hoặc Analytics.
3. Hệ thống hiển thị paywall.
4. User chọn plan.
5. User thanh toán.
6. Subscription active.
7. Tính năng mở ngay.

### 10.3 Dynamic QR edit
1. User mở QR list.
2. Chọn một Dynamic QR.
3. Sửa destination URL.
4. Save.
5. Hệ thống cập nhật redirect rule.
6. Các lần quét sau trỏ tới URL mới.

### 10.4 Team invite
1. Owner vào Team settings.
2. Nhập email thành viên.
3. Chọn role.
4. Gửi lời mời.
5. Người nhận mở email và chấp nhận.
6. Thành viên được thêm vào workspace.

### 10.5 Subscription renewal failure
1. Đến ngày gia hạn.
2. Thanh toán thất bại.
3. Hệ thống gửi email cảnh báo.
4. Trạng thái sang past due.
5. User cập nhật phương thức thanh toán.
6. Retry thành công thì active lại.

---

## 11. Phân loại mức ưu tiên

### 11.1 Must-have (MVP)
- Auth cơ bản.
- User profile.
- Static QR.
- Dynamic QR.
- QR list / search / edit / delete.
- Basic design.
- PNG/SVG export.
- Basic analytics.
- Pricing.
- Checkout.
- Subscription.
- Billing page.
- Admin users/payments/plans.

### 11.2 Should-have
- Team/workspace.
- Folder/tag.
- Campaign.
- Bulk QR.
- Coupon.
- File QR.
- Invoice PDF.
- Reports export.

### 11.3 Could-have
- Landing page builder.
- A/B testing.
- Device/geo targeting.
- API/webhooks.
- White-label.

### 11.4 Won’t-have giai đoạn đầu
- Mobile app native.
- SSO.
- Marketplace.
- On-premise.

---

## 12. Business Rules

### 12.1 QR rules
- Static QR không cho đổi destination sau khi tạo.
- Dynamic QR cho đổi destination khi plan hỗ trợ.
- QR expired không redirect tới link chính nữa, hiển thị trạng thái hết hạn hoặc fallback.

### 12.2 Billing rules
- User free không được dùng tính năng premium.
- Khi subscription hết hạn, premium features bị khóa sau grace period.
- Khi user hạ gói, hệ thống giữ dữ liệu nhưng khóa phần vượt quota.
- Khi user nâng gói, feature mở ngay sau thanh toán thành công.

### 12.3 Team rules
- Mỗi workspace phải có ít nhất 1 owner.
- Owner cuối cùng không thể tự rời workspace nếu chưa chuyển owner.

### 12.4 Analytics rules
- Scan event chỉ được tính khi redirect hợp lệ.
- Có thể cần loại trừ bot/internal traffic nếu hệ thống đủ khả năng.

---

## 13. Phi chức năng (Non-functional requirements)

### 13.1 Performance
- Trang dashboard tải dưới 3 giây trong điều kiện bình thường.
- Redirect QR phải phản hồi nhanh, ưu tiên dưới 500ms ở thị trường chính.
- Bulk generation phải chạy bất đồng bộ qua queue.

### 13.2 Availability
- Redirect service cần uptime cao vì ảnh hưởng trực tiếp QR đang in ngoài thực tế.
- Billing và auth cần có monitoring riêng.

### 13.3 Security
- HTTPS bắt buộc.
- Password hashing an toàn.
- CSRF/XSS/SQLi protection.
- Webhook signature verification.
- Rate limit cho auth, API, create QR.
- Audit log cho hành động nhạy cảm.

### 13.4 Scalability
- Tách redirect tracking khỏi dashboard logic nếu lưu lượng tăng.
- Scan events nên lưu theo pipeline hỗ trợ analytics về sau.

### 13.5 Compliance
- Chính sách quyền riêng tư.
- Điều khoản sử dụng.
- Cơ chế export/delete dữ liệu người dùng.

---

## 14. Dữ liệu và entity lõi
- users
- user_sessions
- workspaces
- workspace_members
- roles
- permissions
- plans
- subscriptions
- invoices
- payments
- coupons
- qr_codes
- qr_destinations
- qr_scan_events
- qr_templates
- qr_folders
- qr_tags
- campaigns
- bulk_jobs
- bulk_job_items
- landing_pages
- forms
- form_submissions
- files
- api_keys
- webhook_logs
- notifications
- support_tickets
- audit_logs
- feature_flags

---

## 15. Tích hợp thanh toán

### 15.1 Payment gateways ưu tiên
1. Visa / Mastercard
2. MoMo
3. VNPAY
4. ZaloPay

### 15.2 Yêu cầu hệ thống billing
- Phải có lớp payment abstraction để thay đổi gateway dễ dàng.
- Mọi gateway đều đẩy trạng thái về billing core.
- Mọi transaction phải có internal transaction record.
- Webhook là nguồn sự thật quan trọng cho trạng thái thanh toán.

---

## 16. Monetization strategy

> Số liệu chốt tại `docs/04_decisions.md` §Gap #1; nguồn duy nhất trong code là
> `packages/billing-core/src/plans.ts`. Mọi hạn mức tính theo **tài khoản** (chủ workspace),
> cộng dồn mọi workspace user đó sở hữu; quota quét reset theo tháng.

### 16.1 Free — 0đ/tháng
- 1 workspace · 3 mã QR (chỉ tĩnh) · 1 chiến dịch · 1.000 lượt quét/tháng · 1 thành viên.
- Chỉ 3 loại QR: Trang web, PDF, Danh sách liên kết (các loại khác xem được, không chọn được).
- Xuất PNG / JPEG tối đa 512×512.
- Không có: tạo hàng loạt, thương hiệu & tên miền, tích hợp/API/webhook, analytics nâng cao, xuất báo cáo.
- Thống kê chỉ 7 ngày gần nhất.

### 16.2 Pro — 199.000đ/tháng (159.000đ/tháng khi trả năm)
- 5 workspace · 50 mã QR (động + tĩnh) · 5 chiến dịch · 100.000 lượt quét/tháng · 5 thành viên.
- Đủ 10 loại QR, xuất mọi định dạng & kích thước.
- Tạo hàng loạt, analytics nâng cao (realtime, quốc gia/thành phố, bản đồ), xuất báo cáo, mọi khoảng thời gian.
- Chưa có: thương hiệu & tên miền, tích hợp/API/webhook.

### 16.3 Business — 299.000đ/tháng (239.000đ/tháng khi trả năm)
- 10 workspace · mã QR không giới hạn · 20 chiến dịch · lượt quét không giới hạn · 20 thành viên.
- Toàn bộ tính năng của Pro.
- Chưa có: thương hiệu & tên miền, tích hợp/API/webhook.

### 16.4 Enterprise (sắp ra mắt) — liên hệ
- Workspace / chiến dịch / thành viên tuỳ chỉnh; QR và lượt quét không giới hạn.
- Thương hiệu & tên miền riêng, white-label.
- Tích hợp, API, webhook, SSO/SAML.
- Audit log nâng cao, SLA, hỗ trợ riêng.

---

## 17. Rủi ro sản phẩm
- Redirect service chậm hoặc lỗi sẽ ảnh hưởng trực tiếp trải nghiệm người dùng ngoài thực tế.
- Billing tích hợp nhiều cổng sẽ làm tăng độ phức tạp backend và testing.
- Analytics quá chi tiết từ đầu sẽ làm đội chi phí hạ tầng.
- Quản lý quota không chặt có thể gây abuse free plan.
- Bulk QR và file hosting dễ phát sinh vấn đề storage/cost.

---

## 18. Giảm thiểu rủi ro
- Làm MVP với analytics vừa đủ.
- Tách payment core với gateway adapters.
- Làm quota enforcement từ đầu.
- Dùng queue cho bulk, email, export.
- Thiết kế admin panel đủ mạnh để support thủ công giai đoạn đầu.

---

## 19. Phased roadmap

### Phase 1 — MVP bán được
- Auth
- Dashboard cơ bản
- Static QR
- Dynamic QR
- Basic QR design
- QR list management
- Basic analytics
- Pricing + Checkout
- Billing page
- Subscription management
- Admin users/payments/plans

### Phase 2 — Tăng giá trị
- Team/workspace
- Folder/tag
- Campaigns
- Bulk QR
- Invoice PDF
- File QR
- Report export
- Coupon

### Phase 3 — Nâng cấp chuyên nghiệp
- Landing page builder
- API keys + public API
- Webhooks
- Geo/device targeting
- A/B testing
- White-label
- Custom domain

### Phase 4 — Enterprise scale
- Audit log nâng cao
- SSO
- SLA tools
- Advanced moderation
- Custom integrations

---

## 20. MVP đề xuất cuối cùng

Nếu mục tiêu là ra sản phẩm nhanh để bán được, MVP nên gồm:
- Public site cơ bản.
- Auth + account.
- Static QR.
- Dynamic QR.
- QR list/detail/edit/delete.
- Basic design + export PNG/SVG.
- Basic analytics.
- Pricing.
- Checkout + subscription.
- Billing page.
- Admin panel mức cơ bản.

Đây là tập chức năng đủ để:
- Thu hút user free.
- Chuyển đổi user trả phí.
- Vận hành subscription.
- Kiểm soát support cơ bản.

---

## 21. Định nghĩa hoàn thành sản phẩm giai đoạn MVP
Một phiên bản MVP được xem là hoàn thành khi:
- Người dùng có thể đăng ký, đăng nhập và tạo QR đầu tiên.
- Người dùng có thể tạo Dynamic QR và sửa link đích nếu ở plan phù hợp.
- Hệ thống ghi nhận analytics cơ bản theo QR.
- Người dùng có thể chọn plan và thanh toán thành công.
- Admin có thể xem user, giao dịch, plan và xử lý tình huống cơ bản.
- Hệ thống có đủ logging, alert và kiểm soát lỗi tối thiểu để vận hành thật.

---

## 22. Phần mở rộng đề xuất cho tài liệu tiếp theo
Từ PRD này có thể tách tiếp thành:
1. Sitemap UI/UX chi tiết.
2. Database schema.
3. API spec.
4. Backlog task cho frontend/backend.
5. Plan matrix chi tiết theo pricing.
6. Redirect service design.
7. Billing architecture.

