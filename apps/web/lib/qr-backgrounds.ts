import type { QrBackgroundTemplate } from "@qr/qr-core/design";

export const IMAGE_QR_SIZE = 1200;
export const DEFAULT_PHOTO_OPACITY = 22;

export const QR_BACKGROUNDS = {
  jade: { vi: "Ngọc bích", code: "aqua" },
  orchid: { vi: "Hoa lan", code: "iris" },
  amber: { vi: "Hổ phách", code: "ink" },
  koi: { vi: "Cá Koi", code: "aqua" },
  cobalt: { vi: "Xanh coban", code: "ink" },
  sakura: { vi: "Hoa anh đào", code: "iris" },
  onyx: { vi: "Mã não đen", code: "ink" },
  citrus: { vi: "Cam chanh", code: "aqua" },
  rose: { vi: "Hồng ngọc", code: "iris" },
  cosmos: { vi: "Vũ trụ", code: "ink" },
  amethyst: { vi: "Thạch anh tím", code: "iris" },
  reef: { vi: "Rạn san hô", code: "aqua" },
  aurora: { vi: "Cực quang", code: "ink" },
  bamboo: { vi: "Rừng trúc", code: "aqua" },
  lanterns: { vi: "Đèn lồng Hội An", en: "Hoi An Lanterns", code: "ink" },
  tropics: { vi: "Biển nhiệt đới", en: "Tropical Beach", code: "aqua" },
  music: { vi: "Nhạc neon", en: "Neon Music", code: "iris" },
  sunflowers: { vi: "Hoa hướng dương", en: "Sunflowers", code: "aqua" },
  frost: { vi: "Băng tuyết", en: "Winter Frost", code: "ink" },
  coffee: { vi: "Cà phê", en: "Coffee", code: "ink" },
  butterflies: { vi: "Bướm pha lê", en: "Glass Butterflies", code: "iris" },
  circuit: { vi: "Vi mạch", en: "Circuit Board", code: "aqua" },
  strawberry: { vi: "Dâu tây", en: "Strawberry", code: "iris" },
  waves: { vi: "Sóng biển", en: "Ocean Waves", code: "ink" },
  wedding: { vi: "Ngày cưới", en: "Wedding", code: "ink" },
  fireflies: { vi: "Đom đóm", en: "Fireflies", code: "aqua" },
  candy: { vi: "Kẹo ngọt", en: "Candy", code: "iris" },
  deco: { vi: "Art Deco", en: "Art Deco", code: "ink" },
} satisfies Record<QrBackgroundTemplate, { vi: string; en?: string; code: "aqua" | "iris" | "ink" }>;

export function qrBackgroundName(id: QrBackgroundTemplate, locale: string) {
  const background = QR_BACKGROUNDS[id];
  if (locale === "vi") return background.vi;
  return "en" in background ? background.en : id.charAt(0).toUpperCase() + id.slice(1);
}

export function qrBackgroundUrl(id: QrBackgroundTemplate) {
  return `/marketing/home/gallery/${id}.webp`;
}
