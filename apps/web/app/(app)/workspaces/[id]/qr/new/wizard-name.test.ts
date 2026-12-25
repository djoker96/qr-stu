import { expect, test } from "bun:test";
import { createInitialWizardState } from "./wizard-model";
import { suggestQrName } from "./wizard-name";

test("website names use the site identifier without tracking, credentials or domain suffixes", () => {
  const { contents } = createInitialWizardState();
  for (const url of [
    "https://qr-stu.com",
    "https://www.QR-STU.com:8443/promo?utm_source=test#top",
    "https://user:password@shop.qr-stu.com.vn/sale",
    "qr-stu.vn",
  ]) {
    contents.url.url = url;
    expect(suggestQrName("url", contents)).toBe("QR-web-qr-stu");
  }
  for (const url of ["", "https://", "invalid-url", "javascript:alert(1)", "ftp://qr-stu.com"]) {
    contents.url.url = url;
    expect(suggestQrName("url", contents)).toBe("");
  }
});

test("PDF suggestions normalize Vietnamese, whitespace, punctuation and draft length", () => {
  const { contents } = createInitialWizardState();
  contents.pdf.title = "Tài liệu 2026";
  expect(suggestQrName("pdf", contents)).toBe("PDF-tai-lieu-2026");
  contents.pdf.title = "  ĐỀ ÁN  —  Đà Nẵng / quý II!  ".normalize("NFD");
  expect(suggestQrName("pdf", contents)).toBe("PDF-de-an-da-nang-quy-ii");
  contents.pdf.title = "  ... ";
  expect(suggestQrName("pdf", contents)).toBe("");
  contents.pdf.title = "Tài liệu ".repeat(50);
  expect(suggestQrName("pdf", contents).length).toBeLessThanOrEqual(120);
  expect(suggestQrName("pdf", contents)).not.toEndWith("-");
});

test("other suggestions only use the selected QR's name or title", () => {
  const { contents } = createInitialWizardState();
  contents.links.title = "Liên kết mới";
  contents.bio.title = "Hồ sơ cá nhân";
  contents.landing.title = "Sự kiện tháng 12";
  contents.gallery.title = "Ảnh cưới";
  contents.vcard.firstName = "Đức";
  contents.vcard.lastName = "Trần";
  contents.menu.restaurantName = "Nhà hàng Á Đông";
  contents.app.appName = "Ứng dụng thử";
  contents.coupon.title = "Ưu đãi 30%";
  contents.coupon.code = "not-the-coupon-code";
  contents.wifi.password = "do-not-include";
  contents.wifi.ssid = "WiFi khách";
  contents.social.title = "Mạng xã hội";
  expect(suggestQrName("links", contents)).toBe("Links-lien-ket-moi");
  expect(suggestQrName("bio", contents)).toBe("Bio-ho-so-ca-nhan");
  expect(suggestQrName("landing", contents)).toBe("Landing-su-kien-thang-12");
  expect(suggestQrName("gallery", contents)).toBe("Gallery-anh-cuoi");
  expect(suggestQrName("vcard", contents)).toBe("vCard-duc-tran");
  expect(suggestQrName("menu", contents)).toBe("Menu-nha-hang-a-dong");
  expect(suggestQrName("app", contents)).toBe("App-ung-dung-thu");
  expect(suggestQrName("coupon", contents)).toBe("Coupon-uu-dai-30");
  expect(suggestQrName("wifi", contents)).toBe("WiFi-wifi-khach");
  expect(suggestQrName("social", contents)).toBe("Social-mang-xa-hoi");
});
