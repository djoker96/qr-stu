import { isRedirectUrl, isRule } from "@qr/qr-core/route-matching";
import type { QrContentType, WizardAdvanced } from "./wizard-model";

export function localDateTime(value: Date | string): string {
  const date = new Date(value);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function requiresDynamicLink(options: WizardAdvanced) {
  return !!(options.startsAt || options.expiryEnabled || options.scanLimitEnabled ||
    options.fallbackUrl || options.passwordEnabled || options.rules.length);
}

export function optionError(options: WizardAdvanced, type: QrContentType, vi: boolean): string | null {
  if (type === "wifi") return null;
  const { passwordEnabled, password, startsAt, expiryEnabled, expiresAt, scanLimitEnabled, scanLimit, fallbackUrl, rules } = options;
  if (passwordEnabled && (!password.trim() || password.length > 200)) {
    return vi ? "Nhập mật khẩu bảo vệ QR (tối đa 200 ký tự)." : "Enter the access password (up to 200 characters).";
  }
  const start = type === "url" && startsAt ? Date.parse(startsAt) : 0;
  if (!Number.isFinite(start)) return vi ? "Chọn thời gian bắt đầu hợp lệ." : "Choose a valid start time.";
  if (expiryEnabled && !(Date.parse(expiresAt) > Math.max(start, Date.now()))) {
    return vi ? "Giờ hết hạn phải sau giờ bắt đầu và thời điểm hiện tại." : "Expiration must be later than the start time and the current time.";
  }
  if (scanLimitEnabled && (!Number.isInteger(scanLimit) || scanLimit < 1 || scanLimit > 2147483647)) {
    return vi ? "Số lượt quét tối đa phải là số nguyên từ 1 đến 2.147.483.647." : "Enter a whole scan limit from 1 to 2,147,483,647.";
  }
  if (fallbackUrl && (!isRedirectUrl(fallbackUrl) || fallbackUrl.length > 2000)) {
    return vi ? "Nhập URL dự phòng HTTP hoặc HTTPS hợp lệ." : "Enter a valid HTTP or HTTPS fallback URL.";
  }
  if (type === "url" && !rules.every(isRule)) {
    return vi ? "Mỗi quy tắc cần ít nhất một điều kiện và URL đích hợp lệ." : "Each rule needs a condition and a valid destination URL.";
  }
  return null;
}

export function dynamicOptions(options: WizardAdvanced, type: QrContentType) {
  if (type === "wifi") return {};
  return {
    ...(type === "url" && options.startsAt && { startsAt: new Date(options.startsAt).toISOString() }),
    ...(type === "url" && options.rules.length > 0 && { rules: options.rules }),
    ...(options.passwordEnabled && { password: options.password }),
    ...(options.expiryEnabled && { expiresAt: new Date(options.expiresAt).toISOString() }),
    ...(options.scanLimitEnabled && { scanLimit: options.scanLimit }),
    ...(options.fallbackUrl && { fallbackUrl: options.fallbackUrl }),
  };
}
