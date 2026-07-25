import { describe, expect, test } from "bun:test";
import { ContentValidationError } from "../src/content.ts";
import { validateQrDesign } from "../src/design.ts";

function design(patch: Record<string, unknown>) {
  return { version: 1, foreground: "#17202a", background: "#ffffff", ...patch };
}

describe("validateQrDesign — nền trong suốt", () => {
  test("background 'transparent' hợp lệ", () => {
    expect(() => validateQrDesign(design({ background: "transparent" }))).not.toThrow();
  });

  test("foreground 'transparent' bị chặn (QR sẽ không quét được)", () => {
    expect(() => validateQrDesign(design({ foreground: "transparent" }))).toThrow(
      ContentValidationError,
    );
  });

  test("gradient.color 'transparent' bị chặn", () => {
    expect(() =>
      validateQrDesign(
        design({ gradient: { type: "linear", color: "transparent", rotation: 45 } }),
      ),
    ).toThrow(ContentValidationError);
  });

  test("vẫn chỉ nhận hex 6 ký tự cho các màu khác", () => {
    expect(() => validateQrDesign(design({ background: "#abc" }))).toThrow(
      ContentValidationError,
    );
    expect(() => validateQrDesign(design({ background: "rgba(0,0,0,0)" }))).toThrow(
      ContentValidationError,
    );
    expect(() => validateQrDesign(design({ background: "none" }))).toThrow(
      ContentValidationError,
    );
    expect(() => validateQrDesign(design({ foreground: "#abc" }))).toThrow(
      ContentValidationError,
    );
  });
});
