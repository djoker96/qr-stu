import QRCode from "qrcode";

export interface QrRenderOptions {
  margin?: number;
  width?: number;
  color?: { dark?: string; light?: string };
}

// Render QR -> PNG data URL. Dùng cho QR thanh toán + QR sản phẩm.
export function renderPngDataUrl(data: string, opts: QrRenderOptions = {}): Promise<string> {
  return QRCode.toDataURL(data, { margin: opts.margin ?? 2, width: opts.width, color: opts.color });
}

// Render QR -> SVG string.
export function renderSvg(data: string, opts: QrRenderOptions = {}): Promise<string> {
  return QRCode.toString(data, { type: "svg", margin: opts.margin ?? 2, color: opts.color });
}
