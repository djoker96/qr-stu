import { isRedirectUrl } from "@qr/qr-core/route-matching";
import type { CachedRule, QrDesign } from "@qr/qr-core";
import { DEFAULT_QR_DESIGN } from "@/lib/qr-renderer";

export type QrContentType =
  | "url"
  | "pdf"
  | "links"
  | "bio"
  | "landing"
  | "vcard"
  | "gallery"
  | "menu"
  | "app"
  | "coupon"
  | "wifi"
  | "social";

export interface UploadedAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface LinkItem {
  id: string;
  label: string;
  url: string;
}

export interface SocialItem {
  id: string;
  platform: string;
  url: string;
}

export const DEFAULT_LINKS_HEADER_COLOR = "#15C654";
export const DEFAULT_BIO_CONTACT_BUTTON_COLOR = "#15C654";
export const DEFAULT_BIO_CONTACT_ICON_COLOR = "#141B34";
export const DEFAULT_PDF_BACKGROUND_COLOR = "#ED714F";
export const DEFAULT_PDF_BUTTON_COLOR = "#ED714F";
export const DEFAULT_URL = "https://qr-stu.com";
export const BIO_SOCIAL_PLATFORMS = [
  "Behance",
  "Facebook",
  "Instagram",
  "LinkedIn",
  "Messenger",
  "Pinterest",
  "SoundCloud",
  "Spotify",
  "Telegram",
  "TikTok",
  "Vimeo",
  "Wechat",
  "WhatsApp",
  "Youtube",
] as const;

export type LandingWidget =
  | { id: string; type: "hero"; title: string; subtitle: string; background: string; textColor: string }
  | { id: string; type: "text"; content: string; align: "left" | "center" | "right" }
  | { id: string; type: "image"; image?: UploadedAsset; src: string; alt: string }
  | { id: string; type: "button"; text: string; url: string; style: "solid" | "outline" | "ghost"; color: string }
  | { id: string; type: "links"; title: string; links: LinkItem[] }
  | { id: string; type: "social"; links: SocialItem[] }
  | { id: string; type: "gallery"; title: string; images: UploadedAsset[] }
  | { id: string; type: "video"; provider: "youtube" | "vimeo"; url: string; title: string }
  | { id: string; type: "divider"; style: "solid" | "dashed" | "dotted" }
  | { id: string; type: "spacer"; size: "small" | "medium" | "large" }
  | { id: string; type: "form"; provider: "typeform" | "google-forms"; url: string; title: string }
  | { id: string; type: "map"; provider: "google"; url: string; title: string };

export interface ContactItem {
  id: string;
  label: string;
  value: string;
}

export interface MenuItem {
  id: string;
  name: string;
  translatedName: string;
  description: string;
  price: string;
  image?: UploadedAsset;
  allergens: string;
}

export interface MenuSection {
  id: string;
  name: string;
  description: string;
  items: MenuItem[];
}

export interface OpeningHours {
  day: string;
  from: string;
  to: string;
  closed: boolean;
}

export interface WizardContents {
  url: { url: string };
  pdf: {
    file?: UploadedAsset;
    thumbnail?: UploadedAsset;
    title: string;
    shortDescription: string;
    description: string;
    backgroundColor: string;
    buttonColor: string;
  };
  gallery: {
    title: string;
    description: string;
    websiteUrl: string;
    images: UploadedAsset[];
  };
  links: {
    avatar?: UploadedAsset;
    headerColor: string;
    title: string;
    description: string;
    links: LinkItem[];
    socials: SocialItem[];
  };
  bio: {
    avatar?: UploadedAsset;
    cover?: UploadedAsset;
    title: string;
    profession: string;
    description: string;
    phone: string;
    email: string;
    address: string;
    website: string;
    contactButtonColor: string;
    contactIconColor: string;
    contactFields: ContactItem[];
    links: LinkItem[];
    socials: SocialItem[];
  };
  landing: {
    title: string;
    theme: { fontFamily: string; bgColor: string; textColor: string };
    blocks: LandingWidget[];
  };
  vcard: {
    avatar?: UploadedAsset;
    firstName: string;
    lastName: string;
    phones: ContactItem[];
    emails: ContactItem[];
    websites: ContactItem[];
    address: string;
    company: string;
    jobTitle: string;
    summary: string;
    socials: SocialItem[];
  };
  menu: {
    logo?: UploadedAsset;
    restaurantName: string;
    description: string;
    sections: MenuSection[];
    openingHours: OpeningHours[];
    phone: string;
    email: string;
    website: string;
    socials: SocialItem[];
  };
  app: {
    logo?: UploadedAsset;
    appName: string;
    developer: string;
    description: string;
    websiteUrl: string;
    appleUrl: string;
    googleUrl: string;
    amazonUrl: string;
  };
  coupon: {
    image?: UploadedAsset;
    barcode?: UploadedAsset;
    company: string;
    title: string;
    description: string;
    badge: string;
    revealLabel: string;
    code: string;
    validUntil: string;
    terms: string;
    ctaLabel: string;
    ctaUrl: string;
    address: string;
  };
  wifi: {
    ssid: string;
    auth: "WPA" | "WEP" | "WPA-EAP" | "nopass";
    password: string;
    hidden: boolean;
    identity: string;
    anonymousIdentity: string;
    eapMethod: string;
    phase2Method: string;
  };
  social: {
    title: string;
    description: string;
    images: UploadedAsset[];
    socials: SocialItem[];
  };
}

export interface WizardAdvanced {
  folderId: string;
  tags: string;
  passwordEnabled: boolean;
  password: string;
  startsAt: string;
  rules: CachedRule[];
  expiryEnabled: boolean;
  expiresAt: string;
  scanLimitEnabled: boolean;
  scanLimit: number;
  fallbackUrl: string;
}

export interface WizardState {
  type: QrContentType;
  name: string;
  contents: WizardContents;
  design: QrDesign;
  advanced: WizardAdvanced;
}

export function newItemId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const openingHours: OpeningHours[] = [
  ["monday", false],
  ["tuesday", false],
  ["wednesday", false],
  ["thursday", false],
  ["friday", false],
  ["saturday", true],
  ["sunday", true],
].map(([day, closed]) => ({
  day: String(day),
  from: "08:00",
  to: "18:00",
  closed: Boolean(closed),
}));

export const DEFAULT_ADVANCED: WizardAdvanced = {
  folderId: "",
  tags: "",
  passwordEnabled: false,
  password: "",
  startsAt: "",
  rules: [],
  expiryEnabled: false,
  expiresAt: "",
  scanLimitEnabled: false,
  scanLimit: 1000,
  fallbackUrl: "",
};

export function createInitialWizardState(): WizardState {
  return {
    type: "url",
    name: "",
    contents: {
      url: { url: DEFAULT_URL },
      pdf: {
        file: undefined,
        thumbnail: undefined,
        title: "",
        shortDescription: "",
        description: "",
        backgroundColor: DEFAULT_PDF_BACKGROUND_COLOR,
        buttonColor: DEFAULT_PDF_BUTTON_COLOR,
      },
      gallery: { title: "", description: "", websiteUrl: DEFAULT_URL, images: [] },
      links: {
        title: "",
        description: "",
        avatar: undefined,
        headerColor: DEFAULT_LINKS_HEADER_COLOR,
        links: [{ id: "link-1", label: "", url: DEFAULT_URL }],
        socials: [],
      },
      bio: {
        title: "",
        profession: "",
        description: "",
        phone: "",
        email: "",
        address: "",
        website: DEFAULT_URL,
        contactButtonColor: DEFAULT_BIO_CONTACT_BUTTON_COLOR,
        contactIconColor: DEFAULT_BIO_CONTACT_ICON_COLOR,
        contactFields: [],
        avatar: undefined,
        cover: undefined,
        links: [{ id: "bio-link-1", label: "", url: DEFAULT_URL }],
        socials: [
          { id: "bio-social-facebook", platform: "Facebook", url: "" },
          { id: "bio-social-instagram", platform: "Instagram", url: "" },
          { id: "bio-social-tiktok", platform: "TikTok", url: "" },
          { id: "bio-social-youtube", platform: "Youtube", url: "" },
        ],
      },
      landing: {
        title: "",
        theme: { fontFamily: "Inter", bgColor: "#ffffff", textColor: "#111111" },
        blocks: [
          {
            id: "landing-hero-1",
            type: "hero",
            title: "Chào mừng bạn",
            subtitle: "Một trang giới thiệu ngắn gọn, đẹp và dễ chia sẻ.",
            background: "#2563eb",
            textColor: "#ffffff",
          },
        ],
      },
      vcard: {
        firstName: "",
        lastName: "",
        avatar: undefined,
        phones: [{ id: "phone-1", label: "Di động", value: "" }],
        emails: [{ id: "email-1", label: "Công việc", value: "" }],
        websites: [{ id: "website-1", label: "Website", value: DEFAULT_URL }],
        address: "",
        company: "",
        jobTitle: "",
        summary: "",
        socials: [],
      },
      menu: {
        restaurantName: "",
        description: "",
        logo: undefined,
        sections: [
          {
            id: "section-1",
            name: "Món chính",
            description: "",
            items: [
              {
                id: "dish-1",
                name: "",
                translatedName: "",
                description: "",
                price: "",
                allergens: "",
              },
            ],
          },
        ],
        openingHours,
        phone: "",
        email: "",
        website: DEFAULT_URL,
        socials: [],
      },
      app: {
        appName: "",
        developer: "",
        description: "",
        websiteUrl: DEFAULT_URL,
        appleUrl: "",
        googleUrl: "",
        amazonUrl: "",
        logo: undefined,
      },
      coupon: {
        company: "",
        title: "",
        description: "",
        badge: "",
        revealLabel: "Nhận mã",
        code: "",
        validUntil: "",
        terms: "",
        ctaLabel: "Sử dụng ưu đãi",
        ctaUrl: DEFAULT_URL,
        address: "",
        image: undefined,
        barcode: undefined,
      },
      wifi: {
        ssid: "",
        auth: "WPA",
        password: "",
        hidden: false,
        identity: "",
        anonymousIdentity: "",
        eapMethod: "PEAP",
        phase2Method: "MSCHAPV2",
      },
      social: {
        title: "",
        description: "",
        images: [],
        socials: [
          {
            id: "social-1",
            platform: "Instagram",
            url: "https://instagram.com/",
          },
        ],
      },
    },
    design: { ...DEFAULT_QR_DESIGN },
    advanced: { ...DEFAULT_ADVANCED, rules: [] },
  };
}

function storedAsset(value: unknown, name: string, mimeType = "image/*"): UploadedAsset | undefined {
  if (typeof value !== "string" || !value) return undefined;
  return { id: value, name, mimeType, sizeBytes: 0, url: `/api/files/${value}` };
}

function storedText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function hydrateMenuContents(content: Record<string, unknown>): WizardContents {
  const contents = createInitialWizardState().contents;
  const sections = Array.isArray(content.sections) ? content.sections : [];
  const openingHours = Array.isArray(content.openingHours) ? content.openingHours : [];
  const socials = Array.isArray(content.socials) ? content.socials : [];
  const contacts = content.contacts && typeof content.contacts === "object"
    ? content.contacts as Record<string, unknown>
    : {};

  return {
    ...contents,
    menu: {
      logo: storedAsset(content.logoFileId, "Logo hiện tại"),
      restaurantName: storedText(content.restaurantName),
      description: storedText(content.description),
      sections: sections.map((sectionValue, sectionIndex) => {
        const section = sectionValue && typeof sectionValue === "object" ? sectionValue as Record<string, unknown> : {};
        const items = Array.isArray(section.items) ? section.items : [];
        return {
          id: `stored-section-${sectionIndex}`,
          name: storedText(section.name),
          description: storedText(section.description),
          items: items.map((itemValue, itemIndex) => {
            const item = itemValue && typeof itemValue === "object" ? itemValue as Record<string, unknown> : {};
            return {
              id: `stored-item-${sectionIndex}-${itemIndex}`,
              name: storedText(item.name),
              translatedName: storedText(item.translatedName),
              description: storedText(item.description),
              price: storedText(item.price),
              image: storedAsset(item.imageFileId, "Ảnh món hiện tại"),
              allergens: Array.isArray(item.allergens)
                ? item.allergens.filter((value): value is string => typeof value === "string").join(", ")
                : "",
            };
          }),
        };
      }),
      openingHours: openingHours.map((hoursValue, index) => {
        const hours = hoursValue && typeof hoursValue === "object" ? hoursValue as Record<string, unknown> : {};
        return {
          day: storedText(hours.day) || contents.menu.openingHours[index]?.day || `day-${index + 1}`,
          from: storedText(hours.from) || "09:00",
          to: storedText(hours.to) || "18:00",
          closed: hours.closed === true,
        };
      }),
      phone: storedText(contacts.phone),
      email: storedText(contacts.email),
      website: storedText(contacts.website),
      socials: socials.map((socialValue, index) => {
        const social = socialValue && typeof socialValue === "object" ? socialValue as Record<string, unknown> : {};
        return { id: `stored-social-${index}`, platform: storedText(social.platform), url: storedText(social.url) };
      }),
    },
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function invalidOptionalUrl(value: string): boolean {
  return Boolean(value.trim()) && !isHttpUrl(value);
}

function isEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

function isAllowedEmbedUrl(value: string, provider: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (provider === "youtube") return (["youtube.com", "www.youtube.com", "www.youtube-nocookie.com"].includes(host) && (/^\/embed\/[\w-]+/.test(url.pathname) || Boolean(url.searchParams.get("v")))) || (host === "youtu.be" && /^\/[\w-]+/.test(url.pathname));
    if (provider === "vimeo") return /(^|\.)vimeo\.com$/.test(host) && /\/\d+(?:\/|$)/.test(url.pathname);
    if (provider === "typeform") return /(^|\.)typeform\.com$/.test(host) && /^\/to\/[^/]+/.test(url.pathname);
    if (provider === "google-forms") return host === "docs.google.com" && /^\/forms\/[^/]+/.test(url.pathname);
    return ["google.com", "www.google.com", "maps.google.com"].includes(host) && url.pathname === "/maps/embed" && url.search.length > 1;
  } catch {
    return false;
  }
}

export function validateWizardContent(
  type: QrContentType,
  contents: WizardContents,
  options?: { allowPendingUploads?: boolean },
): string[] {
  const errors: string[] = [];
  if (type === "url" && !isRedirectUrl(contents.url.url.trim()))
    errors.push("Nhập URL website hợp lệ bắt đầu bằng http:// hoặc https://.");
  if (type === "url" && contents.url.url.length > 2000)
    errors.push("URL website không được vượt quá 2.000 ký tự.");
  if (type === "pdf") {
    if (!contents.pdf.file && !options?.allowPendingUploads)
      errors.push("Tải lên một tệp PDF.");
    if (!contents.pdf.title.trim()) errors.push("Nhập tiêu đề tài liệu PDF.");
    if (!/^#[0-9a-f]{6}$/i.test(contents.pdf.backgroundColor))
      errors.push("Màu nền PDF phải là mã hex hợp lệ.");
    if (!/^#[0-9a-f]{6}$/i.test(contents.pdf.buttonColor))
      errors.push("Màu nút PDF phải là mã hex hợp lệ.");
  }
  if (type === "gallery") {
    if (!contents.gallery.title.trim()) errors.push("Nhập tiêu đề bộ sưu tập.");
    if (contents.gallery.images.length === 0 && !options?.allowPendingUploads)
      errors.push("Tải lên ít nhất một ảnh.");
    if (invalidOptionalUrl(contents.gallery.websiteUrl))
      errors.push("Website bộ sưu tập chưa hợp lệ.");
  }
  if (type === "links") {
    if (!contents.links.title.trim())
      errors.push("Nhập tiêu đề trang liên kết.");
    if (!/^#[0-9a-f]{6}$/i.test(contents.links.headerColor))
      errors.push("Màu nền header phải là mã hex hợp lệ.");
    if (contents.links.links.length === 0)
      errors.push("Thêm ít nhất một liên kết.");
    if (
      contents.links.links.some(
        (item) => !item.label.trim() || !isHttpUrl(item.url),
      )
    )
      errors.push("Mỗi liên kết cần tên và URL HTTP/HTTPS hợp lệ.");
    if (
      contents.links.socials.some(
        (item) => !item.platform.trim() || !isHttpUrl(item.url),
      )
    )
      errors.push("Kiểm tra lại các liên kết mạng xã hội.");
  }
  if (type === "bio") {
    if (!contents.bio.title.trim()) errors.push("Nhập tên hoặc tiêu đề BIO.");
    if (contents.bio.email.trim() && !isEmail(contents.bio.email.trim())) errors.push("Email BIO chưa hợp lệ.");
    if (invalidOptionalUrl(contents.bio.website)) errors.push("Website BIO chưa hợp lệ.");
    if (!/^#[0-9a-f]{6}$/i.test(contents.bio.contactButtonColor)) errors.push("Màu nền nút liên hệ phải là mã hex hợp lệ.");
    if (!/^#[0-9a-f]{6}$/i.test(contents.bio.contactIconColor)) errors.push("Màu icon liên hệ phải là mã hex hợp lệ.");
    if (contents.bio.links.some((item) => item.label.trim() && item.url.trim() && !isHttpUrl(item.url))) errors.push("Liên kết khác của BIO chưa hợp lệ.");
    if (contents.bio.socials.some((item) => item.platform.trim() && item.url.trim() && !isHttpUrl(item.url))) errors.push("Kiểm tra lại các liên kết mạng xã hội của BIO.");
  }
  if (type === "landing") {
    const landing = contents.landing;
    if (!landing.title.trim()) errors.push("Nhập tiêu đề landing page.");
    if (landing.blocks.length === 0) errors.push("Thêm ít nhất một widget cho landing page.");
    for (const block of landing.blocks) {
      if (block.type === "hero" && !block.title.trim()) errors.push("Widget Hero cần tiêu đề.");
      if (block.type === "text" && !block.content.trim()) errors.push("Widget Text không được để trống.");
      if (block.type === "image" && !block.image && invalidOptionalUrl(block.src) && !options?.allowPendingUploads) errors.push("Widget Image cần ảnh tải lên hoặc URL hợp lệ.");
      if (block.type === "image" && !block.alt.trim()) errors.push("Widget Image cần mô tả ảnh.");
      if (block.type === "button" && (!block.text.trim() || !isHttpUrl(block.url))) errors.push("Widget CTA cần nhãn và URL hợp lệ.");
      if (block.type === "links" && (block.links.length === 0 || block.links.some((item) => !item.label.trim() || !isHttpUrl(item.url)))) errors.push("Widget Link list cần ít nhất một liên kết hợp lệ.");
      if (block.type === "social" && (block.links.length === 0 || block.links.some((item) => !item.platform.trim() || !isHttpUrl(item.url)))) errors.push("Widget Social cần ít nhất một liên kết hợp lệ.");
      if (block.type === "gallery" && block.images.length === 0 && !options?.allowPendingUploads) errors.push("Widget Gallery cần ít nhất một ảnh.");
      if (block.type === "video" && (!block.title.trim() || !isAllowedEmbedUrl(block.url, block.provider))) errors.push("Widget Video cần URL YouTube/Vimeo hợp lệ.");
      if (block.type === "form" && (!block.title.trim() || !isAllowedEmbedUrl(block.url, block.provider))) errors.push("Widget Form cần URL Typeform/Google Forms hợp lệ.");
      if (block.type === "map" && (!block.title.trim() || !isAllowedEmbedUrl(block.url, "google-maps"))) errors.push("Widget Map cần URL Google Maps Embed hợp lệ.");
    }
  }
  if (type === "vcard") {
    if (!contents.vcard.firstName.trim()) errors.push("Nhập tên liên hệ.");
    if (
      contents.vcard.emails.some(
        (item) => item.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(item.value),
      )
    )
      errors.push("Email liên hệ chưa hợp lệ.");
    if (
      contents.vcard.websites.some(
        (item) => item.value && !isHttpUrl(item.value),
      )
    )
      errors.push("Website liên hệ chưa hợp lệ.");
  }
  if (type === "menu") {
    if (!contents.menu.restaurantName.trim()) errors.push("Nhập tên nhà hàng.");
    if (
      contents.menu.sections.length === 0 ||
      contents.menu.sections.some(
        (section) =>
          !section.name.trim() ||
          section.items.length === 0 ||
          section.items.some((item) => !item.name.trim()),
      )
    ) {
      errors.push("Mỗi nhóm món cần tên và ít nhất một món có tên.");
    }
    if (invalidOptionalUrl(contents.menu.website))
      errors.push("Website nhà hàng chưa hợp lệ.");
  }
  if (type === "app") {
    if (!contents.app.appName.trim()) errors.push("Nhập tên ứng dụng.");
    const stores = [
      contents.app.appleUrl,
      contents.app.googleUrl,
      contents.app.amazonUrl,
    ].filter(Boolean);
    if (stores.length === 0)
      errors.push("Thêm ít nhất một liên kết cửa hàng ứng dụng.");
    if (stores.some((url) => !isHttpUrl(url)))
      errors.push("Liên kết cửa hàng ứng dụng chưa hợp lệ.");
    if (invalidOptionalUrl(contents.app.websiteUrl))
      errors.push("Website ứng dụng chưa hợp lệ.");
  }
  if (type === "coupon") {
    if (!contents.coupon.title.trim()) errors.push("Nhập tiêu đề ưu đãi.");
    if (!contents.coupon.code.trim() && !contents.coupon.barcode)
      errors.push("Nhập mã giảm giá hoặc tải lên mã vạch.");
    if (invalidOptionalUrl(contents.coupon.ctaUrl))
      errors.push("URL CTA chưa hợp lệ.");
  }
  if (type === "wifi") {
    if (!contents.wifi.ssid.trim()) errors.push("Nhập tên mạng Wi‑Fi (SSID).");
    if (
      !["nopass", "WPA-EAP"].includes(contents.wifi.auth) &&
      !contents.wifi.password
    )
      errors.push("Nhập mật khẩu Wi‑Fi.");
    if (contents.wifi.auth === "WPA-EAP" && !contents.wifi.identity.trim())
      errors.push("Nhập danh tính cho mạng WPA‑EAP.");
  }
  if (type === "social") {
    if (!contents.social.title.trim())
      errors.push("Nhập tiêu đề trang social.");
    if (contents.social.socials.length === 0)
      errors.push("Thêm ít nhất một mạng xã hội.");
    if (
      contents.social.socials.some(
        (item) => !item.platform.trim() || !isHttpUrl(item.url),
      )
    )
      errors.push("Kiểm tra lại các liên kết mạng xã hội.");
  }
  return errors;
}

function nonEmptyContacts(items: ContactItem[]) {
  return items
    .filter((item) => item.value.trim())
    .map(({ label, value }) => ({ label: label.trim(), value: value.trim() }));
}

function socialPayload(items: SocialItem[]) {
  return items
    .filter((item) => item.platform.trim() && item.url.trim())
    .map(({ platform, url }) => ({
      platform: platform.trim(),
      url: url.trim(),
    }));
}

function bioContactPayload(items: ContactItem[]) {
  return items
    .filter((item) => item.label.trim() && item.value.trim())
    .map(({ label, value }) => ({ label: label.trim(), value: value.trim() }));
}

function bioLinkPayload(items: LinkItem[]) {
  return items
    .filter((item) => item.label.trim() && isHttpUrl(item.url))
    .map(({ label, url }) => ({ label: label.trim(), url: url.trim() }));
}

function bioSocialPayload(items: SocialItem[]) {
  return items
    .filter((item) => item.platform.trim() && isHttpUrl(item.url))
    .map(({ platform, url }) => ({ platform: platform.trim(), url: url.trim() }));
}

export function buildContentPayload(
  type: QrContentType,
  contents: WizardContents,
): Record<string, unknown> {
  if (type === "url") return { url: contents.url.url.trim() };
  if (type === "pdf")
    return {
      fileId: contents.pdf.file?.id,
      thumbnailFileId: contents.pdf.thumbnail?.id,
      title: contents.pdf.title.trim(),
      shortDescription: contents.pdf.shortDescription.trim(),
      description: contents.pdf.description.trim(),
      backgroundColor: contents.pdf.backgroundColor,
      buttonColor: contents.pdf.buttonColor,
    };
  if (type === "gallery")
    return {
      title: contents.gallery.title.trim(),
      description: contents.gallery.description.trim(),
      websiteUrl: contents.gallery.websiteUrl.trim(),
      imageFileIds: contents.gallery.images.map((image) => image.id),
    };
  if (type === "links")
    return {
      avatarFileId: contents.links.avatar?.id,
      headerColor: contents.links.headerColor,
      title: contents.links.title.trim(),
      description: contents.links.description.trim(),
      links: contents.links.links.map(({ label, url }) => ({
        label: label.trim(),
        url: url.trim(),
      })),
      socials: socialPayload(contents.links.socials),
    };
  if (type === "bio")
    return {
      avatarFileId: contents.bio.avatar?.id,
      coverFileId: contents.bio.cover?.id,
      title: contents.bio.title.trim(),
      profession: contents.bio.profession.trim(),
      description: contents.bio.description.trim(),
      phone: contents.bio.phone.trim(),
      email: contents.bio.email.trim(),
      address: contents.bio.address.trim(),
      website: contents.bio.website.trim(),
      contactButtonColor: contents.bio.contactButtonColor,
      contactIconColor: contents.bio.contactIconColor,
      contactFields: bioContactPayload(contents.bio.contactFields),
      links: bioLinkPayload(contents.bio.links),
      socials: bioSocialPayload(contents.bio.socials),
    };
  if (type === "landing")
    return {
      title: contents.landing.title.trim(),
      theme: contents.landing.theme,
      blocks: contents.landing.blocks.map((block) => {
        switch (block.type) {
          case "hero":
            return { type: block.type, title: block.title.trim(), subtitle: block.subtitle.trim(), background: block.background, textColor: block.textColor };
          case "text":
            return { type: block.type, content: block.content.trim(), align: block.align };
          case "image":
            return {
              type: block.type,
              fileId: block.image?.id,
              ...(!block.image && block.src.trim() && !["https://", "http://"].includes(block.src.trim()) ? { src: block.src.trim() } : {}),
              alt: block.alt.trim(),
            };
          case "button":
            return { type: block.type, text: block.text.trim(), url: block.url.trim(), style: block.style, color: block.color };
          case "links":
            return { type: block.type, title: block.title.trim(), links: block.links.map(({ label, url }) => ({ label: label.trim(), url: url.trim() })) };
          case "social":
            return { type: block.type, links: socialPayload(block.links) };
          case "gallery":
            return { type: block.type, title: block.title.trim(), imageFileIds: block.images.map((image) => image.id) };
          case "video":
            return { type: block.type, provider: block.provider, url: block.url.trim(), title: block.title.trim() };
          case "divider":
            return { type: block.type, style: block.style };
          case "spacer":
            return { type: block.type, size: block.size };
          case "form":
            return { type: block.type, provider: block.provider, url: block.url.trim(), title: block.title.trim() };
          case "map":
            return { type: block.type, provider: block.provider, url: block.url.trim(), title: block.title.trim() };
        }
      }),
    };
  if (type === "vcard")
    return {
      avatarFileId: contents.vcard.avatar?.id,
      firstName: contents.vcard.firstName.trim(),
      lastName: contents.vcard.lastName.trim(),
      phones: nonEmptyContacts(contents.vcard.phones),
      emails: nonEmptyContacts(contents.vcard.emails),
      websites: nonEmptyContacts(contents.vcard.websites),
      address: contents.vcard.address.trim(),
      company: contents.vcard.company.trim(),
      jobTitle: contents.vcard.jobTitle.trim(),
      summary: contents.vcard.summary.trim(),
      socials: socialPayload(contents.vcard.socials),
    };
  if (type === "menu")
    return {
      logoFileId: contents.menu.logo?.id,
      restaurantName: contents.menu.restaurantName.trim(),
      description: contents.menu.description.trim(),
      sections: contents.menu.sections.map((section) => ({
        name: section.name.trim(),
        description: section.description.trim(),
        items: section.items.map((item) => ({
          name: item.name.trim(),
          translatedName: item.translatedName.trim(),
          description: item.description.trim(),
          price: item.price.trim(),
          imageFileId: item.image?.id,
          allergens: item.allergens
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        })),
      })),
      openingHours: contents.menu.openingHours.map((hours) =>
        hours.closed
          ? { day: hours.day, closed: true }
          : { day: hours.day, from: hours.from, to: hours.to, closed: false },
      ),
      contacts: {
        phone: contents.menu.phone.trim(),
        email: contents.menu.email.trim(),
        website: contents.menu.website.trim(),
      },
      socials: socialPayload(contents.menu.socials),
    };
  if (type === "app")
    return {
      logoFileId: contents.app.logo?.id,
      appName: contents.app.appName.trim(),
      developer: contents.app.developer.trim(),
      description: contents.app.description.trim(),
      websiteUrl: contents.app.websiteUrl.trim(),
      stores: [
        { platform: "apple", url: contents.app.appleUrl.trim() },
        { platform: "google", url: contents.app.googleUrl.trim() },
        { platform: "amazon", url: contents.app.amazonUrl.trim() },
      ].filter((store) => store.url),
    };
  if (type === "coupon")
    return {
      imageFileId: contents.coupon.image?.id,
      barcodeFileId: contents.coupon.barcode?.id,
      company: contents.coupon.company.trim(),
      title: contents.coupon.title.trim(),
      description: contents.coupon.description.trim(),
      badge: contents.coupon.badge.trim(),
      revealLabel: contents.coupon.revealLabel.trim(),
      code: contents.coupon.code.trim(),
      validUntil: contents.coupon.validUntil,
      terms: contents.coupon.terms.trim(),
      ctaLabel: contents.coupon.ctaLabel.trim(),
      ctaUrl: contents.coupon.ctaUrl.trim(),
      address: contents.coupon.address.trim(),
    };
  if (type === "wifi") return { ...contents.wifi };
  return {
    title: contents.social.title.trim(),
    description: contents.social.description.trim(),
    imageFileIds: contents.social.images.map((image) => image.id),
    socials: socialPayload(contents.social.socials),
  };
}

function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function getPreviewQrData(
  type: QrContentType,
  contents: WizardContents,
  appOrigin: string,
): string {
  if (type === "url") return contents.url.url || DEFAULT_URL;
  if (type === "wifi") {
    const wifi = contents.wifi;
    const auth = wifi.auth === "nopass" ? "nopass" : wifi.auth;
    const fields = [
      `T:${auth}`,
      `S:${escapeWifi(wifi.ssid || "WiFi")}`,
      `P:${escapeWifi(wifi.auth === "nopass" ? "" : wifi.password)}`,
    ];
    if (wifi.auth === "WPA-EAP") {
      fields.push(
        `E:${escapeWifi(wifi.eapMethod)}`,
        `PH2:${escapeWifi(wifi.phase2Method)}`,
        `I:${escapeWifi(wifi.identity)}`,
      );
      if (wifi.anonymousIdentity)
        fields.push(`A:${escapeWifi(wifi.anonymousIdentity)}`);
    }
    fields.push(`H:${wifi.hidden ? "true" : "false"}`);
    return `WIFI:${fields.join(";")};;`;
  }
  return `${appOrigin.replace(/\/$/, "")}/p/preview`;
}

export const TYPE_LABELS: Record<QrContentType, string> = {
  url: "Trang web",
  pdf: "PDF",
  links: "Danh sách liên kết",
  bio: "BIO & VCard",
  landing: "Landing page",
  vcard: "vCard",
  gallery: "Hình ảnh",
  menu: "Thực đơn",
  app: "Ứng dụng",
  coupon: "Phiếu giảm giá",
  wifi: "Wi‑Fi",
  social: "Social",
};
