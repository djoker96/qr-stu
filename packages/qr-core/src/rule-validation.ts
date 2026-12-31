import type { RuleCondition } from "@qr/db";
import type { CachedRule } from "./redirect-rule.ts";

export const MAX_REDIRECT_RULES = 20;

export function isRedirectUrl(value: unknown): value is string {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value) || /\p{Cc}/u.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isTimeRange(value: unknown): boolean {
  if (!isRecord(value) || Object.keys(value).length !== 3) return false;
  const { start, end, timeZone } = value;
  if (typeof start !== "string" || typeof end !== "string" || start === end || !clock.test(start) || !clock.test(end)) return false;
  if (typeof timeZone !== "string" || !/^[A-Za-z]/.test(timeZone)) return false;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const patterns: Record<Exclude<keyof RuleCondition, "time">, RegExp> = {
  countries: /^[A-Z]{2}$/,
  devices: /^(mobile|desktop)$/,
  os: /^(Android|iOS|Windows|macOS|Linux)$/,
  browsers: /^(Chrome|Firefox|Safari|Edge)$/,
  languages: /^[a-z]{2,3}$/,
};

/** The existing rules editor also supports an explicit catch-all destination. */
export function isRuleCondition(value: unknown): value is RuleCondition {
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([key, field]) => {
    if (key === "time") return field === undefined || isTimeRange(field);
    if (!Object.hasOwn(patterns, key)) return false;
    if (field === undefined) return true;
    if (!Array.isArray(field)) return false;
    const pattern = patterns[key as keyof typeof patterns];
    return field.every(item => typeof item === "string" && pattern.test(item));
  });
}

/** A new QR already has a default URL, so each extra destination must be conditional. */
export function isRule(input: unknown): input is CachedRule {
  return isRecord(input) && Object.keys(input).length === 2 && isRedirectUrl(input.destination)
    && isRuleCondition(input.conditions)
    && Object.values(input.conditions).some(field => field && (!Array.isArray(field) || field.length > 0));
}
