import { expect, test } from "bun:test";
import { evaluateRules } from "@qr/qr-core/route-matching";

const destination = "https://offer.example/";
const localTime = (start: string, end: string, timeZone = "Asia/Ho_Chi_Minh") => ({
  conditions: { time: { start, end, timeZone } },
  destination,
});
const at = (utc: string) => ({ now: new Date(`2026-06-01T${utc}:00Z`) });

test("matches a primary language alongside all other restrictions", () => {
  const rules = [{ conditions: { languages: ["vi"], countries: ["VN"] }, destination }];
  expect(evaluateRules(rules, { language: "VI-vn", country: "VN" })).toBe(destination);
  expect(evaluateRules(rules, { language: "en", country: "VN" })).toBeNull();
  expect(evaluateRules(rules, { language: null, country: "VN" })).toBeNull();
  expect(evaluateRules(rules, { language: "vi", country: "FR" })).toBeNull();
});

test("uses the rule's local clock, including start but excluding end", () => {
  const rules = [localTime("08:00", "17:30")];
  expect(evaluateRules(rules, at("00:59"))).toBeNull();
  expect(evaluateRules(rules, at("01:00"))).toBe(destination);
  expect(evaluateRules(rules, at("10:29"))).toBe(destination);
  expect(evaluateRules(rules, at("10:30"))).toBeNull();
});

test("handles cross-midnight windows and skips invalid time zones", () => {
  const rules = [localTime("22:00", "01:00")];
  expect(evaluateRules(rules, at("14:59"))).toBeNull();
  expect(evaluateRules(rules, at("15:00"))).toBe(destination);
  expect(evaluateRules(rules, at("17:00"))).toBe(destination);
  expect(evaluateRules(rules, at("18:00"))).toBeNull();
  expect(evaluateRules([localTime("08:00", "17:30", "Bad/Zone")], at("10:29"))).toBeNull();
});
