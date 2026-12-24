import type { QrDesign } from "@qr/qr-core";
import { IMAGE_QR_SIZE as size } from "@/lib/qr-backgrounds";
import { createStyledQrRenderer, normalizeQrSvgSize } from "@/lib/qr-renderer";

export async function downloadImageQr(data: string, design: QrDesign, backgroundImage: string, opacity: number, logoUrl?: string) {
  const renderer = await createStyledQrRenderer({
    data,
    design: design.backgroundTemplate ? design : { ...design, background: "transparent" },
    size,
    logoUrl,
  });
  const raw = await renderer.getRawData("svg");
  if (!(raw instanceof Blob)) throw new Error("qr_export_failed");
  const qrUrl = URL.createObjectURL(new Blob([normalizeQrSvgSize(await raw.text(), size)], { type: "image/svg+xml" }));
  try {
    const qr = new Image();
    qr.src = qrUrl;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");
    if (!design.backgroundTemplate) {
      const background = new Image();
      background.src = backgroundImage;
      await background.decode();
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);
      context.globalAlpha = opacity / 100;
      const crop = Math.min(background.naturalWidth, background.naturalHeight);
      context.drawImage(background, (background.naturalWidth - crop) / 2, (background.naturalHeight - crop) / 2, crop, crop, 0, 0, size, size);
      context.globalAlpha = 1;
    }
    await qr.decode();
    context.drawImage(qr, 0, 0, size, size);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((file) => file ? resolve(file) : reject(new Error("qr_export_failed")), "image/png"));
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "qr-stu-image-qr.png";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally { URL.revokeObjectURL(qrUrl); }
}
