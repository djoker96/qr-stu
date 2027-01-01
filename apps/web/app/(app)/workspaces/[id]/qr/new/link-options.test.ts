import { expect, test } from "bun:test";
import { createInitialWizardState, validateWizardContent } from "./wizard-model";
import { dynamicOptions, optionError, requiresDynamicLink } from "./link-options";

test("URL schedules use the browser's local time and only active options are submitted", () => {
  const options = { ...createInitialWizardState().advanced,
    startsAt: "2098-01-01T11:30", expiresAt: "2098-01-02T14:00", expiryEnabled: true,
    password: "ignored", scanLimit: 500,
    rules: [{ destination: "https://example.com/en", conditions: { languages: ["en"] } }],
  };
  expect(optionError(options, "url", true)).toBeNull();
  expect(requiresDynamicLink(options)).toBe(true);
  expect(dynamicOptions(options, "url")).toEqual({
    startsAt: new Date(2098, 0, 1, 11, 30).toISOString(),
    expiresAt: new Date(2098, 0, 2, 14).toISOString(), rules: options.rules,
  });
  expect(dynamicOptions(options, "wifi")).toEqual({});
  expect(dynamicOptions(options, "pdf")).not.toHaveProperty("rules");
  expect(dynamicOptions(options, "pdf")).not.toHaveProperty("startsAt");
});

test("blocks expired schedules, invalid limits, missing secrets and unsafe destinations", () => {
  const base = createInitialWizardState().advanced;
  expect(requiresDynamicLink(base)).toBe(false);
  for (const patch of [
    { startsAt: "bad" }, { expiryEnabled: true, expiresAt: "2001-01-01" },
    { expiryEnabled: true, expiresAt: "2098-01-01T00:30", startsAt: "2098-01-02T00:30" },
    { scanLimitEnabled: true, scanLimit: 0.1 }, { passwordEnabled: true, password: " " },
    { fallbackUrl: "javascript:bad" }, { rules: [{ conditions: {}, destination: "https://example.com" }] },
  ]) expect(optionError({ ...base, ...patch }, "url", true)).toBeTruthy();
});

test("the URL wizard rejects credentials and values that would be truncated when restored", () => {
  const { contents } = createInitialWizardState();
  for (const url of ["https://user@example.com", "https://example.com/?utm_content=" + "x".repeat(2000)]) {
    contents.url.url = url;
    expect(validateWizardContent("url", contents)).not.toHaveLength(0);
  }
});
