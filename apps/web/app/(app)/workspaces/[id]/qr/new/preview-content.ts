import {
  buildContentPayload,
  DEFAULT_BIO_CONTACT_BUTTON_COLOR,
  DEFAULT_BIO_CONTACT_ICON_COLOR,
  DEFAULT_PDF_BACKGROUND_COLOR,
  DEFAULT_PDF_BUTTON_COLOR,
  DEFAULT_LINKS_HEADER_COLOR,
  type QrContentType,
  type WizardContents,
} from "./wizard-model";

export interface PreviewContent {
  content: Record<string, unknown>;
  assetUrls: Record<string, string>;
  hasSamples: boolean;
}

const SAMPLE_PREFIX = "preview-sample:";

const SAMPLE_CONTENT = {
  url: { url: "https://example.com/uu-dai-mua-he" },
  pdf: {
    fileId: `${SAMPLE_PREFIX}document`,
    thumbnailFileId: `${SAMPLE_PREFIX}pdf-thumbnail`,
    title: "Catalogue",
    shortDescription: "Bảng sản phẩm kèm giá",
    description:
      "Lorem ipsum is placeholder text commonly used in the graphic",
    backgroundColor: DEFAULT_PDF_BACKGROUND_COLOR,
    buttonColor: DEFAULT_PDF_BUTTON_COLOR,
  },
  links: {
    headerColor: DEFAULT_LINKS_HEADER_COLOR,
    title: "Title Heading Here",
    description: "Lorem ipsum is placeholder text commonly used in the graphic",
    links: [
      { label: "Link 01", url: "https://example.com/link-01" },
      { label: "Link 02", url: "https://example.com/link-02" },
      { label: "Link 03", url: "https://example.com/link-03" },
      { label: "Link 04", url: "https://example.com/link-04" },
      { label: "Link 05", url: "https://example.com/link-05" },
      { label: "Link 06", url: "https://example.com/link-06" },
    ],
    socials: [],
  },
  bio: {
    avatarFileId: `${SAMPLE_PREFIX}bio-avatar`,
    coverFileId: `${SAMPLE_PREFIX}bio-cover`,
    title: "Xuân Anh",
    profession: "Nhà sáng tạo nội dung.",
    description:
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
    phone: "+84 96 8888 1996",
    email: "contact@qrstudio.com",
    address: "L7-22 Đại Kim, Hoàng Mai, Hà Nội",
    website: "https://qrstudio.com",
    contactButtonColor: DEFAULT_BIO_CONTACT_BUTTON_COLOR,
    contactIconColor: DEFAULT_BIO_CONTACT_ICON_COLOR,
    contactFields: [],
    links: [
      { label: "Link 01", url: "https://example.com/link-01" },
      { label: "Link 02", url: "https://example.com/link-02" },
      { label: "Link 03", url: "https://example.com/link-03" },
      { label: "Link 04", url: "https://example.com/link-04" },
      { label: "Link 05", url: "https://example.com/link-05" },
      { label: "Link 06", url: "https://example.com/link-06" },
    ],
    socials: [
      { platform: "Facebook", url: "https://facebook.com/example" },
      { platform: "Instagram", url: "https://instagram.com/example" },
      { platform: "TikTok", url: "https://tiktok.com/@example" },
      { platform: "Youtube", url: "https://youtube.com/@example" },
    ],
  },
  landing: {
    title: "An Nhiên Summer Studio",
    theme: { fontFamily: "Inter", bgColor: "#f7f4ee", textColor: "#292521" },
    blocks: [
      { type: "hero", title: "Mùa hè trong từng chuyển động", subtitle: "Bộ sưu tập linen mới — nhẹ, tự nhiên và được hoàn thiện tại Việt Nam.", background: "#31584a", textColor: "#ffffff" },
      { type: "text", content: "Những phom dáng thoải mái, bảng màu nắng ấm và chất liệu được chọn để đồng hành cùng bạn suốt ngày dài.", align: "center" },
      { type: "image", fileId: `${SAMPLE_PREFIX}landing-image`, alt: "Không gian bộ sưu tập An Nhiên" },
      { type: "button", text: "Khám phá bộ sưu tập", url: "https://example.com/collection", style: "solid", color: "#b85c38" },
      { type: "links", title: "Khám phá thêm", links: [
        { label: "Xem lookbook mùa hè", url: "https://example.com/lookbook" },
        { label: "Câu chuyện chất liệu", url: "https://example.com/materials" },
        { label: "Tìm cửa hàng gần bạn", url: "https://example.com/stores" },
      ] },
      { type: "gallery", title: "Cảm hứng mùa này", imageFileIds: [`${SAMPLE_PREFIX}gallery-1`, `${SAMPLE_PREFIX}gallery-2`, `${SAMPLE_PREFIX}gallery-3`] },
      { type: "text", content: "“Mặc điều khiến bạn thấy tự do.”\n— An Nhiên Studio", align: "center" },
      { type: "social", links: [
        { platform: "Instagram", url: "https://instagram.com/example" },
        { platform: "Facebook", url: "https://facebook.com/example" },
        { platform: "TikTok", url: "https://tiktok.com/@example" },
      ] },
      { type: "video", provider: "youtube", url: "https://youtu.be/dQw4w9WgXcQ", title: "Hậu trường lookbook" },
      { type: "divider", style: "solid" },
      { type: "form", provider: "typeform", url: "https://form.typeform.com/to/demo", title: "Nhận lookbook và ưu đãi sớm" },
      { type: "map", provider: "google", url: "https://www.google.com/maps/embed?pb=demo", title: "Ghé studio của chúng tôi" },
    ],
  },
  vcard: {
    avatarFileId: `${SAMPLE_PREFIX}avatar`,
    firstName: "Minh",
    lastName: "Nguyễn",
    phones: [{ label: "Di động", value: "+84 901 234 567" }],
    emails: [{ label: "Công việc", value: "minh@example.com" }],
    websites: [{ label: "Website", value: "https://example.com" }],
    address: "123 Nguyễn Huệ, Quận 1, TP.HCM",
    company: "An Nhiên Studio",
    jobTitle: "Giám đốc sáng tạo",
    summary: "Kết nối ý tưởng, thiết kế và trải nghiệm số.",
    socials: [{ platform: "LinkedIn", url: "https://linkedin.com/in/example" }],
  },
  gallery: {
    title: "Khoảnh khắc mới",
    description: "Một vài hình ảnh nổi bật từ bộ sưu tập mùa hè.",
    websiteUrl: "https://example.com/bo-suu-tap",
    imageFileIds: [
      `${SAMPLE_PREFIX}gallery-1`,
      `${SAMPLE_PREFIX}gallery-2`,
      `${SAMPLE_PREFIX}gallery-3`,
    ],
  },
  menu: {
    logoFileId: `${SAMPLE_PREFIX}logo`,
    restaurantName: "Bếp Nhà Mình",
    description: "Món Việt theo mùa, nấu mới mỗi ngày.",
    sections: [
      {
        name: "Món được yêu thích",
        description: "Những lựa chọn được gọi nhiều nhất tuần này.",
        items: [
          {
            name: "Phở bò đặc biệt",
            translatedName: "Special beef pho",
            description: "Nước dùng hầm 12 giờ, bò tái và rau thơm.",
            price: "89.000 đ",
            imageFileId: `${SAMPLE_PREFIX}dish-1`,
            allergens: ["Gluten"],
          },
          {
            name: "Cơm gà Hội An",
            translatedName: "Hoi An chicken rice",
            description: "Gà xé, cơm nghệ và rau răm.",
            price: "79.000 đ",
            imageFileId: `${SAMPLE_PREFIX}dish-2`,
            allergens: [],
          },
        ],
      },
    ],
    openingHours: [
      { day: "monday", from: "08:00", to: "22:00", closed: false },
      { day: "sunday", closed: true },
    ],
    contacts: {
      phone: "+84 901 234 567",
      email: "hello@example.com",
      website: "https://example.com",
    },
    socials: [{ platform: "Instagram", url: "https://instagram.com/example" }],
  },
  app: {
    logoFileId: `${SAMPLE_PREFIX}app-logo`,
    appName: "Sống Xanh",
    developer: "An Nhiên Labs",
    description: "Theo dõi thói quen tốt và cùng nhau sống bền vững hơn.",
    websiteUrl: "https://example.com/app",
    stores: [
      { platform: "apple", url: "https://apps.apple.com" },
      { platform: "google", url: "https://play.google.com" },
    ],
  },
  coupon: {
    imageFileId: `${SAMPLE_PREFIX}coupon`,
    company: "An Nhiên Store",
    title: "Giảm 20% đơn hàng đầu tiên",
    description: "Ưu đãi dành riêng cho khách hàng mới.",
    badge: "ƯU ĐÃI ĐẶC BIỆT",
    revealLabel: "Mã giảm giá",
    code: "CHAOBAN20",
    validUntil: "2027-12-31",
    terms: "Áp dụng cho đơn hàng từ 500.000 đ. Không cộng dồn ưu đãi khác.",
    ctaLabel: "Dùng ưu đãi ngay",
    ctaUrl: "https://example.com/uu-dai",
    address: "123 Nguyễn Huệ, Quận 1, TP.HCM",
  },
  wifi: {
    ssid: "AnNhien Guest",
  },
  social: {
    title: "Kết nối cùng An Nhiên",
    description: "Theo dõi những câu chuyện và cập nhật mới nhất.",
    imageFileIds: [
      `${SAMPLE_PREFIX}social-1`,
      `${SAMPLE_PREFIX}social-2`,
      `${SAMPLE_PREFIX}social-3`,
    ],
    socials: [
      { platform: "Facebook", url: "https://facebook.com/example" },
      { platform: "Instagram", url: "https://instagram.com/example" },
      { platform: "YouTube", url: "https://youtube.com/@example" },
    ],
  },
} satisfies Record<QrContentType, Record<string, unknown>>;

const SEEDED_LIST_VALUES = new Set([
  "Trang chủ",
  "Instagram",
  "https://instagram.com/",
  "Món chính",
  "Di động",
  "Công việc",
  "Website",
]);

function sampleSvg(label: string, from: string, to: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="800" height="520" rx="48" fill="url(#g)"/><circle cx="660" cy="100" r="140" fill="white" opacity=".12"/><circle cx="110" cy="450" r="190" fill="white" opacity=".08"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="Inter,Noto Sans,Segoe UI,sans-serif" font-size="56" font-weight="700">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const SAMPLE_ASSET_URLS: Record<string, string> = {
  [`${SAMPLE_PREFIX}document`]: sampleSvg("PDF", "#0f766e", "#164e63"),
  [`${SAMPLE_PREFIX}pdf-thumbnail`]: "/pdf-default.png",
  [`${SAMPLE_PREFIX}avatar`]: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=480&h=480&q=82",
  [`${SAMPLE_PREFIX}cover`]: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&h=600&q=82",
  [`${SAMPLE_PREFIX}bio-avatar`]: "/avatar-default.png",
  [`${SAMPLE_PREFIX}bio-cover`]: "/cover-default.png",
  [`${SAMPLE_PREFIX}landing-image`]: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&h=800&q=82",
  [`${SAMPLE_PREFIX}gallery-1`]: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=720&h=720&q=82",
  [`${SAMPLE_PREFIX}gallery-2`]: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=720&h=720&q=82",
  [`${SAMPLE_PREFIX}gallery-3`]: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=720&h=720&q=82",
  [`${SAMPLE_PREFIX}logo`]: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=480&h=480&q=82",
  [`${SAMPLE_PREFIX}dish-1`]: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=720&h=720&q=82",
  [`${SAMPLE_PREFIX}dish-2`]: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=720&h=720&q=82",
  [`${SAMPLE_PREFIX}app-logo`]: "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=600&h=600&q=82",
  [`${SAMPLE_PREFIX}coupon`]: sampleSvg("Ưu đãi 20%", "#be123c", "#ea580c"),
  [`${SAMPLE_PREFIX}social-1`]: sampleSvg("Câu chuyện", "#2563eb", "#0891b2"),
  [`${SAMPLE_PREFIX}social-2`]: sampleSvg("Sản phẩm", "#c026d3", "#be123c"),
  [`${SAMPLE_PREFIX}social-3`]: sampleSvg("Cộng đồng", "#ea580c", "#ca8a04"),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasScalarValue(value: unknown): boolean {
  if (typeof value !== "string") return value !== undefined && value !== null;
  const normalized = value.trim();
  return (
    normalized !== "" && normalized !== "https://" && normalized !== "http://"
  );
}

function hasListValue(value: unknown): boolean {
  if (typeof value === "string")
    return hasScalarValue(value) && !SEEDED_LIST_VALUES.has(value.trim());
  if (Array.isArray(value)) return value.some(hasListValue);
  if (isRecord(value)) return Object.values(value).some(hasListValue);
  return value !== undefined && value !== null;
}

function hasInitialLandingSeed(contents: WizardContents): boolean {
  const [block] = contents.landing.blocks;
  return (
    !contents.landing.title.trim() &&
    contents.landing.blocks.length === 1 &&
    block?.id === "landing-hero-1" &&
    block.type === "hero" &&
    block.title === "Chào mừng bạn" &&
    block.subtitle === "Một trang giới thiệu ngắn gọn, đẹp và dễ chia sẻ." &&
    block.background === "#2563eb" &&
    block.textColor === "#ffffff"
  );
}

function mergePreviewValue(
  actual: unknown,
  sample: unknown,
  markSample: () => void,
): unknown {
  if (Array.isArray(sample)) {
    if (Array.isArray(actual) && actual.some(hasListValue)) return actual;
    markSample();
    return sample;
  }
  if (isRecord(sample)) {
    const actualRecord = isRecord(actual) ? actual : {};
    const result: Record<string, unknown> = { ...actualRecord };
    for (const [key, sampleValue] of Object.entries(sample)) {
      result[key] = mergePreviewValue(
        actualRecord[key],
        sampleValue,
        markSample,
      );
    }
    return result;
  }
  if (hasScalarValue(actual)) return actual;
  markSample();
  return sample;
}

function collectUploadedAssets(
  value: unknown,
  result: Record<string, string>,
): void {
  if (Array.isArray(value)) {
    for (const item of value) collectUploadedAssets(item, result);
    return;
  }
  if (!isRecord(value)) return;
  if (typeof value.id === "string" && typeof value.url === "string") {
    result[value.id] = value.url;
  }
  for (const child of Object.values(value))
    collectUploadedAssets(child, result);
}

function collectSampleAssets(
  value: unknown,
  result: Record<string, string>,
): void {
  if (typeof value === "string" && value.startsWith(SAMPLE_PREFIX)) {
    const url = SAMPLE_ASSET_URLS[value];
    if (url) result[value] = url;
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectSampleAssets(item, result);
    return;
  }
  if (isRecord(value)) {
    for (const child of Object.values(value))
      collectSampleAssets(child, result);
  }
}

export function buildPreviewContent(
  type: QrContentType,
  contents: WizardContents,
): PreviewContent {
  const actual = buildContentPayload(type, contents);
  if (type === "landing" && hasInitialLandingSeed(contents)) actual.blocks = [];
  let hasSamples = false;
  const content = mergePreviewValue(actual, SAMPLE_CONTENT[type], () => {
    hasSamples = true;
  }) as Record<string, unknown>;
  const assetUrls: Record<string, string> = {};
  collectUploadedAssets(contents[type], assetUrls);
  collectSampleAssets(content, assetUrls);
  return { content, assetUrls, hasSamples };
}
