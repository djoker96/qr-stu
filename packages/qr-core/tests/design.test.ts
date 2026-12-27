import { describe, expect, test } from "bun:test";
import { ContentValidationError } from "../src/content.ts";
import { QR_BACKGROUND_TEMPLATES, readQrBackground, validateQrDesign } from "../src/design.ts";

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

describe("validateQrDesign — ảnh nền", () => {
  test("chỉ lưu ID tệp cá nhân, tách biệt với mẫu nền và giữ độ mờ 0%", () => {
    const backgroundFileId = "850d2cf4-49ac-400d-b4a3-0ae7641d233b";
    const choice = { backgroundFileId, backgroundOpacity: 0 };
    expect(() => validateQrDesign(design(choice))).not.toThrow();
    expect(readQrBackground(design(choice))).toEqual(choice);
    expect(readQrBackground({ backgroundFileId: "../other" })).toEqual({});
    for (const invalid of [
      { ...choice, backgroundTemplate: "jade" },
      { backgroundFileId: "data:image/jpeg;base64,YQ==" },
      { logoFileId: "https://example.org/logo.png" },
      { backgroundUrl: "data:image/jpeg;base64,YQ==" },
      { pendingArtwork: {} },
    ]) expect(() => validateQrDesign(design(invalid))).toThrow(ContentValidationError);
  });

  test("giữ được độ mờ 0–100% cho từng mẫu và mặc định hiện rõ", () => {
    expect(new Set(QR_BACKGROUND_TEMPLATES).size).toBe(28);
    for (const backgroundTemplate of QR_BACKGROUND_TEMPLATES) {
      expect(readQrBackground({ backgroundTemplate })).toEqual({ backgroundTemplate, backgroundOpacity: 100 });
      for (const backgroundOpacity of [0, 37, 100]) {
        const choice = { backgroundTemplate, backgroundOpacity };
        expect(() => validateQrDesign(design(choice))).not.toThrow();
        expect(readQrBackground(design(choice))).toEqual(choice);
      }
    }
    expect(readQrBackground(design({}))).toEqual({});
  });

  test("chỉ nhận tên mẫu hợp lệ và phần trăm nguyên", () => {
    for (const backgroundTemplate of ["../jade", "https://example.com/koi.webp", "data:image/png;base64,AAA", "unknown", null]) {
      expect(() => validateQrDesign(design({ backgroundTemplate }))).toThrow(ContentValidationError);
      expect(readQrBackground({ backgroundTemplate, backgroundOpacity: 50 })).toEqual({});
    }
    for (const backgroundOpacity of [-1, 101, NaN, Infinity, 0.5, "90", null]) {
      const value = design({ backgroundTemplate: "koi", backgroundOpacity });
      expect(() => validateQrDesign(value)).toThrow(ContentValidationError);
      expect(readQrBackground(value).backgroundOpacity).toBe(100);
    }
  });
});

describe("validateQrDesign — khung CTA", () => {
  const newFrames = [
    "tote-bag",
    "ribbon",
    "pin-footer",
    "phone",
    "pointer-caption",
    "detached-caption",
    "beer-mug",
  ] as const;

  test("chấp nhận 7 mẫu khung minh hoạ", () => {
    for (const frame of newFrames) {
      expect(() => validateQrDesign(design({ frame }))).not.toThrow();
    }
  });

  test("vẫn từ chối mã khung không được hỗ trợ", () => {
    expect(() => validateQrDesign(design({ frame: "unknown-frame" }))).toThrow(
      ContentValidationError,
    );
    for (const frame of ["hands", "chef", "coffee", "scooter", "envelope"])
      expect(() => validateQrDesign(design({ frame }))).toThrow(ContentValidationError);
  });
});

describe("validateQrDesign — mắt trong", () => {
  test("chấp nhận các shape mắt trong", () => {
    for (const cornerDot of [
      "star",
      "diamond",
      "cross",
      "flower",
      "plus",
      "club",
      "heart",
    ] as const) {
      expect(() => validateQrDesign(design({ cornerDot }))).not.toThrow();
    }
  });

  test("vẫn từ chối shape mắt trong không hỗ trợ", () => {
    expect(() => validateQrDesign(design({ cornerDot: "unknown-eye" }))).toThrow(
      ContentValidationError,
    );
  });
});

describe("validateQrDesign — mắt ngoài", () => {
  test("chấp nhận các kiểu mắt ngoài mở rộng", () => {
    for (const cornerSquare of ["rounded", "classy", "classy-rounded"] as const) {
      expect(() => validateQrDesign(design({ cornerSquare }))).not.toThrow();
    }
  });

  test("vẫn từ chối kiểu mắt ngoài không hỗ trợ", () => {
    expect(() => validateQrDesign(design({ cornerSquare: "unknown-eye" }))).toThrow(
      ContentValidationError,
    );
  });
});

describe("validateQrDesign — pattern", () => {
  test("chấp nhận các pattern mở rộng", () => {
    for (const dots of [
      "diamond",
      "cross",
      "mosaic",
      "plus",
      "star",
      "heart",
      "sparkle",
      "small-square",
    ] as const)
      expect(() => validateQrDesign(design({ dots }))).not.toThrow();
  });

  test("vẫn từ chối pattern không hỗ trợ", () => {
    expect(() => validateQrDesign(design({ dots: "unknown-pattern" }))).toThrow(
      ContentValidationError,
    );
  });
});
