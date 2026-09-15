import { UnsupportedContentTypeError, type ContentFields } from "./content.ts";
import type { QrDesign } from "./design.ts";

export interface HostedPageOptions {
  qrId: string;
  contentType: string;
  content: ContentFields;
  design?: QrDesign | Record<string, unknown>;
  preferredStore?: "apple" | "google" | "amazon";
  previewMode?: boolean;
  locale?: string;
  resolveAssetUrl?: (fileId: string) => string;
}

type QrLabels = {
  lang: string;
  qrCode: string;
  social: string;
  contactInfo: string;
  otherLinks: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  contact: string;
  defaultAvatar: string;
  linkList: string;
  pdfDocument: string;
  viewPdf: string;
  openingPdf: string;
  previewImage: string;
  more: string;
  app: string;
  downloadApp: string;
  downloadFrom: string;
  viewWebsite: string;
  couponCode: string;
  barcode: string;
  validUntil: string;
  useOffer: string;
  terms: string;
  connect: string;
  photoGallery: string;
  menu: string;
  menuSections: string;
  allergens: string;
  openingHours: string;
  closed: string;
};

const VI_LABELS: QrLabels = {
  lang: "vi",
  qrCode: "Mã QR",
  social: "Mạng xã hội",
  contactInfo: "Thông tin liên hệ",
  otherLinks: "Liên kết khác",
  phone: "Điện thoại",
  email: "Email",
  address: "Địa chỉ",
  website: "Website",
  contact: "Liên hệ",
  defaultAvatar: "Ảnh đại diện mặc định",
  linkList: "Danh sách liên kết",
  pdfDocument: "Tài liệu PDF",
  viewPdf: "Xem PDF",
  openingPdf: "Đang mở PDF...",
  previewImage: "Ảnh xem trước",
  more: "Xem thêm",
  app: "Ứng dụng",
  downloadApp: "Tải ứng dụng",
  downloadFrom: "Tải xuống từ",
  viewWebsite: "Xem website",
  couponCode: "Mã giảm giá",
  barcode: "Mã vạch",
  validUntil: "Có hiệu lực đến",
  useOffer: "Sử dụng ưu đãi",
  terms: "Điều kiện áp dụng",
  connect: "Kết nối với chúng tôi",
  photoGallery: "Bộ ảnh",
  menu: "Thực đơn",
  menuSections: "Các nhóm món",
  allergens: "Chất gây dị ứng",
  openingHours: "Giờ mở cửa",
  closed: "Đóng cửa",
};

const LOCALE_OVERRIDES: Record<string, Partial<QrLabels>> = {
  en: { lang: "en", qrCode: "QR code", social: "Social media", contactInfo: "Contact information", otherLinks: "More links", phone: "Phone", address: "Address", contact: "Contact", defaultAvatar: "Default avatar", linkList: "Link list", pdfDocument: "PDF document", viewPdf: "View PDF", openingPdf: "Opening PDF…", previewImage: "Preview image", more: "Learn more", app: "App", downloadApp: "Download app", downloadFrom: "Download from", viewWebsite: "View website", couponCode: "Coupon code", barcode: "Barcode", validUntil: "Valid until", useOffer: "Use offer", terms: "Terms and conditions", connect: "Connect with us", photoGallery: "Photo gallery", menu: "Menu", menuSections: "Menu sections", allergens: "Allergens", openingHours: "Opening hours", closed: "Closed" },
  fr: { lang: "fr", social: "Réseaux sociaux", contactInfo: "Coordonnées", otherLinks: "Autres liens", phone: "Téléphone", address: "Adresse", contact: "Contact", defaultAvatar: "Avatar par défaut", linkList: "Liste de liens", pdfDocument: "Document PDF", viewPdf: "Voir le PDF", openingPdf: "Ouverture du PDF…", more: "En savoir plus", app: "Application", downloadApp: "Télécharger l’application", viewWebsite: "Voir le site", couponCode: "Code promo", validUntil: "Valable jusqu’au", useOffer: "Utiliser l’offre", terms: "Conditions d’utilisation", connect: "Nous contacter", photoGallery: "Galerie photo", menu: "Menu", menuSections: "Sections du menu", allergens: "Allergènes", openingHours: "Horaires", closed: "Fermé" },
  es: { lang: "es", social: "Redes sociales", contactInfo: "Información de contacto", otherLinks: "Más enlaces", phone: "Teléfono", address: "Dirección", contact: "Contacto", defaultAvatar: "Avatar predeterminado", linkList: "Lista de enlaces", pdfDocument: "Documento PDF", viewPdf: "Ver PDF", openingPdf: "Abriendo PDF…", more: "Ver más", app: "Aplicación", downloadApp: "Descargar aplicación", viewWebsite: "Ver sitio web", couponCode: "Código promocional", validUntil: "Válido hasta", useOffer: "Usar oferta", terms: "Condiciones", connect: "Conecta con nosotros", photoGallery: "Galería", menu: "Menú", menuSections: "Secciones del menú", allergens: "Alérgenos", openingHours: "Horario", closed: "Cerrado" },
  de: { lang: "de", social: "Social Media", contactInfo: "Kontaktinformationen", otherLinks: "Weitere Links", phone: "Telefon", address: "Adresse", contact: "Kontakt", defaultAvatar: "Standard-Avatar", linkList: "Linkliste", pdfDocument: "PDF-Dokument", viewPdf: "PDF ansehen", openingPdf: "PDF wird geöffnet…", more: "Mehr erfahren", app: "App", downloadApp: "App herunterladen", viewWebsite: "Website ansehen", couponCode: "Gutscheincode", validUntil: "Gültig bis", useOffer: "Angebot nutzen", terms: "Bedingungen", connect: "Kontakt aufnehmen", photoGallery: "Galerie", menu: "Speisekarte", menuSections: "Menüabschnitte", allergens: "Allergene", openingHours: "Öffnungszeiten", closed: "Geschlossen" },
  ja: { lang: "ja", social: "ソーシャルメディア", contactInfo: "連絡先", otherLinks: "その他のリンク", phone: "電話", address: "住所", contact: "連絡", defaultAvatar: "デフォルトアバター", linkList: "リンク一覧", pdfDocument: "PDFドキュメント", viewPdf: "PDFを見る", openingPdf: "PDFを開いています…", more: "詳しく見る", app: "アプリ", downloadApp: "アプリをダウンロード", viewWebsite: "ウェブサイトを見る", couponCode: "クーポンコード", validUntil: "有効期限", useOffer: "特典を使う", terms: "利用条件", connect: "お問い合わせ", photoGallery: "ギャラリー", menu: "メニュー", menuSections: "メニュー項目", allergens: "アレルゲン", openingHours: "営業時間", closed: "休業" },
  ko: { lang: "ko", social: "소셜 미디어", contactInfo: "연락처", otherLinks: "기타 링크", phone: "전화", address: "주소", contact: "연락", defaultAvatar: "기본 아바타", linkList: "링크 목록", pdfDocument: "PDF 문서", viewPdf: "PDF 보기", openingPdf: "PDF 여는 중…", more: "더 보기", app: "앱", downloadApp: "앱 다운로드", viewWebsite: "웹사이트 보기", couponCode: "쿠폰 코드", validUntil: "유효 기간", useOffer: "혜택 사용", terms: "이용 조건", connect: "문의하기", photoGallery: "갤러리", menu: "메뉴", menuSections: "메뉴 섹션", allergens: "알레르기 유발 성분", openingHours: "영업시간", closed: "휴무" },
  ru: { lang: "ru", social: "Социальные сети", contactInfo: "Контактная информация", otherLinks: "Другие ссылки", phone: "Телефон", address: "Адрес", contact: "Контакты", defaultAvatar: "Аватар по умолчанию", linkList: "Список ссылок", pdfDocument: "PDF-документ", viewPdf: "Открыть PDF", openingPdf: "Открываем PDF…", more: "Подробнее", app: "Приложение", downloadApp: "Скачать приложение", viewWebsite: "Открыть сайт", couponCode: "Промокод", validUntil: "Действует до", useOffer: "Использовать предложение", terms: "Условия", connect: "Свяжитесь с нами", photoGallery: "Галерея", menu: "Меню", menuSections: "Разделы меню", allergens: "Аллергены", openingHours: "Часы работы", closed: "Закрыто" },
};

function labelsForLocale(locale?: string): QrLabels {
  const key = String(locale ?? "vi").toLowerCase().split("-")[0] ?? "vi";
  return { ...VI_LABELS, ...(LOCALE_OVERRIDES[key] ?? {}) };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(value: unknown): string {
  if (typeof value !== "string") return "#";
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? escapeHtml(url.toString())
      : "#";
  } catch {
    return "#";
  }
}

function safeColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : fallback;
}

const BIO_SOCIAL_ASSETS: Record<string, string> = {
  behance: "behance.svg",
  facebook: "facebook.svg",
  instagram: "instagram.svg",
  linkedin: "linkedin.svg",
  messenger: "messenger.svg",
  pinterest: "pinterest.svg",
  soundcloud: "soundcloud.svg",
  spotify: "spotify.svg",
  telegram: "telegram.svg",
  tiktok: "tiktok.svg",
  vimeo: "vimeo.svg",
  wechat: "wechat.svg",
  whatsapp: "whatsapp.svg",
  youtube: "youtube.svg",
};

const BIO_CONTACT_ICONS: Record<string, string> = {
  phone: "Call.svg",
  email: "Message.svg",
  location: "Location.svg",
  globe: "globe-02.svg",
};

function bioText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function bioSocialKey(value: unknown): string {
  return bioText(value).toLowerCase().replace(/[\s_-]/g, "");
}

function bioContactHref(protocol: string, value: string): string {
  return escapeHtml(`${protocol}${encodeURIComponent(value)}`);
}

function renderBioIcon(type: string): string {
  const asset = BIO_CONTACT_ICONS[type] ?? BIO_CONTACT_ICONS.globe!;
  return `<span class="bio-contact-icon-asset" style="--bio-icon-asset:url('/icon/${asset}')" aria-hidden="true"></span>`;
}

function renderBioSocialIcon(platform: string): string {
  const asset = BIO_SOCIAL_ASSETS[bioSocialKey(platform)];
  if (asset) {
    return `<img class="bio-social-icon" src="/social/${asset}" alt="" loading="lazy">`;
  }
  return `<span class="bio-social-icon bio-social-fallback" aria-hidden="true">${escapeHtml(platform.slice(0, 1).toUpperCase())}</span>`;
}

function renderBioSocials(content: ContentFields, labels: QrLabels = VI_LABELS): string {
  const socials = Array.isArray(content.socials) ? content.socials : [];
  const cards = socials
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const social = item as Record<string, unknown>;
      const platform = bioText(social.platform);
      const href = safeHref(social.url);
      if (!platform || href === "#") return "";
      return `<a class="bio-social-card" href="${href}" rel="noopener noreferrer">
        ${renderBioSocialIcon(platform)}
        <span>${escapeHtml(platform)}</span>
        <img class="bio-row-arrow" src="/icon/circle-arrow-right-02.svg" alt="" aria-hidden="true">
      </a>`;
    })
    .join("");
  return cards
    ? `<section class="bio-section" aria-labelledby="bio-social-title"><h2 id="bio-social-title">${labels.social}</h2><div class="bio-social-list">${cards}</div></section>`
    : "";
}

function renderBioContacts(content: ContentFields, labels: QrLabels = VI_LABELS): string {
  const phone = bioText(content.phone);
  const email = bioText(content.email);
  const address = bioText(content.address);
  const website = bioText(content.website);
  const rows = [
    phone
      ? { label: labels.phone, value: phone, icon: "phone", href: bioContactHref("tel:", phone) }
      : undefined,
    email
      ? { label: labels.email, value: email, icon: "email", href: bioContactHref("mailto:", email) }
      : undefined,
    address
      ? {
          label: labels.address,
          value: address,
          icon: "location",
          href: safeHref(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`),
        }
      : undefined,
    website && safeHref(website) !== "#"
      ? { label: labels.website, value: website, icon: "globe", href: safeHref(website) }
      : undefined,
  ].filter(Boolean) as Array<{ label: string; value: string; icon: string; href: string }>;

  const customFields = Array.isArray(content.contactFields)
    ? content.contactFields
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const field = item as Record<string, unknown>;
          const label = bioText(field.label);
          const value = bioText(field.value);
          if (!label || !value) return "";
          return `<div class="bio-contact-row"><span class="bio-contact-icon" aria-hidden="true">${renderBioIcon("globe")}</span><span class="bio-contact-copy"><small>${escapeHtml(label)}</small><span>${escapeHtml(value)}</span></span></div>`;
        })
        .join("")
    : "";

  const contactRows = rows
    .map(
      (row) => `<a class="bio-contact-row" href="${row.href}"${row.icon === "globe" ? ' rel="noopener noreferrer"' : ""}>
        <span class="bio-contact-icon">${renderBioIcon(row.icon)}</span>
        <span class="bio-contact-copy"><small>${row.label}</small><span>${escapeHtml(row.value)}</span></span>
      </a>`,
    )
    .join("");
  const body = contactRows + customFields;
  return body
    ? `<section class="bio-section" aria-labelledby="bio-contact-title"><h2 id="bio-contact-title">${labels.contactInfo}</h2><div class="bio-contact-list">${body}</div></section>`
    : "";
}

function renderBioLinks(content: ContentFields, labels: QrLabels = VI_LABELS): string {
  const links = Array.isArray(content.links) ? content.links : [];
  const cards = links
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const link = item as Record<string, unknown>;
      const label = bioText(link.label);
      const href = safeHref(link.url);
      if (!label || href === "#") return "";
      return `<a class="bio-link-card" href="${href}" rel="noopener noreferrer"><span>${escapeHtml(label)}</span><img class="bio-row-arrow" src="/icon/circle-arrow-right-02.svg" alt="" aria-hidden="true"></a>`;
    })
    .join("");
  return cards
    ? `<section class="bio-section" aria-labelledby="bio-links-title"><h2 id="bio-links-title">${labels.otherLinks}</h2><div class="bio-link-list">${cards}</div></section>`
    : "";
}

function renderSocials(value: unknown, labels: QrLabels = VI_LABELS): string {
  if (!Array.isArray(value) || value.length === 0) return "";
  return `<nav class="socials" aria-label="${labels.social}">${value
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const social = item as Record<string, unknown>;
      return `<a href="${safeHref(social.url)}" rel="noopener noreferrer">${escapeHtml(social.platform)}</a>`;
    })
    .join("")}</nav>`;
}

function renderLinkAvatar(
  qrId: string,
  fileId: unknown,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  if (fileId) {
    return `<img class="link-avatar" src="${assetUrl(qrId, fileId, resolveAssetUrl)}" alt="">`;
  }
  return `<div class="link-avatar link-avatar-placeholder" role="img" aria-label="${labels.defaultAvatar}"><span class="link-avatar-globe" aria-hidden="true"></span></div>`;
}

function renderLinks(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const links = Array.isArray(content.links) ? content.links : [];
  const headerColor = safeColor(content.headerColor, "#15C654");
  return `<header class="links-hero" style="background:${headerColor}">
    ${renderLinkAvatar(qrId, content.avatarFileId, resolveAssetUrl, labels)}
  </header>
  <section class="links-content">
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p>${escapeHtml(content.description)}</p>` : ""}
    <section class="link-list" aria-label="${labels.linkList}">
      ${links
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const link = item as Record<string, unknown>;
          return `<a class="link-card" href="${safeHref(link.url)}" rel="noopener noreferrer"><span>${escapeHtml(link.label)}</span><span class="link-card-arrow" aria-hidden="true">→</span></a>`;
        })
        .join("")}
    </section>
    ${renderSocials(content.socials, labels)}
  </section>`;
}

function renderBio(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const buttonColor = safeColor(content.contactButtonColor, "#15C654");
  const iconColor = safeColor(content.contactIconColor, "#141B34");
  const coverSrc = content.coverFileId
    ? assetUrl(qrId, content.coverFileId, resolveAssetUrl)
    : "/cover-default.png";
  const avatarSrc = content.avatarFileId
    ? assetUrl(qrId, content.avatarFileId, resolveAssetUrl)
    : "/avatar-default.png";
  const actions = [
    bioText(content.phone)
      ? { label: labels.phone, href: bioContactHref("tel:", bioText(content.phone)), icon: "phone" }
      : undefined,
    bioText(content.email)
      ? { label: labels.email, href: bioContactHref("mailto:", bioText(content.email)), icon: "email" }
      : undefined,
    bioText(content.address)
      ? {
          label: labels.address,
          href: safeHref(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bioText(content.address))}`),
          icon: "location",
        }
      : undefined,
    bioText(content.website) && safeHref(content.website) !== "#"
      ? { label: labels.website, href: safeHref(content.website), icon: "globe" }
      : undefined,
  ].filter(Boolean) as Array<{ label: string; href: string; icon: string }>;
  return `<article class="bio-profile" style="--bio-button:${buttonColor};--bio-icon:${iconColor}">
    <img class="bio-cover" src="${coverSrc}" alt="" loading="eager">
    <header class="bio-header">
      <img class="bio-avatar" src="${avatarSrc}" alt="" loading="eager">
      <h1>${escapeHtml(content.title)}</h1>
      ${content.profession ? `<p class="bio-profession">${escapeHtml(content.profession)}</p>` : ""}
    </header>
    ${actions.length ? `<nav class="bio-contact-actions" aria-label="${labels.contact}">${actions.map((action) => `<a href="${action.href}" aria-label="${action.label}">${renderBioIcon(action.icon)}</a>`).join("")}</nav>` : ""}
    ${content.description ? `<p class="bio-description">${escapeHtml(content.description)}</p>` : ""}
    ${renderBioSocials(content, labels)}
    ${renderBioContacts(content, labels)}
    ${renderBioLinks(content, labels)}
  </article>`;
}

function assetUrl(
  qrId: string,
  fileId: unknown,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  if (typeof fileId !== "string" || !fileId) return "#";
  return escapeHtml(
    resolveAssetUrl?.(fileId) ??
      `/api/public/qr/${encodeURIComponent(qrId)}/files/${encodeURIComponent(fileId)}`,
  );
}

function renderPdf(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  previewMode = false,
  labels: QrLabels = VI_LABELS,
): string {
  const title = typeof content.title === "string" && content.title.trim()
    ? content.title.trim()
    : labels.pdfDocument;
  const shortDescription = typeof content.shortDescription === "string"
    ? content.shortDescription.trim()
    : typeof content.company === "string"
      ? content.company.trim()
      : "";
  const description = typeof content.description === "string"
    ? content.description.trim()
    : "";
  const backgroundColor = safeColor(content.backgroundColor, "#ED714F");
  const buttonColor = safeColor(content.buttonColor, "#ED714F");
  const thumbnailSrc = typeof content.thumbnailFileId === "string" && content.thumbnailFileId
    ? assetUrl(qrId, content.thumbnailFileId, resolveAssetUrl)
    : "/pdf-default.png";
  const buttonLabel = typeof content.buttonLabel === "string" && content.buttonLabel.trim()
    ? content.buttonLabel.trim()
    : labels.viewPdf;
  const website = typeof content.websiteUrl === "string" && safeHref(content.websiteUrl) !== "#"
    ? `<a class="pdf-legacy-link" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">${escapeHtml(content.websiteUrl)}</a>`
    : "";

  return `<article class="pdf-preview" style="--pdf-background:${backgroundColor};--pdf-button:${buttonColor}">
    <header class="pdf-header">
      <h1>${escapeHtml(title)}</h1>
      ${shortDescription ? `<p class="pdf-short-description">${escapeHtml(shortDescription)}</p>` : ""}
      ${description ? `<p class="pdf-description">${escapeHtml(description)}</p>` : ""}
    </header>
    <section class="pdf-card" aria-label="${labels.pdfDocument}">
      <img class="pdf-thumbnail" src="${thumbnailSrc}" alt="${labels.previewImage} ${escapeHtml(title)}" loading="eager">
      <a class="pdf-open-button" data-pdf-open href="${assetUrl(qrId, content.fileId, resolveAssetUrl)}"${previewMode ? "" : ' rel="noopener noreferrer"'}>
        <img class="pdf-open-icon" src="/icon/show.svg" alt="" aria-hidden="true">
        <span>${escapeHtml(buttonLabel)}</span>
      </a>
      ${website}
    </section>
    <div class="pdf-loading" role="status" aria-live="polite" aria-busy="true">
      <span class="pdf-loading-spinner" aria-hidden="true"></span>
      <span>${labels.openingPdf}</span>
    </div>
  </article>`;
}

function renderGallery(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const images = Array.isArray(content.imageFileIds)
    ? content.imageFileIds
    : [];
  return `<header class="hero">
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p>${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="gallery" aria-label="${labels.photoGallery}">
    ${images.map((fileId, index) => `<img src="${assetUrl(qrId, fileId, resolveAssetUrl)}" alt="${labels.previewImage} ${index + 1}" loading="lazy">`).join("")}
  </section>
  ${content.websiteUrl ? `<a class="primary-action gallery-action" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">${labels.more}</a>` : ""}`;
}

function renderVcard(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const phones = Array.isArray(content.phones) ? content.phones : [];
  const emails = Array.isArray(content.emails) ? content.emails : [];
  const websites = Array.isArray(content.websites) ? content.websites : [];
  const name = [content.firstName, content.lastName]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" ");
  return `<article class="profile-card">
    ${content.avatarFileId ? `<img class="avatar" src="${assetUrl(qrId, content.avatarFileId, resolveAssetUrl)}" alt="${name}">` : ""}
    <h1>${name}</h1>
    ${content.jobTitle ? `<p class="role">${escapeHtml(content.jobTitle)}${content.company ? ` · ${escapeHtml(content.company)}` : ""}</p>` : ""}
    ${content.summary ? `<p class="lede">${escapeHtml(content.summary)}</p>` : ""}
    <section class="contact-list" aria-label="${labels.contactInfo}">
      ${phones
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const phone = item as Record<string, unknown>;
          return `<a href="${escapeHtml(`tel:${String(phone.value ?? "")}`)}"><small>${escapeHtml(phone.label || labels.phone)}</small>${escapeHtml(phone.value)}</a>`;
        })
        .join("")}
      ${emails
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const email = item as Record<string, unknown>;
          return `<a href="${escapeHtml(`mailto:${String(email.value ?? "")}`)}"><small>${escapeHtml(email.label || labels.email)}</small>${escapeHtml(email.value)}</a>`;
        })
        .join("")}
      ${websites
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const website = item as Record<string, unknown>;
          return `<a href="${safeHref(website.value)}" rel="noopener noreferrer"><small>${escapeHtml(website.label || labels.website)}</small>${escapeHtml(website.value)}</a>`;
        })
        .join("")}
    </section>
    ${content.address ? `<p class="address">${escapeHtml(content.address)}</p>` : ""}
    ${renderSocials(content.socials, labels)}
  </article>`;
}

const DAY_LABELS: Record<string, string> = {
  monday: "Thứ Hai",
  tuesday: "Thứ Ba",
  wednesday: "Thứ Tư",
  thursday: "Thứ Năm",
  friday: "Thứ Sáu",
  saturday: "Thứ Bảy",
  sunday: "Chủ Nhật",
};

const DAY_LABELS_BY_LOCALE: Record<string, Record<string, string>> = {
  vi: DAY_LABELS,
  en: { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" },
  fr: { monday: "Lundi", tuesday: "Mardi", wednesday: "Mercredi", thursday: "Jeudi", friday: "Vendredi", saturday: "Samedi", sunday: "Dimanche" },
  es: { monday: "Lunes", tuesday: "Martes", wednesday: "Miércoles", thursday: "Jueves", friday: "Viernes", saturday: "Sábado", sunday: "Domingo" },
  de: { monday: "Montag", tuesday: "Dienstag", wednesday: "Mittwoch", thursday: "Donnerstag", friday: "Freitag", saturday: "Samstag", sunday: "Sonntag" },
  ja: { monday: "月曜日", tuesday: "火曜日", wednesday: "水曜日", thursday: "木曜日", friday: "金曜日", saturday: "土曜日", sunday: "日曜日" },
  ko: { monday: "월요일", tuesday: "화요일", wednesday: "수요일", thursday: "목요일", friday: "금요일", saturday: "토요일", sunday: "일요일" },
  ru: { monday: "Понедельник", tuesday: "Вторник", wednesday: "Среда", thursday: "Четверг", friday: "Пятница", saturday: "Суббота", sunday: "Воскресенье" },
};

const STORE_LABELS: Record<string, string> = {
  apple: "App Store",
  google: "Google Play",
  amazon: "Amazon Appstore",
};

const STORE_ICONS: Record<string, string> = {
  apple: '<svg class="store-icon store-icon-apple" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M11.182.008C11.148-.03 9.923.023 8.857 1.18c-1.066 1.156-.902 2.482-.878 2.516s1.52.087 2.475-1.258.762-2.391.728-2.43m3.314 11.733c-.048-.096-2.325-1.234-2.113-3.422s1.675-2.789 1.698-2.854-.597-.79-1.254-1.157a3.7 3.7 0 0 0-1.563-.434c-.108-.003-.483-.095-1.254.116-.508.139-1.653.589-1.968.607-.316.018-1.256-.522-2.267-.665-.647-.125-1.333.131-1.824.328-.49.196-1.422.754-2.074 2.237-.652 1.482-.311 3.83-.067 4.56s.625 1.924 1.273 2.796c.576.984 1.34 1.667 1.659 1.899s1.219.386 1.843.067c.502-.308 1.408-.485 1.766-.472.357.013 1.061.154 1.782.539.571.197 1.111.115 1.652-.105.541-.221 1.324-1.059 2.238-2.758q.52-1.185.473-1.282"/></svg>',
  google: '<svg class="store-icon store-icon-google" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d2ff" d="M3 2.7v18.6L13.5 12 3 2.7Z"/><path fill="#00e676" d="m3 2.7 12.9 7.2-2.4 2.1L3 2.7Z"/><path fill="#ffca28" d="m3 21.3 12.9-7.2-2.4-2.1L3 21.3Z"/><path fill="#ff3d71" d="m15.9 9.9 4 2.2c.4.2.4.6 0 .8l-4 2.2-2.4-3.1 2.4-2.1Z"/></svg>',
};

function renderApp(
  qrId: string,
  content: ContentFields,
  preferredStore?: HostedPageOptions["preferredStore"],
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const stores = Array.isArray(content.stores)
    ? content.stores.filter(
        (value): value is Record<string, unknown> =>
          Boolean(value) && typeof value === "object",
      )
    : [];
  const orderedStores = preferredStore
    ? [...stores].sort(
        (left, right) =>
          Number(right.platform === preferredStore) -
          Number(left.platform === preferredStore),
      )
    : stores;

  return `<article class="app-card">
    ${content.logoFileId ? `<img class="app-logo" src="${assetUrl(qrId, content.logoFileId, resolveAssetUrl)}" alt="${escapeHtml(content.appName)}">` : ""}
    <p class="eyebrow">${labels.app}</p>
    <h1>${escapeHtml(content.appName)}</h1>
    ${content.developer ? `<p class="role">${escapeHtml(content.developer)}</p>` : ""}
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
    <section class="store-list" aria-label="${labels.downloadApp}">
      ${orderedStores
        .map((store) => {
          const platform = String(store.platform);
          return `<a href="${safeHref(store.url)}" rel="noopener noreferrer">${STORE_ICONS[platform] || ""}<span><small>${labels.downloadFrom}</small><strong>${escapeHtml(STORE_LABELS[platform] || platform)}</strong></span></a>`;
        })
        .join("")}
    </section>
    ${content.websiteUrl ? `<a class="text-link" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">${labels.viewWebsite}</a>` : ""}
  </article>`;
}

function formatIsoDate(value: unknown, locale = "vi"): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return "";
  if (locale !== "vi") {
    return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${value}T00:00:00.000Z`),
    );
  }
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function renderCoupon(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const validUntil = formatIsoDate(content.validUntil, labels.lang);
  return `<article class="coupon-card">
    ${content.imageFileId ? `<img class="coupon-image" src="${assetUrl(qrId, content.imageFileId, resolveAssetUrl)}" alt="">` : ""}
    <div class="coupon-copy">
      ${content.company ? `<p class="eyebrow">${escapeHtml(content.company)}</p>` : ""}
      ${content.badge ? `<span class="coupon-badge">${escapeHtml(content.badge)}</span>` : ""}
      <h1>${escapeHtml(content.title)}</h1>
      ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
      <section class="coupon-code" aria-label="${labels.couponCode}">
        <small>${escapeHtml(content.revealLabel || labels.couponCode)}</small>
        ${content.code ? `<strong>${escapeHtml(content.code)}</strong>` : ""}
      ${content.barcodeFileId ? `<img src="${assetUrl(qrId, content.barcodeFileId, resolveAssetUrl)}" alt="${labels.barcode}">` : ""}
      </section>
      ${validUntil ? `<p class="valid-until">${labels.validUntil} <strong>${validUntil}</strong></p>` : ""}
      ${content.ctaUrl ? `<a class="primary-action" href="${safeHref(content.ctaUrl)}" rel="noopener noreferrer">${escapeHtml(content.ctaLabel || labels.useOffer)}</a>` : ""}
      ${content.terms ? `<details class="terms"><summary>${labels.terms}</summary><p>${escapeHtml(content.terms)}</p></details>` : ""}
      ${content.address ? `<p class="address">${escapeHtml(content.address)}</p>` : ""}
    </div>
  </article>`;
}

function renderSocial(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const images = Array.isArray(content.imageFileIds)
    ? content.imageFileIds
    : [];
  return `<header class="social-hero">
    <p class="eyebrow">${labels.connect}</p>
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
  </header>
  ${images.length > 0 ? `<section class="social-gallery" aria-label="${labels.photoGallery}">${images.map((fileId, index) => `<img src="${assetUrl(qrId, fileId, resolveAssetUrl)}" alt="${labels.previewImage} ${index + 1}" loading="lazy">`).join("")}</section>` : ""}
  ${renderSocials(content.socials, labels)}`;
}

function renderMenu(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
  labels: QrLabels = VI_LABELS,
): string {
  const sections = Array.isArray(content.sections) ? content.sections : [];
  const openingHours = Array.isArray(content.openingHours)
    ? content.openingHours
    : [];
  const contacts =
    content.contacts && typeof content.contacts === "object"
      ? (content.contacts as Record<string, unknown>)
      : {};

  return `<header class="menu-hero">
    ${content.logoFileId ? `<img class="menu-logo" src="${assetUrl(qrId, content.logoFileId, resolveAssetUrl)}" alt="">` : ""}
    <p class="eyebrow">${labels.menu}</p>
    <h1>${escapeHtml(content.restaurantName)}</h1>
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="menu-sections" aria-label="${labels.menuSections}">
    ${sections
      .map((sectionValue) => {
        if (!sectionValue || typeof sectionValue !== "object") return "";
        const section = sectionValue as Record<string, unknown>;
        const items = Array.isArray(section.items) ? section.items : [];
        return `<article class="menu-section">
        <header><h2>${escapeHtml(section.name)}</h2>${section.description ? `<p>${escapeHtml(section.description)}</p>` : ""}</header>
        <div class="menu-items">${items
          .map((itemValue) => {
            if (!itemValue || typeof itemValue !== "object") return "";
            const item = itemValue as Record<string, unknown>;
            const allergens = Array.isArray(item.allergens)
              ? item.allergens
              : [];
            return `<div class="menu-item">
            ${item.imageFileId ? `<img src="${assetUrl(qrId, item.imageFileId, resolveAssetUrl)}" alt="${escapeHtml(item.name)}" loading="lazy">` : ""}
            <div class="menu-item-copy">
              <div class="menu-item-title"><h3>${escapeHtml(item.name)}</h3>${item.price ? `<strong>${escapeHtml(item.price)}</strong>` : ""}</div>
              ${item.translatedName ? `<p class="translated">${escapeHtml(item.translatedName)}</p>` : ""}
              ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}
              ${allergens.length > 0 ? `<div class="allergens" aria-label="${labels.allergens}">${allergens.map((allergen) => `<span>${escapeHtml(allergen)}</span>`).join("")}</div>` : ""}
            </div>
          </div>`;
          })
          .join("")}</div>
      </article>`;
      })
      .join("")}
  </section>
  ${
    openingHours.length > 0
      ? `<section class="info-card"><h2>${labels.openingHours}</h2><dl class="hours">${openingHours
          .map((value) => {
            if (!value || typeof value !== "object") return "";
            const hours = value as Record<string, unknown>;
            const time = hours.closed
              ? labels.closed
              : `${escapeHtml(hours.from)} – ${escapeHtml(hours.to)}`;
            const dayLabels = DAY_LABELS_BY_LOCALE[labels.lang] ?? DAY_LABELS;
            return `<div><dt>${escapeHtml(dayLabels[String(hours.day)] || hours.day)}</dt><dd>${time}</dd></div>`;
          })
          .join("")}</dl></section>`
      : ""
  }
  ${
    Object.keys(contacts).length > 0
      ? `<section class="info-card contact-actions"><h2>${labels.contact}</h2>
    ${contacts.phone ? `<a href="${escapeHtml(`tel:${String(contacts.phone)}`)}">${escapeHtml(contacts.phone)}</a>` : ""}
    ${contacts.email ? `<a href="${escapeHtml(`mailto:${String(contacts.email)}`)}">${escapeHtml(contacts.email)}</a>` : ""}
    ${contacts.website ? `<a href="${safeHref(contacts.website)}" rel="noopener noreferrer">${escapeHtml(contacts.website)}</a>` : ""}
  </section>`
      : ""
  }
  ${renderSocials(content.socials, labels)}`;
}

export function renderHostedQrPage(options: HostedPageOptions): string {
  const labels = labelsForLocale(options.locale);
  const foreground = safeColor(options.design?.foreground, "#17202a");
  const background = safeColor(options.design?.background, "#f5f1e8");
  const fontFamily = options.previewMode
    ? '"Inter","Noto Sans","Segoe UI",sans-serif'
    : '"Avenir Next","Trebuchet MS",sans-serif';
  let body: string;

  switch (options.contentType) {
    case "social":
      body = renderSocial(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "coupon":
      body = renderCoupon(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "app":
      body = renderApp(
        options.qrId,
        options.content,
        options.preferredStore,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "menu":
      body = renderMenu(options.qrId, options.content, options.resolveAssetUrl, labels);
      break;
    case "vcard":
      body = renderVcard(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "gallery":
      body = renderGallery(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "pdf":
      body = renderPdf(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        options.previewMode,
        labels,
      );
      break;
    case "links":
      body = renderLinks(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    case "bio":
      body = renderBio(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
        labels,
      );
      break;
    default:
      throw new UnsupportedContentTypeError(options.contentType);
  }

  return `<!doctype html>
<html lang="${labels.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${escapeHtml(options.content.title || labels.qrCode)}</title>
  <style>
    :root{color-scheme:light;--accent:${foreground};--paper:${background};--ink:#17202a;--muted:#657078}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;background:linear-gradient(160deg,var(--paper),#fff 70%);color:var(--ink);font-family:${fontFamily}}
    body[data-content-type="links"]{background:#fff}
    .page{width:min(100%,680px);min-height:100vh;margin:0 auto;padding:clamp(28px,7vw,64px) 20px 48px}
    .hero{text-align:center;margin:0 auto 28px;max-width:560px}
    h1{margin:0;font-size:clamp(30px,8vw,52px);line-height:1.05;letter-spacing:-.04em}
    .hero p{margin:14px 0 0;color:var(--muted);font-size:16px;line-height:1.6}
    .link-avatar{width:104px;height:104px;margin:0 auto 20px;border:6px solid #fff;border-radius:30px;object-fit:cover;box-shadow:0 18px 42px rgba(23,32,42,.14)}
    body[data-content-type="bio"]{background:#fff}
    .page-bio{width:min(100%,390px);padding:0 0 40px;background:#fff}
    .bio-profile{--bio-button:#15C654;--bio-icon:#141B34;overflow:hidden;background:#fff;color:#141414}
    .bio-cover{display:block;width:100%;height:188px;margin:0;object-fit:cover;background:#e8e8e8}
    .bio-header{padding:0 24px;text-align:center}
    .bio-avatar{display:block;width:96px;height:96px;margin:-48px auto 14px;border:6px solid #fff;border-radius:50%;object-fit:cover;box-shadow:0 7px 18px rgba(20,27,52,.12)}
    .bio-header h1{margin:0;font-size:24px;font-weight:700;line-height:1.2;letter-spacing:-.025em}
    .bio-profession{margin:7px 0 0;color:#6f6f6f;font-size:14px;line-height:1.45}
    .bio-contact-actions{display:flex;justify-content:center;gap:10px;width:max-content;max-width:calc(100% - 48px);margin:22px auto 0;padding:8px 12px;border:1px solid #ededed;border-radius:999px;background:#fff;box-shadow:0 6px 18px rgba(20,27,52,.06)}
    .bio-contact-actions a{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:var(--bio-button);color:var(--bio-icon);text-decoration:none;transition:transform .15s ease,filter .15s ease}
    .bio-contact-actions a:hover,.bio-contact-actions a:focus-visible{filter:brightness(.96);outline:3px solid color-mix(in srgb,var(--bio-button) 30%,transparent);outline-offset:2px;transform:translateY(-1px)}
    .bio-contact-icon-asset{display:block;width:20px;height:20px;background:currentColor;-webkit-mask-image:var(--bio-icon-asset);mask-image:var(--bio-icon-asset);-webkit-mask-position:center;mask-position:center;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:contain;mask-size:contain}
    .bio-contact-actions .bio-contact-icon-asset{width:24px;height:24px}
    .bio-description{margin:22px 24px 0;color:#656565;font-size:14px;line-height:1.65;text-align:center}
    .bio-section{margin:30px 24px 0}
    .bio-section h2{margin:0 0 13px;font-size:18px;font-weight:700;line-height:1.25;letter-spacing:-.02em}
    .bio-social-list,.bio-link-list,.bio-contact-list{display:grid;gap:10px}
    .bio-social-card,.bio-link-card{display:grid;grid-template-columns:32px minmax(0,1fr) 24px;align-items:center;gap:12px;min-height:58px;border:1px solid #ececec;border-radius:13px;background:#fff;padding:10px 12px;color:#202020;text-align:left;text-decoration:none;box-shadow:0 3px 10px rgba(20,27,52,.025)}
    .bio-social-card:focus-visible,.bio-link-card:focus-visible{outline:3px solid color-mix(in srgb,var(--bio-button) 30%,transparent);outline-offset:2px}
    .bio-link-card{grid-template-columns:minmax(0,1fr) 24px;padding:0 14px}
    .bio-social-card>span,.bio-link-card>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:600}
    .bio-social-icon{display:block;width:32px;height:32px;object-fit:contain}
    .bio-social-fallback{display:grid;place-items:center;border-radius:50%;background:#f1f1f1;color:#555;font-size:14px;font-weight:700}
    .bio-row-arrow{display:block;width:24px;height:24px;opacity:.72}
    .bio-contact-list{gap:0;border:1px solid #ececec;border-radius:13px;overflow:hidden;background:#fff}
    .bio-contact-row{display:flex;align-items:center;gap:11px;min-height:60px;padding:10px 12px;color:#202020;text-align:left;text-decoration:none}
    .bio-contact-row+.bio-contact-row{border-top:1px solid #eeeeee}
    .bio-contact-icon{display:grid;flex:none;place-items:center;width:32px;height:32px;border-radius:50%;background:#f2f2f2;color:#141b34}
    .bio-contact-copy{display:grid;min-width:0;gap:3px}
    .bio-contact-copy small{color:#737373;font-size:11px;font-weight:600;line-height:1.2}
    .bio-contact-copy>span{overflow-wrap:anywhere;font-size:14px;line-height:1.35}
    .link-list{display:grid;gap:12px}
    .link-card{display:block;padding:17px 20px;border:1px solid color-mix(in srgb,var(--accent) 24%,transparent);border-radius:16px;background:rgba(255,255,255,.86);color:var(--ink);font-weight:700;text-align:center;text-decoration:none;box-shadow:0 12px 30px rgba(23,32,42,.07)}
    .link-card:focus-visible,.link-card:hover{outline:3px solid color-mix(in srgb,var(--accent) 28%,transparent);outline-offset:2px}
    .page-links{width:min(100%,680px);padding:0 0 32px;background:#fff}
    .links-hero{position:relative;height:106px;background:#15C654}
    .page-links .link-avatar{position:absolute;left:50%;bottom:-53px;width:106px;height:106px;margin:0;transform:translateX(-50%);border:10px solid #fff;border-radius:50%;box-shadow:0 8px 18px rgba(23,32,42,.12)}
    .link-avatar-placeholder{display:grid;place-items:center;background:#dedede;color:#26303a}
    .link-avatar-globe{position:relative;width:31px;height:31px;border:2px solid currentColor;border-radius:50%;background:linear-gradient(currentColor,currentColor) center/100% 2px no-repeat}
    .link-avatar-globe::before{content:"";position:absolute;inset:2px 8px;border:2px solid currentColor;border-top:0;border-bottom:0;border-radius:50%}
    .links-content{padding:78px 24px 0;text-align:center}
    .links-content h1{margin:0;color:#151515;font-size:24px;font-weight:700;line-height:1.15;letter-spacing:-.025em}
    .links-content>p{max-width:280px;margin:10px auto 0;color:#727272;font-size:14px;line-height:1.35}
    .page-links .link-list{gap:16px;margin-top:32px}
    .page-links .link-card{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px;padding:0 16px;border:1px solid #d7d7d7;border-radius:9px;background:#fbfbfb;color:#2f2f2f;font-size:16px;font-weight:400;text-align:left;box-shadow:none}
    .page-links .link-card>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .link-card-arrow{display:grid;flex:none;place-items:center;width:22px;height:22px;border:1px solid #bdbdbd;border-radius:50%;color:#8a8a8a;font-family:Arial,sans-serif;font-size:18px;line-height:1}
    .page-links .socials{margin-top:24px}
    .socials{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:28px}
    .socials a{border-radius:999px;background:var(--accent);color:#fff;padding:9px 14px;font-size:13px;font-weight:700;text-decoration:none}
    body[data-content-type="pdf"]{background:#fff}
    .page-pdf{width:min(100%,320px);min-height:693px;padding:0 0 32px;background:#fff}
    .pdf-preview{position:relative;min-height:693px;overflow:hidden;background:#fff;color:#141414;--pdf-background:#ED714F;--pdf-button:#ED714F}
    .pdf-preview::before{content:"";position:absolute;inset:0 0 auto;height:315px;background:var(--pdf-background);clip-path:polygon(0 0,100% 0,100% 77%,50% 100%,0 77%)}
    .pdf-header{position:relative;z-index:1;padding:56px 32px 0;color:#fff;text-align:center}
    .pdf-header h1{margin:0;font-size:24px;font-weight:700;line-height:1.2;letter-spacing:-.025em}
    .pdf-short-description{margin:9px 0 0;font-size:14px;line-height:1.35}
    .pdf-description{margin:14px auto 0;max-width:256px;font-size:12px;line-height:1.45;opacity:.92}
    .pdf-card{position:relative;z-index:1;display:grid;justify-items:center;width:256px;margin:44px auto 0;border:1px solid #dedede;border-radius:8px;background:#fff;padding:20px 16px 18px;box-shadow:0 7px 18px rgba(20,20,20,.08)}
    .pdf-thumbnail{display:block;width:139px;height:172px;object-fit:contain;background:#fff}
    .pdf-open-button{display:flex;align-items:center;justify-content:center;gap:8px;width:208px;height:48px;margin-top:20px;border-radius:7px;background:var(--pdf-button);color:#fff;font-size:14px;font-weight:700;text-decoration:none}
    .pdf-open-icon{display:block;width:20px;height:20px}
    .pdf-legacy-link{margin-top:12px;color:#707070;font-size:12px;overflow-wrap:anywhere}
    .pdf-loading{display:none;position:fixed;inset:0;z-index:10;place-items:center;gap:10px;background:color-mix(in srgb,var(--pdf-background) 92%,#fff);color:#fff;font-size:15px;font-weight:700}
    .pdf-loading-spinner{width:24px;height:24px;border:3px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;animation:pdf-spin .8s linear infinite}
    .pdf-is-loading .pdf-loading{display:grid}
    @keyframes pdf-spin{to{transform:rotate(360deg)}}
    .document-card{margin:8vh auto 0;max-width:560px;border:1px solid rgba(23,32,42,.1);border-radius:28px;background:rgba(255,255,255,.9);padding:clamp(28px,7vw,52px);text-align:center;box-shadow:0 24px 70px rgba(23,32,42,.1)}
    .eyebrow{margin:0 0 14px;color:var(--accent);font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
    .lede{color:var(--muted);font-size:16px;line-height:1.65}
    .primary-action{display:block;margin:28px 0 14px;border-radius:14px;background:var(--accent);color:#fff;padding:15px 20px;font-weight:800;text-decoration:none}
    .text-link{color:var(--muted);font-size:13px;overflow-wrap:anywhere}
    .gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .gallery img{display:block;width:100%;aspect-ratio:1/1;border-radius:18px;object-fit:cover;background:#e8e8e8}
    .gallery img:nth-child(3n+1){grid-column:span 2;aspect-ratio:16/10}
    .gallery-action{max-width:320px;margin:24px auto 0;text-align:center}
    .profile-card{max-width:560px;margin:0 auto;text-align:center}
    .avatar{width:116px;height:116px;border:6px solid #fff;border-radius:28px;object-fit:cover;box-shadow:0 18px 40px rgba(23,32,42,.14)}
    .profile-card h1{margin-top:22px}
    .role{margin:10px 0;color:var(--accent);font-weight:800}
    .contact-list{display:grid;gap:10px;margin-top:26px;text-align:left}
    .contact-list a{display:flex;flex-direction:column;gap:3px;border-radius:15px;background:rgba(255,255,255,.9);padding:14px 16px;color:var(--ink);font-weight:700;text-decoration:none;overflow-wrap:anywhere}
    .contact-list small{color:var(--muted);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em}
    .address{color:var(--muted);font-size:14px;line-height:1.6}
    .menu-hero{text-align:center;margin-bottom:34px}
    .menu-logo{width:92px;height:92px;margin-bottom:18px;border-radius:24px;background:#fff;object-fit:cover;box-shadow:0 15px 34px rgba(23,32,42,.12)}
    .menu-sections{display:grid;gap:28px}
    .menu-section>header{margin-bottom:12px}
    .menu-section h2,.info-card h2{margin:0;font-size:22px;letter-spacing:-.025em}
    .menu-section>header p{margin:6px 0 0;color:var(--muted)}
    .menu-items{display:grid;gap:10px}
    .menu-item{display:flex;gap:14px;border:1px solid rgba(23,32,42,.08);border-radius:18px;background:rgba(255,255,255,.9);padding:14px;box-shadow:0 10px 24px rgba(23,32,42,.05)}
    .menu-item>img{width:86px;height:86px;flex:none;border-radius:13px;object-fit:cover}
    .menu-item-copy{min-width:0;flex:1}
    .menu-item-title{display:flex;align-items:start;justify-content:space-between;gap:16px}
    .menu-item-title h3{margin:0;font-size:17px}
    .menu-item-title strong{flex:none;color:var(--accent);font-size:15px}
    .menu-item-copy p{margin:6px 0 0;color:var(--muted);font-size:13px;line-height:1.5}
    .menu-item-copy .translated{margin-top:2px;font-size:12px;font-style:italic}
    .allergens{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px}
    .allergens span{border-radius:999px;background:color-mix(in srgb,var(--accent) 10%,transparent);padding:4px 8px;color:var(--accent);font-size:10px;font-weight:800;text-transform:uppercase}
    .info-card{margin-top:28px;border-radius:18px;background:rgba(255,255,255,.88);padding:20px}
    .hours{margin:13px 0 0}
    .hours div{display:flex;justify-content:space-between;gap:16px;border-top:1px solid rgba(23,32,42,.08);padding:10px 0}
    .hours dt{font-weight:700}.hours dd{margin:0;color:var(--muted)}
    .contact-actions{display:grid;gap:8px}
    .contact-actions h2{margin-bottom:5px}
    .contact-actions a{color:var(--accent);font-weight:700;text-decoration:none;overflow-wrap:anywhere}
    .app-card{max-width:540px;margin:5vh auto 0;text-align:center}
    .app-logo{width:126px;height:126px;border:7px solid #fff;border-radius:30px;object-fit:cover;box-shadow:0 20px 48px rgba(23,32,42,.15)}
    .app-card .eyebrow{margin-top:24px}
    .store-list{display:grid;gap:10px;margin:28px 0 18px}
    .store-list a{display:grid;grid-template-columns:34px 1fr;align-items:center;gap:13px;border-radius:16px;background:var(--accent);padding:12px 20px;color:#fff;text-align:left;text-decoration:none}
    .store-list span,.store-list strong{display:block}.store-list strong{font-size:19px;font-weight:800}
    .store-list small{margin-bottom:2px;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.76}
    .store-icon{display:block;width:32px;height:32px}
    .coupon-card{max-width:560px;margin:0 auto;overflow:hidden;border:1px solid rgba(23,32,42,.08);border-radius:28px;background:rgba(255,255,255,.94);box-shadow:0 24px 70px rgba(23,32,42,.12)}
    .coupon-image{display:block;width:100%;max-height:270px;object-fit:cover}
    .coupon-copy{padding:clamp(25px,7vw,44px);text-align:center}
    .coupon-badge{display:inline-block;margin:0 0 15px;border-radius:999px;background:var(--accent);padding:8px 13px;color:#fff;font-size:12px;font-weight:900;letter-spacing:.05em}
    .coupon-code{margin:24px 0 15px;border:2px dashed color-mix(in srgb,var(--accent) 42%,transparent);border-radius:16px;background:color-mix(in srgb,var(--accent) 5%,transparent);padding:17px}
    .coupon-code small,.coupon-code strong{display:block}
    .coupon-code small{color:var(--muted);font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
    .coupon-code strong{margin-top:5px;font-family:ui-monospace,"SFMono-Regular",monospace;font-size:clamp(21px,7vw,30px);letter-spacing:.1em;overflow-wrap:anywhere}
    .coupon-code img{display:block;max-width:100%;max-height:110px;margin:12px auto 0;object-fit:contain}
    .valid-until{color:var(--muted);font-size:13px}
    .terms{border-top:1px solid rgba(23,32,42,.1);padding-top:15px;text-align:left;color:var(--muted);font-size:13px;line-height:1.6}
    .terms summary{cursor:pointer;color:var(--ink);font-weight:800}
    .social-hero{max-width:560px;margin:0 auto 26px;text-align:center}
    .social-gallery{display:grid;grid-template-columns:repeat(6,1fr);gap:9px}
    .social-gallery img{display:block;width:100%;grid-column:span 3;aspect-ratio:1;border-radius:18px;object-fit:cover;background:#e8e8e8}
    .social-gallery img:nth-child(3n+1){grid-column:span 6;aspect-ratio:16/9}
    ${options.previewMode ? 'body[data-preview="true"] .page,body[data-preview="true"] .page *{font-size:15px!important;font-weight:500!important}body[data-preview="true"] .page h1{font-size:24px!important}body[data-preview="true"] .page-links .links-content h1{font-size:24px!important;font-weight:700!important}body[data-preview="true"] .page-links .link-card{font-size:16px!important;font-weight:400!important}body[data-preview="true"] .page-bio .bio-header h1{font-size:24px!important;font-weight:700!important}body[data-preview="true"] .page-bio .bio-section h2{font-size:18px!important;font-weight:700!important}body[data-preview="true"] .page-pdf .pdf-header h1{font-size:24px!important;font-weight:700!important}body[data-preview="true"] .page-pdf .pdf-short-description{font-size:14px!important}body[data-preview="true"] .page-pdf .pdf-description{font-size:12px!important}.page a{pointer-events:none}' : ""}
    @media(max-width:420px){.menu-item>img{width:72px;height:72px}.menu-item-title{display:block}.menu-item-title strong{display:block;margin-top:4px}}
  </style>
</head>
<body${options.previewMode ? ' data-preview="true"' : ""} data-content-type="${escapeHtml(options.contentType)}"><main class="page page-${escapeHtml(options.contentType)}">${body}</main>${options.contentType === "pdf" && !options.previewMode ? '<script src="/pdf-open.js" defer></script>' : ""}</body>
</html>`;
}
