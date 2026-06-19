import { test, expect, describe } from "bun:test";

// Pure validation logic extracted inline for testing
function validateDates(startDate?: Date | null, endDate?: Date | null): void {
  if (startDate && endDate && endDate <= startDate) {
    throw new Error("endDate must be after startDate");
  }
}

describe("campaign date validation", () => {
  test("valid: endDate after startDate", () => {
    expect(() =>
      validateDates(new Date("2026-01-01"), new Date("2026-02-01"))
    ).not.toThrow();
  });

  test("invalid: endDate before startDate", () => {
    expect(() =>
      validateDates(new Date("2026-02-01"), new Date("2026-01-01"))
    ).toThrow("after startDate");
  });

  test("invalid: endDate equal startDate", () => {
    expect(() =>
      validateDates(new Date("2026-01-01"), new Date("2026-01-01"))
    ).toThrow("after startDate");
  });

  test("valid: no dates", () => {
    expect(() => validateDates(undefined, undefined)).not.toThrow();
  });

  test("valid: only startDate", () => {
    expect(() => validateDates(new Date("2026-01-01"), undefined)).not.toThrow();
  });

  test("valid: only endDate", () => {
    expect(() => validateDates(undefined, new Date("2026-01-01"))).not.toThrow();
  });
});
