import { describe, expect, test } from "bun:test";
import { hexToHsv, hsvToHex, isValidHex } from "./color-picker.tsx";

describe("color-picker hex ↔ hsv", () => {
  test("round-trips known colors", () => {
    for (const hex of ["#000000", "#ffffff", "#241c15", "#2563eb", "#0f766e"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  test("pure hues map to full saturation/value", () => {
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    const g = hexToHsv("#00ff00");
    expect(g.h).toBe(120);
    expect(g.s).toBe(1);
    expect(g.v).toBe(1);
  });

  test("expands 3-digit hex", () => {
    expect(hsvToHex(hexToHsv("#abc"))).toBe("#aabbcc");
  });

  test("isValidHex accepts 3/6 digit with/without #, rejects junk", () => {
    expect(isValidHex("#abc")).toBe(true);
    expect(isValidHex("aabbcc")).toBe(true);
    expect(isValidHex("#12")).toBe(false);
    expect(isValidHex("nope")).toBe(false);
  });
});
