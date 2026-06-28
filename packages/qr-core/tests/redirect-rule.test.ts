import { describe, expect, test } from "bun:test";

// Test evaluateRules as a pure function without DB dependency.
// This mirrors the logic in redirect-rule.ts and apps/redirect/src/index.ts.

interface EvalCondition {
  countries?: string[];
  devices?: ("mobile" | "desktop")[];
  os?: string[];
  browsers?: string[];
}

interface EvalContext {
  country?: string | null;
  device?: string | null;
  os?: string | null;
  browser?: string | null;
}

function matchesCondition(cond: EvalCondition, ctx: EvalContext): boolean {
  if (cond.countries && cond.countries.length > 0) {
    if (!ctx.country || !cond.countries.includes(ctx.country)) return false;
  }
  if (cond.devices && cond.devices.length > 0) {
    if (!ctx.device || !cond.devices.includes(ctx.device as "mobile" | "desktop")) return false;
  }
  if (cond.os && cond.os.length > 0) {
    if (!ctx.os || !cond.os.includes(ctx.os)) return false;
  }
  if (cond.browsers && cond.browsers.length > 0) {
    if (!ctx.browser || !cond.browsers.includes(ctx.browser)) return false;
  }
  return true;
}

// Helper to create typed arrays without repeating type annotations
function rule(conditions: EvalCondition, destination: string) {
  return { conditions, destination };
}

function evaluateRules(
  rules: Array<{ conditions: EvalCondition; destination: string }>,
  ctx: EvalContext,
): string | null {
  for (const rule of rules) {
    if (matchesCondition(rule.conditions, ctx)) {
      return rule.destination;
    }
  }
  return null;
}

describe("evaluateRules", () => {
  test("no rules → null", () => {
    expect(evaluateRules([], { country: "VN" })).toBeNull();
  });

  test("match country → destination", () => {
    const rules = [
      rule({ countries: ["VN"] }, "https://vn.example.com"),
      rule({ countries: ["US"] }, "https://us.example.com"),
    ];
    expect(evaluateRules(rules, { country: "VN" })).toBe("https://vn.example.com");
    expect(evaluateRules(rules, { country: "US" })).toBe("https://us.example.com");
  });

  test("no country match → null", () => {
    const rules = [
      rule({ countries: ["VN"] }, "https://vn.example.com"),
    ];
    expect(evaluateRules(rules, { country: "JP" })).toBeNull();
  });

  test("match device → destination", () => {
    const rules = [
      rule({ devices: ["mobile"] }, "https://m.example.com"),
      rule({ devices: ["desktop"] }, "https://desktop.example.com"),
    ];
    expect(evaluateRules(rules, { device: "mobile" })).toBe("https://m.example.com");
    expect(evaluateRules(rules, { device: "desktop" })).toBe("https://desktop.example.com");
  });

  test("match OS → destination", () => {
    const rules = [
      rule({ os: ["Android"] }, "https://play.google.com"),
      rule({ os: ["iOS"] }, "https://apps.apple.com"),
    ];
    expect(evaluateRules(rules, { os: "Android" })).toBe("https://play.google.com");
    expect(evaluateRules(rules, { os: "iOS" })).toBe("https://apps.apple.com");
    expect(evaluateRules(rules, { os: "Windows" })).toBeNull();
  });

  test("match browser → destination", () => {
    const rules = [
      rule({ browsers: ["Chrome"] }, "https://chrome.example.com"),
    ];
    expect(evaluateRules(rules, { browser: "Chrome" })).toBe("https://chrome.example.com");
    expect(evaluateRules(rules, { browser: "Firefox" })).toBeNull();
  });

  test("match OS + browser combined", () => {
    const rules = [
      rule({ os: ["iOS"], browsers: ["Safari"] }, "https://ios-safari.example.com"),
    ];
    expect(evaluateRules(rules, { os: "iOS", browser: "Safari" })).toBe(
      "https://ios-safari.example.com",
    );
    expect(evaluateRules(rules, { os: "iOS", browser: "Chrome" })).toBeNull();
    expect(evaluateRules(rules, { os: "Android", browser: "Safari" })).toBeNull();
  });

  test("first matching rule wins (priority order)", () => {
    const rules = [
      rule({ countries: ["VN"] }, "https://vn-specific.example.com"),
      rule({ devices: ["mobile"] }, "https://mobile.example.com"),
      rule({}, "https://catch-all.example.com"),
    ];
    // VN mobile → first country rule wins
    expect(evaluateRules(rules, { country: "VN", device: "mobile" })).toBe(
      "https://vn-specific.example.com",
    );
    // JP mobile → skip country, match device
    expect(evaluateRules(rules, { country: "JP", device: "mobile" })).toBe(
      "https://mobile.example.com",
    );
  });

  test("empty conditions → wildcard (matches all)", () => {
    const rules = [
      rule({}, "https://catch-all.example.com"),
    ];
    expect(evaluateRules(rules, { country: "VN", device: "mobile" })).toBe(
      "https://catch-all.example.com",
    );
    expect(evaluateRules(rules, { country: "JP", device: "desktop" })).toBe(
      "https://catch-all.example.com",
    );
    expect(evaluateRules(rules, {})).toBe("https://catch-all.example.com");
  });

  test("country + device + OS combination match", () => {
    const rules = [
      rule(
        { countries: ["VN"], devices: ["mobile"], os: ["Android"] },
        "https://vn-android-mobile.example.com",
      ),
    ];
    expect(
      evaluateRules(rules, { country: "VN", device: "mobile", os: "Android" }),
    ).toBe("https://vn-android-mobile.example.com");

    // missing OS
    expect(
      evaluateRules(rules, { country: "VN", device: "mobile", os: "iOS" }),
    ).toBeNull();

    // missing device
    expect(
      evaluateRules(rules, { country: "VN", device: "desktop", os: "Android" }),
    ).toBeNull();

    // missing country
    expect(
      evaluateRules(rules, { country: "US", device: "mobile", os: "Android" }),
    ).toBeNull();
  });
});
