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
} satisfies Record<QrBackgroundTemplate, { vi: string; code: "aqua" | "iris" | "ink" }>;

export function qrBackgroundName(id: QrBackgroundTemplate, locale: string) {
  return locale === "vi" ? QR_BACKGROUNDS[id].vi : id.charAt(0).toUpperCase() + id.slice(1);
}

export function qrBackgroundUrl(id: QrBackgroundTemplate) {
  return `/marketing/home/gallery/${id}.webp`;
}
