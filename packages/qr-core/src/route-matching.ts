import type { RuleCondition } from "@qr/db";

export type { RuleCondition };
export { isRule, isRedirectUrl, MAX_REDIRECT_RULES } from "./rule-validation.ts";

export interface ScanContext {
  country?: string | null;
  device?: string | null;
  os?: string | null;
  browser?: string | null;
  language?: string | null;
  now?: Date;
}

function matches(values: string[] | undefined, value?: string | null): boolean {
  return !values?.length || (!!value && values.includes(value));
}

function matchesTime({ start, end, timeZone }: NonNullable<RuleCondition["time"]>, now: Date): boolean {
  try {
    // A fixed 00:00–23:59 clock keeps lexical comparisons valid at midnight.
    const local = new Intl.DateTimeFormat("en-GB", {
      timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit",
    }).format(now);
    return start <= end ? local >= start && local < end : local >= start || local < end;
  } catch {
    // Skip invalid legacy time zones without disrupting other destinations.
    return false;
  }
}

/** Rules arrive in priority order. All specified dimensions of a rule must match. */
export function evaluateRules(
  rules: Array<{ conditions: RuleCondition; destination: string }>,
  context: ScanContext,
): string | null {
  const language = context.language?.split("-", 1)[0]?.toLowerCase();
  const now = context.now ?? new Date();
  for (const { conditions, destination } of rules) {
    if (matches(conditions.countries, context.country)
        && matches(conditions.devices, context.device)
        && matches(conditions.os, context.os)
        && matches(conditions.browsers, context.browser)
        && matches(conditions.languages, language)
        && (!conditions.time || matchesTime(conditions.time, now))) {
      return destination;
    }
  }
  return null;
}
