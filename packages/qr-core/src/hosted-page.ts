import { UnsupportedContentTypeError, type ContentFields } from "./content.ts";
import type { QrDesign } from "./design.ts";

export interface HostedPageOptions {
  qrId: string;
  contentType: string;
  content: ContentFields;
  design?: QrDesign | Record<string, unknown>;
  preferredStore?: "apple" | "google" | "amazon";
  previewMode?: boolean;
  resolveAssetUrl?: (fileId: string) => string;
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

function renderSocials(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return "";
  return `<nav class="socials" aria-label="Mạng xã hội">${value
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const social = item as Record<string, unknown>;
      return `<a href="${safeHref(social.url)}" rel="noopener noreferrer">${escapeHtml(social.platform)}</a>`;
    })
    .join("")}</nav>`;
}

function renderLinks(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  const links = Array.isArray(content.links) ? content.links : [];
  return `<header class="hero">
    ${content.avatarFileId ? `<img class="link-avatar" src="${assetUrl(qrId, content.avatarFileId, resolveAssetUrl)}" alt="">` : ""}
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p>${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="link-list" aria-label="Danh sách liên kết">
    ${links
      .map((item) => {
        if (!item || typeof item !== "object") return "";
        const link = item as Record<string, unknown>;
        return `<a class="link-card" href="${safeHref(link.url)}" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`;
      })
      .join("")}
  </section>
  ${renderSocials(content.socials)}`;
}

function renderBio(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  const cover = content.coverFileId
    ? `<img class="bio-cover" src="${assetUrl(qrId, content.coverFileId, resolveAssetUrl)}" alt="" loading="eager">`
    : "";
  return `${cover}
  <header class="hero bio-hero">
    ${content.avatarFileId ? `<img class="link-avatar" src="${assetUrl(qrId, content.avatarFileId, resolveAssetUrl)}" alt="">` : ""}
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p>${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="link-list" aria-label="Danh sách liên kết">
    ${(Array.isArray(content.links) ? content.links : [])
      .map((item) => {
        if (!item || typeof item !== "object") return "";
        const link = item as Record<string, unknown>;
        return `<a class="link-card" href="${safeHref(link.url)}" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`;
      })
      .join("")}
  </section>
  ${renderSocials(content.socials)}`;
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
): string {
  return `<article class="document-card">
    ${content.company ? `<p class="eyebrow">${escapeHtml(content.company)}</p>` : ""}
    <h1>${escapeHtml(content.title || "Tài liệu PDF")}</h1>
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
    <a class="primary-action" href="${assetUrl(qrId, content.fileId, resolveAssetUrl)}">${escapeHtml(content.buttonLabel || "Xem PDF")}</a>
    ${content.websiteUrl ? `<a class="text-link" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">${escapeHtml(content.websiteUrl)}</a>` : ""}
  </article>`;
}

function renderGallery(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  const images = Array.isArray(content.imageFileIds)
    ? content.imageFileIds
    : [];
  return `<header class="hero">
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p>${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="gallery" aria-label="Thư viện ảnh">
    ${images.map((fileId, index) => `<img src="${assetUrl(qrId, fileId, resolveAssetUrl)}" alt="Ảnh ${index + 1}" loading="lazy">`).join("")}
  </section>
  ${content.websiteUrl ? `<a class="primary-action gallery-action" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">Xem thêm</a>` : ""}`;
}

function renderVcard(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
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
    <section class="contact-list" aria-label="Thông tin liên hệ">
      ${phones
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const phone = item as Record<string, unknown>;
          return `<a href="${escapeHtml(`tel:${String(phone.value ?? "")}`)}"><small>${escapeHtml(phone.label || "Điện thoại")}</small>${escapeHtml(phone.value)}</a>`;
        })
        .join("")}
      ${emails
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const email = item as Record<string, unknown>;
          return `<a href="${escapeHtml(`mailto:${String(email.value ?? "")}`)}"><small>${escapeHtml(email.label || "Email")}</small>${escapeHtml(email.value)}</a>`;
        })
        .join("")}
      ${websites
        .map((item) => {
          if (!item || typeof item !== "object") return "";
          const website = item as Record<string, unknown>;
          return `<a href="${safeHref(website.value)}" rel="noopener noreferrer"><small>${escapeHtml(website.label || "Website")}</small>${escapeHtml(website.value)}</a>`;
        })
        .join("")}
    </section>
    ${content.address ? `<p class="address">${escapeHtml(content.address)}</p>` : ""}
    ${renderSocials(content.socials)}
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
    <p class="eyebrow">Ứng dụng</p>
    <h1>${escapeHtml(content.appName)}</h1>
    ${content.developer ? `<p class="role">${escapeHtml(content.developer)}</p>` : ""}
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
    <section class="store-list" aria-label="Tải ứng dụng">
      ${orderedStores
        .map((store) => {
          const platform = String(store.platform);
          return `<a href="${safeHref(store.url)}" rel="noopener noreferrer">${STORE_ICONS[platform] || ""}<span><small>Tải xuống từ</small><strong>${escapeHtml(STORE_LABELS[platform] || platform)}</strong></span></a>`;
        })
        .join("")}
    </section>
    ${content.websiteUrl ? `<a class="text-link" href="${safeHref(content.websiteUrl)}" rel="noopener noreferrer">Xem website</a>` : ""}
  </article>`;
}

function formatIsoDate(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function renderCoupon(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  const validUntil = formatIsoDate(content.validUntil);
  return `<article class="coupon-card">
    ${content.imageFileId ? `<img class="coupon-image" src="${assetUrl(qrId, content.imageFileId, resolveAssetUrl)}" alt="">` : ""}
    <div class="coupon-copy">
      ${content.company ? `<p class="eyebrow">${escapeHtml(content.company)}</p>` : ""}
      ${content.badge ? `<span class="coupon-badge">${escapeHtml(content.badge)}</span>` : ""}
      <h1>${escapeHtml(content.title)}</h1>
      ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
      <section class="coupon-code" aria-label="Mã giảm giá">
        <small>${escapeHtml(content.revealLabel || "Mã giảm giá")}</small>
        ${content.code ? `<strong>${escapeHtml(content.code)}</strong>` : ""}
      ${content.barcodeFileId ? `<img src="${assetUrl(qrId, content.barcodeFileId, resolveAssetUrl)}" alt="Mã vạch">` : ""}
      </section>
      ${validUntil ? `<p class="valid-until">Có hiệu lực đến <strong>${validUntil}</strong></p>` : ""}
      ${content.ctaUrl ? `<a class="primary-action" href="${safeHref(content.ctaUrl)}" rel="noopener noreferrer">${escapeHtml(content.ctaLabel || "Sử dụng ưu đãi")}</a>` : ""}
      ${content.terms ? `<details class="terms"><summary>Điều kiện áp dụng</summary><p>${escapeHtml(content.terms)}</p></details>` : ""}
      ${content.address ? `<p class="address">${escapeHtml(content.address)}</p>` : ""}
    </div>
  </article>`;
}

function renderSocial(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
): string {
  const images = Array.isArray(content.imageFileIds)
    ? content.imageFileIds
    : [];
  return `<header class="social-hero">
    <p class="eyebrow">Kết nối với chúng tôi</p>
    <h1>${escapeHtml(content.title)}</h1>
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
  </header>
  ${images.length > 0 ? `<section class="social-gallery" aria-label="Bộ ảnh">${images.map((fileId, index) => `<img src="${assetUrl(qrId, fileId, resolveAssetUrl)}" alt="Ảnh ${index + 1}" loading="lazy">`).join("")}</section>` : ""}
  ${renderSocials(content.socials)}`;
}

function renderMenu(
  qrId: string,
  content: ContentFields,
  resolveAssetUrl?: HostedPageOptions["resolveAssetUrl"],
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
    <p class="eyebrow">Thực đơn</p>
    <h1>${escapeHtml(content.restaurantName)}</h1>
    ${content.description ? `<p class="lede">${escapeHtml(content.description)}</p>` : ""}
  </header>
  <section class="menu-sections" aria-label="Các nhóm món">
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
              ${allergens.length > 0 ? `<div class="allergens" aria-label="Chất gây dị ứng">${allergens.map((allergen) => `<span>${escapeHtml(allergen)}</span>`).join("")}</div>` : ""}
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
      ? `<section class="info-card"><h2>Giờ mở cửa</h2><dl class="hours">${openingHours
          .map((value) => {
            if (!value || typeof value !== "object") return "";
            const hours = value as Record<string, unknown>;
            const time = hours.closed
              ? "Đóng cửa"
              : `${escapeHtml(hours.from)} – ${escapeHtml(hours.to)}`;
            return `<div><dt>${escapeHtml(DAY_LABELS[String(hours.day)] || hours.day)}</dt><dd>${time}</dd></div>`;
          })
          .join("")}</dl></section>`
      : ""
  }
  ${
    Object.keys(contacts).length > 0
      ? `<section class="info-card contact-actions"><h2>Liên hệ</h2>
    ${contacts.phone ? `<a href="${escapeHtml(`tel:${String(contacts.phone)}`)}">${escapeHtml(contacts.phone)}</a>` : ""}
    ${contacts.email ? `<a href="${escapeHtml(`mailto:${String(contacts.email)}`)}">${escapeHtml(contacts.email)}</a>` : ""}
    ${contacts.website ? `<a href="${safeHref(contacts.website)}" rel="noopener noreferrer">${escapeHtml(contacts.website)}</a>` : ""}
  </section>`
      : ""
  }
  ${renderSocials(content.socials)}`;
}

export function renderHostedQrPage(options: HostedPageOptions): string {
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
      );
      break;
    case "coupon":
      body = renderCoupon(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
      );
      break;
    case "app":
      body = renderApp(
        options.qrId,
        options.content,
        options.preferredStore,
        options.resolveAssetUrl,
      );
      break;
    case "menu":
      body = renderMenu(options.qrId, options.content, options.resolveAssetUrl);
      break;
    case "vcard":
      body = renderVcard(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
      );
      break;
    case "gallery":
      body = renderGallery(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
      );
      break;
    case "pdf":
      body = renderPdf(options.qrId, options.content, options.resolveAssetUrl);
      break;
    case "links":
      body = renderLinks(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
      );
      break;
    case "bio":
      body = renderBio(
        options.qrId,
        options.content,
        options.resolveAssetUrl,
      );
      break;
    default:
      throw new UnsupportedContentTypeError(options.contentType);
  }

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${escapeHtml(options.content.title || "Mã QR")}</title>
  <style>
    :root{color-scheme:light;--accent:${foreground};--paper:${background};--ink:#17202a;--muted:#657078}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;background:linear-gradient(160deg,var(--paper),#fff 70%);color:var(--ink);font-family:${fontFamily}}
    .page{width:min(100%,680px);min-height:100vh;margin:0 auto;padding:clamp(28px,7vw,64px) 20px 48px}
    .hero{text-align:center;margin:0 auto 28px;max-width:560px}
    h1{margin:0;font-size:clamp(30px,8vw,52px);line-height:1.05;letter-spacing:-.04em}
    .hero p{margin:14px 0 0;color:var(--muted);font-size:16px;line-height:1.6}
    .link-avatar{width:104px;height:104px;margin:0 auto 20px;border:6px solid #fff;border-radius:30px;object-fit:cover;box-shadow:0 18px 42px rgba(23,32,42,.14)}
    .bio-cover{display:block;width:calc(100% + 40px);height:180px;margin:-64px -20px 26px;object-fit:cover;background:#e8e8e8}
    .bio-hero{position:relative}
    .link-list{display:grid;gap:12px}
    .link-card{display:block;padding:17px 20px;border:1px solid color-mix(in srgb,var(--accent) 24%,transparent);border-radius:16px;background:rgba(255,255,255,.86);color:var(--ink);font-weight:700;text-align:center;text-decoration:none;box-shadow:0 12px 30px rgba(23,32,42,.07)}
    .link-card:focus-visible,.link-card:hover{outline:3px solid color-mix(in srgb,var(--accent) 28%,transparent);outline-offset:2px}
    .socials{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:28px}
    .socials a{border-radius:999px;background:var(--accent);color:#fff;padding:9px 14px;font-size:13px;font-weight:700;text-decoration:none}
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
    ${options.previewMode ? 'body[data-preview="true"] .page,body[data-preview="true"] .page *{font-size:15px!important;font-weight:500!important}body[data-preview="true"] .page h1{font-size:24px!important}.page a{pointer-events:none}' : ""}
    @media(max-width:420px){.menu-item>img{width:72px;height:72px}.menu-item-title{display:block}.menu-item-title strong{display:block;margin-top:4px}}
  </style>
</head>
<body${options.previewMode ? ' data-preview="true"' : ""}><main class="page">${body}</main></body>
</html>`;
}
