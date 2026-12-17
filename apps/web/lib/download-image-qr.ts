import type { QrDesign } from "@qr/qr-core";
import { createStyledQrRenderer } from "@/lib/qr-renderer";

export async function downloadImageQr(data: string, design: QrDesign, backgroundImage: string) {
  const renderer = await createStyledQrRenderer({ data, design: { ...design, background: "transparent" }, size: 1200 });
  const raw = await renderer.getRawData("svg");
  if (!(raw instanceof Blob)) throw new Error("qr_export_failed");
  const qrUrl = URL.createObjectURL(raw);
  try {
    const background = new Image();
    const qr = new Image();
    background.src = backgroundImage;
    qr.src = qrUrl;
    await Promise.all([background.decode(), qr.decode()]);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1200;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 1200, 1200);
    context.globalAlpha = .22;
    const size = Math.min(background.naturalWidth, background.naturalHeight);
    context.drawImage(background, (background.naturalWidth - size) / 2, (background.naturalHeight - size) / 2, size, size, 0, 0, 1200, 1200);
    context.globalAlpha = 1;
    context.drawImage(qr, 0, 0, 1200, 1200);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((file) => file ? resolve(file) : reject(new Error("qr_export_failed")), "image/png"));
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "qr-stu-image-qr.png";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally { URL.revokeObjectURL(qrUrl); }
}
