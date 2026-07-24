import {
  buildContentPayload,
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
    company: "Công ty An Nhiên",
    title: "Cẩm nang sản phẩm 2026",
    description:
      "Khám phá bộ sưu tập mới và những câu chuyện phía sau sản phẩm.",
    websiteUrl: "https://example.com/cam-nang",
    buttonLabel: "Xem tài liệu",
  },
  links: {
    avatarFileId: `${SAMPLE_PREFIX}avatar`,
    title: "Thương hiệu Việt",
    description: "Mọi kênh chính thức của chúng tôi ở một nơi.",
    links: [
      { label: "Khám phá sản phẩm", url: "https://example.com/san-pham" },
      { label: "Cửa hàng trực tuyến", url: "https://example.com/cua-hang" },
      { label: "Liên hệ tư vấn", url: "https://example.com/lien-he" },
    ],
    socials: [
      { platform: "Facebook", url: "https://facebook.com/example" },
      { platform: "Instagram", url: "https://instagram.com/example" },
      { platform: "TikTok", url: "https://tiktok.com/@example" },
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
      { platform: "amazon", url: "https://amazon.com/appstore" },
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
  [`${SAMPLE_PREFIX}avatar`]: sampleSvg("AN", "#ea580c", "#be123c"),
  [`${SAMPLE_PREFIX}gallery-1`]: sampleSvg("Mùa hè", "#0284c7", "#0f766e"),
  [`${SAMPLE_PREFIX}gallery-2`]: sampleSvg("Sắc màu", "#ca8a04", "#ea580c"),
  [`${SAMPLE_PREFIX}gallery-3`]: sampleSvg("Bình yên", "#65a30d", "#0f766e"),
  [`${SAMPLE_PREFIX}logo`]: sampleSvg("BN", "#9a3412", "#ca8a04"),
  [`${SAMPLE_PREFIX}dish-1`]: sampleSvg("Phở bò", "#b45309", "#7c2d12"),
  [`${SAMPLE_PREFIX}dish-2`]: sampleSvg("Cơm gà", "#ca8a04", "#ea580c"),
  [`${SAMPLE_PREFIX}app-logo`]: sampleSvg("SX", "#16a34a", "#0f766e"),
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
  let hasSamples = false;
  const content = mergePreviewValue(actual, SAMPLE_CONTENT[type], () => {
    hasSamples = true;
  }) as Record<string, unknown>;
  const assetUrls: Record<string, string> = {};
  collectUploadedAssets(contents[type], assetUrls);
  collectSampleAssets(content, assetUrls);
  return { content, assetUrls, hasSamples };
}
