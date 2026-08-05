import { describe, expect, test } from "bun:test";
import { getPasswordRules, isPasswordValid } from "../src/password-policy.ts";

describe("password policy", () => {
  test("reports each requirement independently", () => {
    expect(getPasswordRules("Abcdef1!")).toEqual({
      minLength: true,
      uppercase: true,
      number: true,
      special: true,
    });
    expect(getPasswordRules("abcdef1!")).toEqual({
      minLength: true,
      uppercase: false,
      number: true,
      special: true,
    });
    expect(getPasswordRules("Abcdefg!")).toEqual({
      minLength: true,
      uppercase: true,
      number: false,
      special: true,
    });
    expect(getPasswordRules("Abcdefg1")).toEqual({
      minLength: true,
      uppercase: true,
      number: true,
      special: false,
    });
  });

  test("does not treat spaces as special characters", () => {
    expect(getPasswordRules("Abc def1").special).toBe(false);
    expect(isPasswordValid("Abc def1")).toBe(false);
  });

  test("accepts only passwords that meet every requirement", () => {
    expect(isPasswordValid("Abcdef1!")).toBe(true);
    expect(isPasswordValid("Abc1!")).toBe(false);
  });
});
