import { ContentValidationError } from "./content.ts";

export type QrDotStyle =
  | "square"
  | "rounded"
  | "dots"
  | "classy"
  | "classy-rounded"
  | "extra-rounded"
  | "diamond"
  | "cross"
  | "mosaic"
  | "plus"
  | "star"
  | "heart"
  | "sparkle"
  | "small-square";
export type QrCornerSquareStyle = "square" | "dot" | "rounded" | "classy" | "classy-rounded" | "extra-rounded";
export type QrCornerDotStyle =
  | "square"
  | "dot"
  | "star"
  | "diamond"
  | "cross"
  | "flower"
  | "plus"
  | "club"
  | "heart";
const QR_FRAME_STYLES = [
  "none",
  "caption",
  "badge",
  "speech",
  "banner",
  "tote-bag",
  "ribbon",
  "pin-footer",
  "phone",
  "pointer-caption",
  "detached-caption",
  "beer-mug",
] as const;
export type QrFrameStyle = (typeof QR_FRAME_STYLES)[number];

export interface QrDesign {
  version: 1;
  foreground: string;
  background: string;
  dots?: QrDotStyle;
  cornerSquare?: QrCornerSquareStyle;
  cornerDot?: QrCornerDotStyle;
  gradient?: {
    type: "linear" | "radial";
    color: string;
    rotation: number;
  };
  logoFileId?: string;
  logoSize?: number;
  frame?: QrFrameStyle;
  frameText?: string;
  margin?: number;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Sentinel cho nền trong suốt, lưu thẳng trong design.background. */
export const TRANSPARENT_BACKGROUND = "transparent";

/**
 * Chỉ design.background được phép trong suốt: foreground trong suốt = QR không
 * quét được, gradient stop trong suốt = vô nghĩa.
 */
function color(value: unknown, field: string, allowTransparent = false): void {
  if (allowTransparent && value === TRANSPARENT_BACKGROUND) return;
  if (typeof value !== "string" || !HEX_COLOR.test(value)) {
    throw new ContentValidationError(`field '${field}' phải là màu hex`);
  }
}

function enumValue(value: unknown, field: string, allowed: readonly string[]): void {
  if (value !== undefined && (typeof value !== "string" || !allowed.includes(value))) {
    throw new ContentValidationError(`field '${field}' không hợp lệ`);
  }
}

export function validateQrDesign(value: Record<string, unknown>): asserts value is Record<string, unknown> & QrDesign {
  if (value.version !== 1) throw new ContentValidationError("design.version phải bằng 1");
  color(value.foreground, "design.foreground");
  color(value.background, "design.background", true);
  enumValue(value.dots, "design.dots", [
    "square",
    "rounded",
    "dots",
    "classy",
    "classy-rounded",
    "extra-rounded",
    "diamond",
    "cross",
    "mosaic",
    "plus",
    "star",
    "heart",
    "sparkle",
    "small-square",
  ]);
  enumValue(value.cornerSquare, "design.cornerSquare", ["square", "dot", "rounded", "classy", "classy-rounded", "extra-rounded"]);
  enumValue(value.cornerDot, "design.cornerDot", [
    "square",
    "dot",
    "star",
    "diamond",
    "cross",
    "flower",
    "plus",
    "club",
    "heart",
  ]);
  enumValue(value.frame, "design.frame", QR_FRAME_STYLES);

  if (value.gradient !== undefined) {
    if (!value.gradient || typeof value.gradient !== "object" || Array.isArray(value.gradient)) {
      throw new ContentValidationError("design.gradient không hợp lệ");
    }
    const gradient = value.gradient as Record<string, unknown>;
    enumValue(gradient.type, "design.gradient.type", ["linear", "radial"]);
    color(gradient.color, "design.gradient.color");
    if (typeof gradient.rotation !== "number" || gradient.rotation < 0 || gradient.rotation > 360) {
      throw new ContentValidationError("design.gradient.rotation phải từ 0 đến 360");
    }
  }
  if (value.logoFileId !== undefined && (typeof value.logoFileId !== "string" || !value.logoFileId)) {
    throw new ContentValidationError("design.logoFileId không hợp lệ");
  }
  if (value.logoSize !== undefined && (typeof value.logoSize !== "number" || value.logoSize < 0.1 || value.logoSize > 0.4)) {
    throw new ContentValidationError("design.logoSize phải từ 0.1 đến 0.4");
  }
  if (value.frameText !== undefined && (typeof value.frameText !== "string" || value.frameText.length > 40)) {
    throw new ContentValidationError("design.frameText tối đa 40 ký tự");
  }
  if (value.margin !== undefined && (typeof value.margin !== "number" || value.margin < 0 || value.margin > 20)) {
    throw new ContentValidationError("design.margin phải từ 0 đến 20");
  }
}
