import { coerceBarcodeInput, DEFAULT_BARCODE_STYLE, isBarcodeFormat, type BarcodeDesign } from "./barcode-data";

export const MAX_BARCODE_NAME = 120;

/** Dữ liệu mã vạch đã lưu, dạng gửi xuống trình duyệt. */
export interface SavedBarcode {
  id: string;
  name: string;
  format: string;
  value: string;
  addon: string | null;
  design: Record<string, unknown>;
  createdAt: string;
}

export function toSavedBarcode(row: Omit<SavedBarcode, "createdAt"> & { createdAt: Date }): SavedBarcode {
  const { id, name, format, value, addon, design, createdAt } = row;
  return { id, name, format, value, addon, design, createdAt: createdAt.toISOString() };
}

/** Bản ghi cũ hoặc bị sửa tay vẫn mở được: phần thiết kế hỏng thì về mặc định. */
export function savedBarcodeDesign({ format, value, addon, design }: Pick<SavedBarcode, "format" | "value" | "addon" | "design">): BarcodeDesign {
  const data = { format, value, ...(addon ? { addon } : {}) };
  return coerceBarcodeInput({ ...design, ...data })
    ?? { ...DEFAULT_BARCODE_STYLE, value, ...(addon ? { addon } : {}), format: isBarcodeFormat(format) ? format : "code-128" };
}

export const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
