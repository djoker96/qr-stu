import type { GuidePageContent } from "./marketing-content";

const DATE = "2026-11-11";
const YOUTUBE_SHARE = "https://support.google.com/youtube/answer/57741";
const YOUTUBE_PLAYLIST = "https://support.google.com/youtube/answer/57793";
const YOUTUBE_PRIVACY = "https://support.google.com/youtube/answer/157177";
const IMAGE_FORMATS = "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types";
const SVG_IMAGES = "https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorials/SVG_from_scratch/Other_content_in_SVG";

export const CHANNEL_DOCUMENT_GUIDES: Readonly<Record<string, Readonly<{ vi: GuidePageContent; en?: GuidePageContent }>>> = {
  "/guides/youtube-video-qr-code": {
    vi: {
      kind: "guide", task: "CONTENT-YOUTUBE", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "6 phút đọc",
      title: "Cách tạo mã QR cho video YouTube và danh sách phát",
      seoTitle: "Tạo mã QR video YouTube và playlist | QR STUDIO",
      description: "Tạo QR dẫn tới video hoặc playlist YouTube, giữ mốc thời gian, kiểm tra quyền xem và phân biệt lượt quét với lượt xem video.",
      eyebrow: "Video cho khách hàng",
      lead: "Mở video YouTube, chọn Chia sẻ rồi Sao chép đường liên kết. Dán link vào loại Trang web trong QR STUDIO, lưu mã và tải file QR. Với danh sách phát, dùng liên kết playlist. Thử đích đến bằng tài khoản người xem trước khi đặt mã lên bao bì hoặc tài liệu.",
      primaryCta: { label: "Tạo QR cho video YouTube", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem QR động", href: "/dynamic-qr-code" },
      image: "/marketing/guides/youtube-video-qr-code-vi.png",
      imageAlt: "Trường URL của QR Trang web trong QR STUDIO với link video YouTube demo có mốc thời gian",
      imageCaption: "Ảnh thao tác thật trong môi trường local. DEMO_VIDEO là ID minh họa; thay bằng link video có quyền chia sẻ của bạn.",
      sections: [
        {
          title: "Chọn một video hay cả playlist?",
          paragraphs: [["Trong ", {"label": "15 ứng dụng QR cho kinh doanh", "href": "/blog/qr-code-business-marketing-uses"}, ", video phù hợp để giải thích cách dùng sản phẩm hoặc giới thiệu dịch vụ. Chọn đúng video, mốc bắt đầu và quyền xem trước khi đánh giá hiệu quả từ báo cáo của từng nền tảng."],
            "Dùng một video khi khách cần xem ngay cách lắp đặt, sử dụng hoặc bảo quản một sản phẩm. Dùng playlist khi có nhiều bước hoặc nhiều mẫu sản phẩm và người xem cần chọn nội dung tiếp theo. Đặt tên video và playlist dễ nhận biết trên điện thoại.",
            "QR Trang web mở URL đã lưu. Video vẫn do YouTube cung cấp, nên hãy kiểm tra phụ đề, nội dung và quyền phát hành tại đó. QR STUDIO không yêu cầu tải file video lên để tạo kiểu mã này.",
          ],
        },
        {
          title: "Lấy link YouTube và giữ đúng mốc thời gian",
          steps: [
            "Trên máy tính, mở video cần chia sẻ và chọn Chia sẻ. Nếu muốn bắt đầu ở một đoạn cụ thể, chọn Bắt đầu tại và nhập thời điểm trước khi sao chép link.",
            "Với playlist, mở trang danh sách phát và lấy URL của playlist thay vì chỉ lấy link một video đang phát. Kiểm tra URL có phần playlist?list= theo hướng dẫn của YouTube.",
            "Mở link vừa sao chép ở một tab khác. Xác nhận đúng tiêu đề video hoặc tên danh sách và thời điểm bắt đầu nếu có.",
          ],
          paragraphs: ["Ví dụ demo: https://www.youtube.com/watch?v=DEMO_VIDEO&t=90 mở video minh họa ở giây 90. https://www.youtube.com/playlist?list=DEMO_PLAYLIST minh họa cấu trúc link danh sách phát. Các ID demo cần được thay bằng ID thật trước khi sử dụng."],
        },
        {
          title: "Tạo mã QR YouTube trong QR STUDIO",
          steps: [
            "Mở công cụ tạo QR trên trang chủ hoặc tạo mã mới trong workspace, rồi chọn Trang web.",
            "Dán nguyên link YouTube vào URL. Giữ tham số thời gian hoặc playlist cần dùng; kiểm tra lại sau khi thêm các tham số khác.",
            "Đặt tên như Video lắp đặt demo - hộp sản phẩm. Chọn thiết kế có độ tương phản rõ và xem trước mã.",
            "Đăng ký hoặc đăng nhập để lưu mã vào workspace, sau đó tải định dạng được gói hỗ trợ.",
            "Đặt lời mời cụ thể cạnh QR, chẳng hạn Quét để xem cách lắp đặt. Mở đích từ file QR đã tải và kiểm tra nội dung trên điện thoại.",
          ],
        },
        {
          title: "Video riêng tư hoặc không công khai có xem được không?",
          paragraphs: [
            "Video Công khai có thể được tìm và xem công khai. Video Không công khai có thể được người có link xem và chia sẻ lại, nên kiểu hiển thị này không phù hợp để kiểm soát người nhận tài liệu nhạy cảm. Video Riêng tư chỉ dành cho người được chủ sở hữu cho phép theo cơ chế của YouTube.",
            "Thử link bằng tài khoản khác với tài khoản sở hữu video. Nếu khách gặp yêu cầu đăng nhập hoặc không xem được, kiểm tra cài đặt video và điều kiện của YouTube. Tạo lại hình QR sẽ không cấp thêm quyền xem video.",
          ],
        },
        {
          title: "Lượt quét có phải lượt xem YouTube không?",
          paragraphs: [
            "Lượt quét qua QR động phản ánh truy cập qua liên kết chuyển hướng của QR STUDIO. Người mở có thể rời đi trước khi phát video hoặc xem nhiều video sau một lần quét. Vì vậy, không dùng lượt quét thay cho lượt xem, thời gian xem hoặc người đăng ký kênh.",
            "Đọc báo cáo QR theo từng vị trí đặt mã và dùng YouTube Studio để xem kết quả của video trong cùng kỳ. Trình duyệt, ứng dụng và trạng thái đăng nhập có thể làm trải nghiệm mở khác nhau; việc quét không đảm bảo tự phát video hay tự đăng ký kênh.",
          ],
        },
        {
          title: "Đổi video và xử lý các lỗi thường gặp",
          bullets: [
            "Link sai video: mở trực tiếp URL đã lưu, đối chiếu tiêu đề và người đăng trước khi thay URL trong chính QR động hiện có.",
            "Mất mốc thời gian hoặc danh sách phát: sao chép lại link chia sẻ, kiểm tra các tham số t và list sau khi lưu.",
            "Video bị xóa hoặc đổi quyền: chọn video còn hoạt động và có quyền xem phù hợp, rồi cập nhật đích của QR Trang web động.",
            "Khách mở được trang nhưng chưa biết xem gì: dùng lời mời nêu nội dung cụ thể và kiểm tra tên video, ảnh bìa, phụ đề trên mobile.",
          ],
          paragraphs: ["Sau mỗi lần đổi đích, thử lại chính mã đã phát hành. Giữ một danh sách mã theo bao bì hoặc vị trí để biết sản phẩm nào đang dẫn tới video nào."],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR trên bao bì sản phẩm", href: "/guides/qr-code-product-packaging" },
        { label: "Đổi đích sau khi in", href: "/guides/change-qr-code-destination" },
        { label: "Đọc báo cáo lượt quét", href: "/guides/qr-code-scan-tracking" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [
        { label: "YouTube: chia sẻ video và kênh", href: `${YOUTUBE_SHARE}?hl=vi` },
        { label: "YouTube: chia sẻ danh sách phát trên máy tính", href: `${YOUTUBE_PLAYLIST}?hl=en-GB&co=GENIE.Platform%3DDesktop` },
        { label: "YouTube: cài đặt quyền riêng tư của video", href: `${YOUTUBE_PRIVACY}?hl=vi` },
      ],
    },
    en: {
      kind: "guide", task: "CONTENT-YOUTUBE", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "6 min read",
      title: "How to create a QR code for a YouTube video or playlist",
      seoTitle: "Create a YouTube video or playlist QR code | QR STUDIO",
      description: "Turn a YouTube video or playlist into a QR code, preserve a start time, check viewing access and understand how scans differ from video views.",
      eyebrow: "Customer video guides",
      lead: "Open your YouTube video, choose Share and copy its link. Paste it into the Website type in QR STUDIO, save the code and download it. For a playlist, use the playlist link. Test as an intended viewer before putting the QR on packaging or customer materials.",
      primaryCta: { label: "Create a YouTube QR code", href: "/#tao-qr" },
      secondaryCta: { label: "Explore dynamic QR codes", href: "/dynamic-qr-code" },
      image: "/marketing/guides/youtube-video-qr-code-en.png",
      imageAlt: "QR STUDIO Website URL field containing a demo YouTube video link with a start time",
      imageCaption: "Real product screenshot from the local environment. DEMO_VIDEO is a placeholder; replace it with a video link you are allowed to share.",
      sections: [
        {
          title: "Should the code open a video or a playlist?",
          paragraphs: [["Among ", {"label": "15 business QR applications", "href": "/blog/qr-code-business-marketing-uses"}, ", video can explain a product or introduce a service. Verify the video, start time and visibility before assessing results from each platform’s own reports."],
            "Choose one video when a customer needs a specific installation, usage or care guide. Choose a playlist for a sequence of instructions or several product models. Give the videos and playlist clear names that work on a small screen.",
            "A Website QR opens the URL you save. YouTube continues to host the video, so manage its content, captions and publication settings there. This QR type does not require uploading a video file to QR STUDIO.",
          ],
        },
        {
          title: "Copy the right link and preserve the start time",
          steps: [
            "On a computer, open the video and select Share. To start at a particular section, select Start at and set the time before copying the link.",
            "For a playlist, open its page and copy the playlist URL rather than only the video currently playing. Check for the playlist?list= structure described in YouTube's desktop instructions.",
            "Open the copied link in another tab. Check the video title or playlist name and the start time, if you selected one.",
          ],
          paragraphs: ["Demo examples: https://www.youtube.com/watch?v=DEMO_VIDEO&t=90 represents a video starting at 90 seconds. https://www.youtube.com/playlist?list=DEMO_PLAYLIST represents a playlist URL. Replace both placeholder IDs with real IDs before use."],
        },
        {
          title: "Create the YouTube QR in QR STUDIO",
          steps: [
            "Start in the homepage QR tool or create a code in your workspace, then select Website.",
            "Paste the complete YouTube link into URL. Keep the time or playlist parameters you need and recheck them if you add other parameters.",
            "Use a name such as Demo installation video - product box. Choose a clear, high-contrast design and check the preview.",
            "Register or sign in to save the code in a workspace, then download a format supported by your plan.",
            "Add a specific prompt, such as Scan for installation instructions. Open the destination from the downloaded QR and check the phone experience.",
          ],
        },
        {
          title: "Will an unlisted or private video work?",
          paragraphs: [
            "Public videos can be found and watched publicly. Anyone with an unlisted video's link can watch and reshare it, so unlisted visibility is unsuitable for restricting access to sensitive material. Private videos are limited to viewers allowed by the owner through YouTube's access controls.",
            "Test with an account other than the video owner. If a customer sees a sign-in prompt or cannot watch, check the video settings and YouTube's conditions. Creating another QR image does not grant viewing permission.",
          ],
        },
        {
          title: "Does a QR scan count as a YouTube view?",
          paragraphs: [
            "Dynamic QR scans record visits through QR STUDIO's redirect link. A visitor may leave before playing the video, or watch several videos after one scan. Scan totals therefore cannot stand in for video views, watch time or channel subscribers.",
            "Compare QR placements in the scan report and review video performance in YouTube Studio over the same period. Browser, app and sign-in state can change how a link opens. Scanning does not guarantee autoplay or subscribe someone to a channel.",
          ],
        },
        {
          title: "Update the video and troubleshoot common problems",
          bullets: [
            "Wrong video: open the saved URL directly and check the title and uploader before editing the existing dynamic QR destination.",
            "Missing start time or playlist: copy the share link again and check the t and list parameters after saving.",
            "Deleted or restricted video: select an available video with suitable viewing access, then update the dynamic Website QR destination.",
            "Unclear next step: use a prompt that names the content and check the title, thumbnail and captions on mobile.",
          ],
          paragraphs: ["After any destination change, test the same QR already in circulation. Keep a record of placements so you can identify which packaging or sign points to each video."],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "QR codes on product packaging", href: "/guides/qr-code-product-packaging" },
        { label: "Change a destination after printing", href: "/guides/change-qr-code-destination" },
        { label: "Read a scan report", href: "/guides/qr-code-scan-tracking" },
        { label: "Plans and limits", href: "/pricing" },
      ],
      sources: [
        { label: "YouTube: share videos and channels", href: `${YOUTUBE_SHARE}?hl=en` },
        { label: "YouTube: share playlists on a computer", href: `${YOUTUBE_PLAYLIST}?hl=en-GB&co=GENIE.Platform%3DDesktop` },
        { label: "YouTube: video privacy settings", href: `${YOUTUBE_PRIVACY}?hl=en` },
      ],
    },
  },
  "/guides/facebook-page-qr-code": {
    vi: {
      kind: "guide", task: "CONTENT-FACEBOOK", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "5 phút đọc",
      title: "Cách tạo mã QR cho Fanpage Facebook của cửa hàng",
      seoTitle: "Tạo mã QR Fanpage Facebook cho cửa hàng | QR STUDIO",
      description: "Lấy link Trang Facebook, tạo QR tại quầy, kiểm tra người nhận có xem được và phân biệt lượt quét với lượt theo dõi Fanpage.",
      eyebrow: "Kết nối với cửa hàng",
      lead: "Mở Fanpage Facebook của cửa hàng, sao chép URL của Trang rồi dán vào mục Trang web trong QR STUDIO. Lưu và tải mã để khách mở Trang từ điện thoại. Thử bằng góc nhìn khách hàng vì giới hạn của Trang hoặc yêu cầu đăng nhập vẫn do Facebook quyết định.",
      primaryCta: { label: "Tạo QR cho Fanpage", href: "/tao-ma-qr-theo-nen-tang#tao-qr" },
      secondaryCta: { label: "Xem báo cáo quét QR", href: "/qr-code-analytics" },
      image: "/marketing/guides/facebook-page-qr-code-vi.png",
      imageAlt: "QR STUDIO tạo QR Trang web với URL Fanpage Facebook demo của một cửa hàng",
      imageCaption: "Ảnh thao tác thật trong môi trường local. DEMO_SHOP_PAGE là tên Trang minh họa, không phải Fanpage cửa hàng đang hoạt động.",
      sections: [
        {
          title: "Lấy đúng link Trang để khách mở",
          steps: [
            "Mở Trang Facebook mà cửa hàng muốn khách ghé thăm. Đối chiếu tên, ảnh đại diện và thông tin liên hệ để tránh nhầm Trang có tên giống nhau.",
            "Trên trình duyệt, sao chép địa chỉ của Trang đang xem. Nếu sao chép link bằng chức năng chia sẻ trong ứng dụng, mở thử link đó trong trình duyệt trước khi tạo QR.",
            "Kiểm tra link dẫn tới Trang, thay vì trang cá nhân, nhóm, bài viết riêng hoặc màn hình quản trị của cửa hàng.",
          ],
          paragraphs: [["Fanpage là một trong ", {"label": "các ứng dụng QR kết nối khách hàng", "href": "/blog/qr-code-business-marketing-uses"}, ". Nêu rõ mã mở Trang Facebook và đặt mã khác cho địa điểm hoặc menu nếu đó là hành động khách cần ưu tiên."], "Ví dụ minh họa là https://www.facebook.com/DEMO_SHOP_PAGE. Thay toàn bộ URL này bằng địa chỉ Trang thật. Giữ tên Trang và địa chỉ khách sẽ thấy nhất quán với thông tin trên bảng tại quầy."],
        },
        {
          title: "Tạo QR Fanpage trong QR STUDIO",
          steps: [
            "Mở công cụ tạo mã và chọn Trang web. Dán link Trang Facebook vào trường URL.",
            "Đặt tên theo vị trí, chẳng hạn Fanpage demo - quầy thanh toán. Nếu cần so sánh các vị trí, tạo mã riêng cho từng vị trí cùng dẫn về Trang đó.",
            "Chọn màu dễ nhìn và xem trước. Đăng ký hoặc đăng nhập để lưu mã vào workspace.",
            "Tải file theo gói hiện tại và đặt cạnh lời mời như Quét để xem cập nhật từ cửa hàng trên Facebook.",
          ],
        },
        {
          title: "Kiểm tra trải nghiệm của người nhận",
          paragraphs: [
            "Mở link trực tiếp và mở qua mã QR trên điện thoại. Kiểm tra đúng Trang, thông tin liên hệ và nội dung khách cần xem. Thử bằng tài khoản người xem phù hợp; có thể thử thêm cửa sổ riêng tư để biết khách chưa đăng nhập sẽ gặp màn hình nào.",
            "Facebook có thể yêu cầu đăng nhập. Theo tài liệu Meta, Trang có giới hạn quốc gia hoặc độ tuổi chỉ hiển thị cho người đáp ứng điều kiện và không hiển thị khi đã đăng xuất. Người có quyền quản lý cần kiểm tra cài đặt phù hợp với Trang; việc đổi hình QR không thay đổi các điều kiện đó.",
          ],
        },
        {
          title: "Quét mã có tự Like hoặc theo dõi Fanpage không?",
          paragraphs: [
            "QR Trang web mở liên kết Facebook. Khách tự chọn hành động trên Trang theo giao diện và quyền truy cập họ có. Không dùng lời mời khẳng định quét là tự theo dõi, tự thích hoặc tự gửi tin nhắn.",
            "Cách mở trong ứng dụng hay trình duyệt còn phụ thuộc thiết bị, cài đặt và trạng thái đăng nhập. Hướng dẫn khách kiểm tra đúng tên cửa hàng và bấm hành động họ muốn sau khi mở Trang.",
          ],
        },
        {
          title: "Đo hiệu quả bảng QR tại quầy",
          paragraphs: [
            "Đọc số lượt quét trong QR STUDIO để biết mã ở từng vị trí được truy cập bao nhiêu lần trong khoảng thời gian chọn. Xem dữ liệu theo dõi và tương tác do Facebook cung cấp tại Trang để đánh giá hoạt động trên Facebook.",
            "Một người có thể quét nhiều lần hoặc xem Trang mà không theo dõi. Số người theo dõi mới cũng có thể đến từ nguồn khác. Nếu chưa có cách đối chiếu nguồn phù hợp, hãy báo cáo hai nhóm số liệu riêng và tránh gán toàn bộ tăng trưởng Fanpage cho QR tại quầy.",
          ],
        },
        {
          title: "Các lỗi thường gặp và cách cập nhật",
          bullets: [
            "Nhầm link bài viết với link Trang: mở URL và kiểm tra đích trước khi lưu.",
            "Chỉ thử bằng tài khoản quản trị: thử lại bằng người nhận để phát hiện yêu cầu truy cập.",
            "Trang đổi địa chỉ hoặc ngừng hoạt động: cập nhật URL của QR Trang web động hiện có, rồi thử lại mã đã phát hành.",
            "Bảng vừa mời mở Facebook vừa mời mở Zalo nhưng chỉ có một đích: dùng lời mời cho đúng đích, hoặc tạo trang nhiều liên kết nếu khách cần chọn kênh.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR Zalo OA tại quầy", href: "/guides/zalo-oa-qr-code" },
        { label: "Một QR cho nhiều liên kết", href: "/guides/qr-code-link-page" },
        { label: "Đọc báo cáo quét", href: "/guides/qr-code-scan-tracking" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [{ label: "Meta: giới hạn quốc gia và độ tuổi của Trang", href: "https://www.facebook.com/help/778445532225441" }],
    },
    en: {
      kind: "guide", task: "CONTENT-FACEBOOK", publishedAt: "2026-11-12", updatedAt: "2026-11-12", readingTime: "5 min read",
      title: "How to create a Facebook Page QR code for your shop",
      seoTitle: "Create a Facebook Page QR for your shop | QR STUDIO",
      description: "Copy your Facebook Page link, create a counter QR and test recipient access. Keep scan counts separate from new Page followers and interactions.",
      eyebrow: "Connect with your shop",
      lead: "Open your shop's Facebook Page, copy its URL and paste it into Website in QR STUDIO. Save and download the code for customers to open the Page on their phones. Test as a customer: Facebook still controls Page restrictions and sign-in requirements.",
      primaryCta: { label: "Create a Facebook Page QR", href: "/#tao-qr" }, secondaryCta: { label: "Explore QR scan reports", href: "/qr-code-analytics" },
      image: "/marketing/guides/facebook-page-qr-code-en.png",
      imageAlt: "QR STUDIO Website form containing a demo shop's Facebook Page URL",
      imageCaption: "Real local product screenshot. DEMO_SHOP_PAGE is a placeholder, not an operating shop's Facebook Page.",
      sections: [
        { title: "Copy the customer-facing Page link", steps: ["Open the intended Facebook Page and verify its name, image and contact details so it is not confused with another business.", "In a browser, copy the Page address. If using an app sharing action, open the copied link in a browser before creating the QR.", "Confirm it opens the Page rather than a personal profile, group, individual post or administrative screen."], paragraphs: [["A Facebook Page is one of the ", {"label": "QR applications for customer communication", "href": "/blog/qr-code-business-marketing-uses"}, ". State that the code opens your Page, and use a separate code for directions or a menu when that is the customer’s main task."], "The demo https://www.facebook.com/DEMO_SHOP_PAGE illustrates the URL field. Replace it with the real Page address and keep the identity customers see consistent with the sign at your counter." ] },
        { title: "Create the Page QR in QR STUDIO", steps: ["Open the creator, select Website and paste the Facebook Page URL.", "Name the code by placement, such as Demo Page - checkout counter. Use separate codes for placements you want to compare.", "Choose a clear design and register or sign in to save it in a workspace.", "Download an allowed format and add a prompt such as Scan for updates from our shop on Facebook." ] },
        { title: "Check the recipient experience", paragraphs: ["Open the direct link and the exported QR on a phone. Confirm the correct Page, contact details and useful content. Test with an appropriate viewer account and, where useful, a private window to see what a signed-out visitor encounters.", "Facebook may require sign-in. Meta's guidance says country or age restrictions limit who can see a Page and make it unavailable when signed out. Someone with appropriate Page access should review the relevant settings. Changing the QR artwork does not change those access conditions." ] },
        { title: "Does scanning automatically like or follow a Page?", paragraphs: ["A Website QR opens the saved Facebook link. Visitors choose their own actions through the interface and access they have. Avoid prompts claiming that scanning automatically follows, likes or sends a message.", "Whether a link opens in an app or browser depends on the device, settings and sign-in state. Ask visitors to verify the shop identity and choose their desired action after opening the Page." ] },
        { title: "Measure a counter sign carefully", paragraphs: ["Use QR STUDIO for visits through each placement code during the selected period. Review follower and interaction data supplied by Facebook to evaluate activity on the Page.", "One person can scan repeatedly or view without following. New followers can also arrive from other sources. Without suitable source attribution, report the metrics separately instead of assigning all follower growth to the counter QR." ] },
        { title: "Common problems and updates", bullets: ["A post URL was copied instead of the Page URL: open and verify it before saving.", "Only an administrator tested access: repeat with an intended recipient.", "The Page address changed or became unavailable: update the existing dynamic Website destination and test the circulating code.", "The sign promises Facebook and Zalo but has one destination: use an accurate prompt or a link list when visitors need a channel choice." ] },
      ],
      related: [{ label: "All guides", href: "/guides" }, { label: "Zalo OA at the counter", href: "/guides/zalo-oa-qr-code" }, { label: "One QR for several links", href: "/guides/qr-code-link-page" }, { label: "Read scan reports", href: "/guides/qr-code-scan-tracking" }, { label: "Plans and limits", href: "/pricing" }],
      sources: [{ label: "Meta: Page country and age restrictions", href: "https://www.facebook.com/help/778445532225441" }],
    },
  },
  "/guides/office-document-qr-code": {
    vi: {
      kind: "guide", task: "CONTENT-OFFICE", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "6 phút đọc",
      title: "Cách tạo mã QR cho file Word, Excel và PowerPoint",
      seoTitle: "Tạo mã QR cho Word, Excel, PowerPoint | QR STUDIO",
      description: "Chia sẻ file Word, Excel hoặc PowerPoint bằng link OneDrive và QR, chọn quyền xem đúng người nhận hoặc xuất PDF để tải lên QR STUDIO.",
      eyebrow: "Chia sẻ tài liệu Office",
      lead: "Lưu file Word, Excel hoặc PowerPoint trên OneDrive, tạo liên kết chia sẻ với quyền phù hợp rồi dán link vào QR Trang web trong QR STUDIO. Người quét mở tài liệu theo quyền của Microsoft. Nếu muốn tải tài liệu trực tiếp lên loại QR PDF, hãy xuất file sang PDF trước.",
      primaryCta: { label: "Tạo QR cho tài liệu Office", href: "/tao-ma-qr-tu-link#tao-qr" },
      secondaryCta: { label: "Xem lựa chọn QR PDF", href: "/pdf-qr-code" },
      image: "/marketing/guides/office-document-qr-code-vi.png",
      imageAlt: "QR Trang web trong QR STUDIO dùng liên kết OneDrive minh họa để chia sẻ tài liệu Office",
      imageCaption: "Ảnh thao tác thật trong môi trường local. DEMO_DOCUMENT là dữ liệu minh họa; thay bằng link chia sẻ OneDrive đã kiểm tra quyền.",
      sections: [
        {
          title: "Chọn link Office hay một bản PDF?",
          table: {
            headers: ["Nhu cầu", "Cách chuẩn bị"],
            rows: [
              ["Khách xem file Word, Excel hoặc PowerPoint đang được quản lý trên OneDrive", "Tạo link chia sẻ và dùng QR Trang web"],
              ["Phát hành bản tài liệu đã chốt, có bố cục cố định", "Xuất PDF, kiểm tra nội dung rồi dùng QR PDF"],
              ["Tạo nhiều QR từ các dòng trong Excel", "Chuẩn bị CSV theo bài Bulk QR; đây là thao tác khác"],
            ],
          },
          paragraphs: [["Nếu người nhận chỉ cần đọc một bản cố định, ", {"label": "hướng dẫn QR cho PDF và tài liệu", "href": "/blog/create-pdf-qr-code"}, " giúp so sánh việc chuyển Office sang PDF với việc chia sẻ link OneDrive hoặc Drive. Chọn theo nhu cầu cập nhật và quyền truy cập, không chỉ theo đuôi file."], "Loại QR PDF của QR STUDIO nhận file PDF. File .docx, .xlsx và .pptx cần được chia sẻ bằng link ở nơi lưu trữ hoặc chuyển thành PDF phù hợp. Đường dẫn ổ đĩa như C:\\TaiLieu\\bang-gia.xlsx chỉ trỏ tới máy của bạn, nên khách không thể dùng nó như một link website."],
        },
        {
          title: "Chuẩn bị tài liệu dành cho người nhận",
          bullets: [
            "Dùng một bản tài liệu được phép chia sẻ với khách, có tên, phiên bản và thông tin liên hệ rõ ràng.",
            "Với Excel, kiểm tra toàn bộ workbook và các sheet trước khi cấp quyền; cân nhắc xuất riêng nội dung cần phát hành sang PDF.",
            "Với Word và PowerPoint, rà soát các phần chưa dành cho khách và kiểm tra bố cục khi xem trên điện thoại.",
            "Chọn người phụ trách file nguồn để việc cập nhật không làm mất quyền hoặc mất link tài liệu đang dùng.",
          ],
        },
        {
          title: "Lấy link chia sẻ OneDrive với quyền phù hợp",
          steps: [
            "Lưu file lên OneDrive hoặc mở tài liệu đã có trên Word, Excel hay PowerPoint web. Chọn Chia sẻ để xem các tùy chọn liên kết.",
            "Chọn đối tượng được mở link theo tùy chọn tài khoản cung cấp: người có liên kết, người trong tổ chức hoặc người cụ thể. Tài khoản tổ chức có thể không cho phép chia sẻ với mọi người.",
            "Chọn quyền xem nếu người nhận chỉ cần đọc, thay vì giữ quyền chỉnh sửa ngoài ý muốn. Áp dụng lựa chọn và sao chép liên kết.",
            "Thử bằng tài khoản người nhận được cấp quyền. Với link dành cho mọi người, thử thêm khi chưa đăng nhập; với file giới hạn, kiểm tra cả người được cấp và người chưa được cấp quyền.",
          ],
          paragraphs: ["Quyền chỉ xem không đồng nghĩa luôn chặn tải xuống. Các lựa chọn chặn tải, yêu cầu đăng nhập hoặc hạn chế chia sẻ phụ thuộc tài khoản và cài đặt Microsoft. Hãy kiểm tra điều kiện thực tế trước khi gửi tài liệu."],
        },
        {
          title: "Tạo QR cho link Word, Excel hoặc PowerPoint",
          steps: [
            "Mở QR STUDIO, chọn Trang web và dán nguyên link chia sẻ OneDrive vào URL.",
            "Đặt tên theo tài liệu và vị trí, chẳng hạn Bảng giá demo - bàn tư vấn. Không dùng URL của màn hình sửa quyền truy cập.",
            "Chọn thiết kế, đăng ký hoặc đăng nhập để lưu vào workspace, rồi tải định dạng được gói hỗ trợ.",
            "Mở link từ QR đã tải trên điện thoại. Xác nhận đúng tên file, phiên bản và quyền, rồi đặt lời mời như Quét để xem bảng giá.",
          ],
          paragraphs: ["Link https://onedrive.live.com/?id=DEMO_DOCUMENT trong ảnh là ví dụ để điền biểu mẫu, không phải tài liệu thật. Sao chép link do OneDrive tạo cho file của bạn; không tự ghép URL theo ví dụ."],
        },
        {
          title: "Cập nhật file và chuyển sang PDF khi cần",
          paragraphs: [
            "Khi sửa tài liệu nguồn, mở lại chính link đã chia sẻ và QR đang dùng để kiểm tra người nhận thấy phiên bản mong muốn. Nếu thay bằng file khác có link khác, cập nhật đích của QR Trang web động và thử lại mã đã phát hành.",
            "Nếu phát hành PDF, xuất các trang, sheet hoặc slide cần thiết, kiểm tra bản PDF rồi tải vào QR PDF. Khi dùng loại PDF đã lưu trữ trong QR STUDIO, các lần thay file sau thực hiện theo hướng dẫn cập nhật PDF. Với mã Trang web trỏ OneDrive, quản lý file và quyền tại OneDrive.",
          ],
        },
        {
          title: "Lỗi thường gặp khi khách mở tài liệu",
          bullets: [
            "Yêu cầu xin quyền: kiểm tra đối tượng chia sẻ và tài khoản người nhận thay vì chỉ thử bằng chủ sở hữu.",
            "Khách có quyền chỉnh sửa ngoài ý muốn: kiểm tra cài đặt link, sửa quyền phù hợp rồi thử lại.",
            "File không đọc thuận tiện trên mobile: đơn giản hóa bản phát hành hoặc dùng PDF đã kiểm tra bố cục.",
            "Báo cáo lượt quét bị gọi là số lượt tải: lượt quét chỉ phản ánh truy cập qua mã; dữ liệu đọc, tải hoặc sửa cần lấy từ hệ thống lưu tài liệu nếu có.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "QR cho Google Drive", href: "/guides/google-drive-qr-code" },
        { label: "Cập nhật PDF giữ QR", href: "/guides/update-pdf-qr-code" },
        { label: "Tạo nhiều QR từ CSV", href: "/guides/bulk-qr-code-csv" },
        { label: "Giá và hạn mức", href: "/pricing" },
      ],
      sources: [
        { label: "Microsoft: chia sẻ file và thư mục trong OneDrive", href: "https://support.microsoft.com/en-us/onedrive/share-files-and-folders-in-microsoft-onedrive" },
        { label: "Microsoft: chia sẻ file mà người nhận không cần đăng nhập", href: "https://support.microsoft.com/en-us/word/share-access-to-a-file-with-no-sign-in-necessary" },
      ],
    },
    en: {
      kind: "guide", task: "CONTENT-OFFICE", publishedAt: "2026-11-12", updatedAt: "2026-11-12", readingTime: "6 min read",
      title: "How to create a QR code for Word, Excel and PowerPoint files",
      seoTitle: "QR codes for Word, Excel and PowerPoint | QR STUDIO",
      description: "Share Office documents through a OneDrive link and QR, select suitable viewing permissions or export a PDF to upload to QR STUDIO.",
      eyebrow: "Share Office documents",
      lead: "Store the Word, Excel or PowerPoint file on OneDrive, create a sharing link with appropriate access and use it in a QR STUDIO Website code. Microsoft controls document access for the visitor. To upload directly to PDF QR content, export the document as PDF first.",
      primaryCta: { label: "Create an Office document QR", href: "/#tao-qr" }, secondaryCta: { label: "Explore PDF QR", href: "/pdf-qr-code" },
      image: "/marketing/guides/office-document-qr-code-en.png",
      imageAlt: "QR STUDIO Website form using a demo OneDrive sharing link for an Office document",
      imageCaption: "Real local screenshot. DEMO_DOCUMENT is a placeholder; replace it with a OneDrive sharing link whose permissions you have checked.",
      sections: [
        { title: "Choose an Office link or a PDF copy", table: { headers: ["Need", "Preparation"], rows: [["View a Word, Excel or PowerPoint file managed in OneDrive", "Create a sharing link and use Website QR"], ["Distribute an approved fixed-layout document", "Export and inspect a PDF, then use PDF QR"], ["Create many QR codes from Excel rows", "Prepare CSV using the Bulk QR guide; this is a separate task"]] }, paragraphs: [["If recipients only need a fixed reading copy, the ", {"label": "PDF and document QR guide", "href": "/blog/create-pdf-qr-code"}, " compares converting Office files to PDF with sharing a OneDrive or Drive link. Choose based on updates and access requirements, rather than the extension alone."], "PDF content accepts PDF files. Share .docx, .xlsx and .pptx files through their storage service, or convert suitable content to PDF. A local disk path such as C:\\Documents\\prices.xlsx refers to your computer and is not a website link customers can open." ] },
        { title: "Prepare the recipient-facing document", bullets: ["Use a version approved for the audience, with a clear title, version and contact details.", "For Excel, inspect the whole workbook and its sheets before sharing; consider a PDF containing only the intended material.", "Review Word and PowerPoint for unfinished content and check their phone layout.", "Assign a source-file owner so updates do not unexpectedly remove access or replace the active link." ] },
        { title: "Copy a OneDrive link with suitable permissions", steps: ["Save the file to OneDrive or open it in Word, Excel or PowerPoint for the web, then choose Share.", "Select the audience your account permits: anyone with the link, people in the organization or specific people. Organization policies may disable broad sharing.", "Choose viewing permission when recipients only need to read, apply the setting and copy the link.", "Test with an allowed viewer. For a public link, test while signed out too; for restricted content, check both an allowed and unauthorized recipient."], paragraphs: ["View permission does not automatically mean downloads are blocked. Download restrictions, sign-in requirements and sharing choices depend on the Microsoft account and configuration. Verify the actual conditions before distribution." ] },
        { title: "Create the Word, Excel or PowerPoint QR", steps: ["Choose Website in QR STUDIO and paste the complete OneDrive sharing URL.", "Name the code for the document and placement, such as Demo price list - advice desk. Avoid permission-management screen URLs.", "Review the design, register or sign in to save the code and download an allowed format.", "Open the exported QR on a phone. Verify document name, version and access, then add a prompt such as Scan for the price list."], paragraphs: ["The screenshot URL https://onedrive.live.com/?id=DEMO_DOCUMENT illustrates the form only. Copy the actual sharing link generated by OneDrive; do not construct a live URL by imitating the placeholder." ] },
        { title: "Update the file or switch to PDF", paragraphs: ["After editing the source, open the same shared link and circulating QR to confirm the intended version. If the replacement file has a different URL, edit the existing dynamic Website destination and test the old artwork again.", "For a PDF release, export the necessary pages, sheets or slides, inspect the PDF and upload it through PDF QR. Later replacements of a QR STUDIO-hosted PDF use the PDF update workflow. A Website code pointing to OneDrive continues to use OneDrive's file and access management." ] },
        { title: "Troubleshoot document access", bullets: ["Access is requested: compare the sharing audience and recipient account instead of testing only as the owner.", "Recipients can edit unexpectedly: review link permissions and retest after correcting them.", "The file is hard to read on mobile: simplify the published version or use an inspected PDF.", "Scans are reported as downloads: scans reflect access through the code; use the document system for reading, downloading or editing data where available." ] },
      ],
      related: [{ label: "All guides", href: "/guides" }, { label: "Google Drive QR", href: "/guides/google-drive-qr-code" }, { label: "Replace a PDF and keep the QR", href: "/guides/update-pdf-qr-code" }, { label: "Bulk QR from CSV", href: "/guides/bulk-qr-code-csv" }, { label: "Plans and limits", href: "/pricing" }],
      sources: [{ label: "Microsoft: share files and folders in OneDrive", href: "https://support.microsoft.com/en-us/onedrive/share-files-and-folders-in-microsoft-onedrive" }, { label: "Microsoft: share without sign-in", href: "https://support.microsoft.com/en-us/word/share-access-to-a-file-with-no-sign-in-necessary" }],
    },
  },
  "/guides/qr-code-png-vs-svg": {
    vi: {
      kind: "guide", task: "CONTENT-EXPORT", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "6 phút đọc",
      title: "Cách tải mã QR PNG hoặc SVG và chọn đúng định dạng",
      seoTitle: "Mã QR PNG hay SVG? Cách tải đúng file | QR STUDIO",
      description: "So sánh QR PNG và SVG, tải file trong QR STUDIO theo gói, kiểm tra logo và tránh làm mờ mã khi đưa vào thiết kế.",
      eyebrow: "Tải và sử dụng file QR",
      lead: "Chọn PNG khi cần ảnh QR để chèn vào công cụ nhận ảnh thông thường; chọn SVG khi cần phóng to hình vector trong phần mềm hỗ trợ. Trong QR STUDIO, lưu mã rồi chọn kích thước và định dạng ở mục Xuất file. Free hỗ trợ PNG/JPEG đến 512 px; SVG thuộc Pro và Premium theo gói hiện hành.",
      primaryCta: { label: "Tạo và tải mã QR", href: "/#tao-qr" },
      secondaryCta: { label: "So sánh định dạng theo gói", href: "/pricing" },
      image: "/marketing/guides/qr-code-png-vs-svg-vi.png",
      imageAlt: "Hộp thoại mã QR đã lưu trong QR STUDIO với các nút kích thước và định dạng PNG, JPEG, SVG, PDF, EPS",
      imageCaption: "Ảnh thao tác thật từ workspace demo gói Pro trong môi trường local, hiển thị mục Xuất file sau khi lưu mã.",
      sections: [
        {
          title: "PNG và SVG khác nhau thế nào?",
          table: {
            headers: ["Tiêu chí", "PNG", "SVG"],
            rows: [
              ["Cách lưu hình", "Ảnh raster gồm các pixel", "Đồ họa vector có thể chứa thêm ảnh raster"],
              ["Khi phóng to", "Có thể thấy vỡ hoặc mờ nếu kéo quá độ phân giải", "Các phần vector có thể co giãn theo kích thước"],
              ["Công cụ nhận file", "Phù hợp nơi chèn ảnh PNG", "Cần phần mềm hoặc nền tảng chấp nhận SVG"],
              ["Nhu cầu thường gặp", "Chèn ảnh QR vào tài liệu hoặc giao diện", "Đưa QR vào bản thiết kế cần thay đổi kích thước"],
            ],
          },
          paragraphs: [["Chọn file là một bước trong ", {"label": "quy trình thiết kế và in QR", "href": "/guides/print-qr-code"}, ". Khi đã biết định dạng nơi in cần, dùng ", {"label": "hướng dẫn kích thước QR", "href": "/blog/qr-code-size-guide"}, " để tính phần lưới và vùng trắng trên bố cục, thay vì suy từ tên định dạng ra khả năng quét."], "PNG dùng nén không mất dữ liệu hình ảnh. SVG mô tả các phần vector, nhưng logo bitmap được nhúng vào SVG vẫn có độ phân giải hữu hạn. Vì vậy, chỉ đổi sang SVG không tự làm một logo nhỏ trở nên sắc nét."],
        },
        {
          title: "Gói nào tải được PNG hoặc SVG?",
          paragraphs: [
            "Theo cấu hình hiện hành, Free cho tải PNG và JPEG tối đa 512×512. Pro và Premium mở các định dạng PNG, JPEG, SVG, PDF, EPS cùng các mức 512, 1024, 2048 và 4096 trong bộ chọn kích thước. Xem Pricing trước khi chọn gói cho một yêu cầu xuất file cụ thể.",
            "Với PNG, kích thước pixel quyết định lượng chi tiết của ảnh xuất. Với SVG, các phần vector vẫn co giãn; kích thước tài liệu xuất không biến logo bitmap thành vector. Nếu phần mềm nhận file không hỗ trợ SVG, chọn một định dạng mà phần mềm đó chấp nhận và thử trong thiết kế thực tế.",
          ],
        },
        {
          title: "Tải PNG và SVG từ một mã đã lưu",
          steps: [
            "Tạo mã, kiểm tra nội dung và thiết kế, rồi đăng ký hoặc đăng nhập để lưu mã vào workspace.",
            "Sau khi tạo thành công, mở mục Xuất file trong hộp thoại của mã vừa lưu. Khi cần tải lại, mở mã đã lưu trong workspace.",
            "Chọn kích thước được gói hỗ trợ. Với ảnh PNG, chọn mức phù hợp với kích thước đặt ảnh trong tài liệu.",
            "Bấm PNG để tải ảnh, hoặc SVG nếu gói hỗ trợ. Giữ file gốc trong thư mục tài sản của chiến dịch.",
            "Chèn file vào công cụ thiết kế, xem lại ở kích thước sử dụng và thử mở đích bằng bản QR cuối cùng.",
          ],
        },
        {
          title: "Tải định dạng khác có làm đổi link hoặc thời hạn QR?",
          paragraphs: [
            "Tải lại cùng mã ở định dạng khác thay đổi file hình bạn nhận, không đổi URL đích hay các tùy chọn của mã đã lưu. Hạn mức và thời gian hoạt động tiếp tục phụ thuộc loại QR, cài đặt và gói; PNG hay SVG không quyết định mã là tĩnh hay động.",
            "Nếu muốn đổi video, tài liệu hoặc website khách mở, sửa đích của QR động thay vì chỉ tải lại file. Sau khi chỉnh thiết kế, hãy tải lại để lấy đúng phiên bản hình mới.",
          ],
        },
        {
          title: "Giữ file rõ khi chuyển cho người thiết kế",
          bullets: [
            "Gửi file tải trực tiếp từ QR STUDIO, kèm đích đến và phiên bản thiết kế để người nhận biết đang dùng mã nào.",
            "Tránh dùng ảnh chụp màn hình của phần xem trước làm file xuất chính, vì vùng chụp và độ phân giải có thể khác yêu cầu sử dụng.",
            "Giữ khoảng trắng xung quanh và hình vuông của mã khi chèn vào bố cục. Không kéo méo riêng chiều ngang hoặc chiều dọc.",
            "Nếu có logo, dùng nguồn logo đủ rõ và xem lại sau khi phần mềm nhận file nhập SVG hoặc xử lý PNG.",
          ],
          paragraphs: ["Không có một kích thước pixel nào tự bảo đảm mọi bản in đều quét được. Vật liệu, kích thước sử dụng, khoảng cách và thiết bị đọc đều cần được thử với bản thiết kế cuối. Bài này hướng dẫn chọn file xuất, không đưa ra một kích thước in áp dụng cho mọi tình huống."],
        },
        {
          title: "Lỗi thường gặp khi tải và dùng QR",
          bullets: [
            "Nút SVG yêu cầu nâng gói: đối chiếu quyền xuất hiện tại ở Pricing hoặc dùng PNG/JPEG trong hạn mức đang có.",
            "Đổi đuôi .png thành .svg nhưng file không mở: đổi tên không chuyển đổi định dạng; tải SVG từ mã đã lưu khi gói hỗ trợ.",
            "PNG bị mờ sau khi phóng lớn: xuất lại ở kích thước được gói hỗ trợ hoặc dùng SVG trong công cụ tương thích.",
            "File rõ nhưng đích sai hoặc hết quyền: mở URL và kiểm tra tài liệu gốc; đổi định dạng ảnh không sửa quyền truy cập.",
          ],
        },
      ],
      related: [
        { label: "Tất cả hướng dẫn", href: "/guides" },
        { label: "Tạo QR đầu tiên", href: "/guides/qr-studio-getting-started" },
        { label: "QR có logo", href: "/guides/qr-code-with-logo" },
        { label: "QR tĩnh và QR động", href: "/guides/static-vs-dynamic-qr-code" },
        { label: "Giá và định dạng xuất", href: "/pricing" },
      ],
      sources: [
        { label: "MDN: các định dạng ảnh, PNG và SVG", href: IMAGE_FORMATS },
        { label: "MDN: nhúng ảnh raster trong SVG", href: SVG_IMAGES },
      ],
    },
    en: {
      kind: "guide", task: "CONTENT-EXPORT", publishedAt: DATE, updatedAt: "2026-11-12", readingTime: "6 min read",
      title: "QR code PNG vs SVG: how to choose and download",
      seoTitle: "QR code PNG vs SVG: choose and download | QR STUDIO",
      description: "Choose PNG or SVG for your QR code, download the right format for your QR STUDIO plan and keep the image clear when adding it to a design.",
      eyebrow: "Download and use your QR file",
      lead: "Choose PNG for tools that accept ordinary image files, or SVG for a scalable vector design in compatible software. In QR STUDIO, save the code, then select a size and format under Export file. Free supports PNG/JPEG up to 512 px; SVG is available on Pro and Premium under the current plans.",
      primaryCta: { label: "Create and download a QR", href: "/#tao-qr" },
      secondaryCta: { label: "Compare export formats by plan", href: "/pricing" },
      image: "/marketing/guides/qr-code-png-vs-svg-en.png",
      imageAlt: "QR STUDIO saved-code dialog with size choices and PNG, JPEG, SVG, PDF and EPS export buttons",
      imageCaption: "Real product screenshot from a local Pro demo workspace, showing export controls after the QR has been saved.",
      sections: [
        {
          title: "What is the difference between PNG and SVG?",
          table: {
            headers: ["Property", "PNG", "SVG"],
            rows: [
              ["Image structure", "Raster image made of pixels", "Vector graphics that can also contain raster images"],
              ["Enlargement", "May look pixelated or soft beyond its resolution", "Vector elements can scale with the design"],
              ["Receiving software", "Suitable where PNG images are accepted", "Requires a tool or platform that accepts SVG"],
              ["Typical use", "Placing a QR image in a document or interface", "Adding a QR to a design that needs resizing"],
            ],
          },
          paragraphs: [["File choice is one part of ", {"label": "designing and printing a QR code", "href": "/guides/print-qr-code"}, ". After confirming the required format, use the ", {"label": "QR size guide", "href": "/blog/qr-code-size-guide"}, " to account for the grid and clear space; a file extension alone does not establish readability."], "PNG uses lossless image compression. SVG describes vector elements, but a bitmap logo embedded inside an SVG still has a finite resolution. Exporting as SVG does not automatically sharpen a small source logo."],
        },
        {
          title: "Which plans include PNG and SVG downloads?",
          paragraphs: [
            "Under the current configuration, Free includes PNG and JPEG downloads up to 512×512. Pro and Premium unlock PNG, JPEG, SVG, PDF and EPS, with 512, 1024, 2048 and 4096 choices in the size selector. Check Pricing before choosing a plan for a particular export requirement.",
            "For PNG, pixel dimensions determine the image's available detail. For SVG, vector elements remain scalable; the document dimensions do not turn an embedded bitmap logo into vector artwork. If the receiving tool cannot import SVG, choose a supported format and test it in the actual layout.",
          ],
        },
        {
          title: "Download PNG and SVG from a saved QR code",
          steps: [
            "Create a QR, check its content and design, then register or sign in to save it to your workspace.",
            "After successful creation, use the export section in the saved-code dialog. To download again later, open that saved code in the workspace.",
            "Select a size supported by your plan. For PNG, choose dimensions suitable for how the image will be placed in your document.",
            "Select PNG to download the image, or SVG if your plan includes it. Keep the original export with your campaign assets.",
            "Import the file into your design tool, review it at the intended size and test the destination using the final QR artwork.",
          ],
        },
        {
          title: "Does the file format change the destination or expiry?",
          paragraphs: [
            "Downloading the same code in another format changes the image file you receive. It does not change the saved destination or code options. Limits and availability still depend on the QR type, settings and plan; choosing PNG or SVG does not make a code static or dynamic.",
            "To change the video, document or website a visitor opens, edit the dynamic QR destination. If you change the visual design, download a fresh file to use the updated artwork.",
          ],
        },
        {
          title: "Keep the QR clear when handing it to a designer",
          bullets: [
            "Send the original QR STUDIO export with its destination and design version so the recipient can identify the correct code.",
            "Use a downloaded export for the artwork: a screenshot of the preview can have a different crop and resolution from the file you need.",
            "Preserve the space around the QR and keep it square. Avoid stretching the width or height independently.",
            "For a branded code, use a clear source logo and inspect it after the receiving software imports the SVG or processes the PNG.",
          ],
          paragraphs: ["A pixel dimension alone cannot guarantee that every printed QR will scan. Material, final size, viewing distance and reading devices need checks using the finished artwork. This guide covers export choices and does not prescribe a universal print size."],
        },
        {
          title: "Troubleshoot common download problems",
          bullets: [
            "SVG asks for an upgrade: check the current export permissions on Pricing or use PNG/JPEG within your existing limits.",
            "A renamed .png file will not open as SVG: renaming an extension does not convert the file. Download SVG from the saved code if your plan supports it.",
            "PNG becomes soft when enlarged: export again at an available larger size or use SVG in compatible software.",
            "The artwork is clear but the destination is wrong or restricted: open the saved URL and check the original document. Changing image formats does not fix access permissions.",
          ],
        },
      ],
      related: [
        { label: "All guides", href: "/guides" },
        { label: "Create your first QR", href: "/guides/qr-studio-getting-started" },
        { label: "QR codes with a logo", href: "/guides/qr-code-with-logo" },
        { label: "Static vs dynamic QR codes", href: "/guides/static-vs-dynamic-qr-code" },
        { label: "Plans and export formats", href: "/pricing" },
      ],
      sources: [
        { label: "MDN: image formats including PNG and SVG", href: IMAGE_FORMATS },
        { label: "MDN: embedding raster images in SVG", href: SVG_IMAGES },
      ],
    },
  },
};
