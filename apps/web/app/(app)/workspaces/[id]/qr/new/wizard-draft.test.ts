import { describe, expect, test } from "bun:test";
import { createInitialWizardState } from "./wizard-model";
import { draftWizardState } from "./wizard-draft";

describe("draftWizardState", () => {
  test("rejects drafts before truncation or a default value can change the destination", () => {
    const state = createInitialWizardState();
    const longUrl = "https://example.com/?utm_source=" + "x".repeat(2000);
    for (const url of [longUrl, null, "https://user@example.com"]) {
      expect(draftWizardState({ ...state, type: "url", contents: { url: { url } } })).toBeNull();
    }
    expect(draftWizardState({ ...state, advanced: { fallbackUrl: longUrl } })).toBeNull();
  });

  test("restores local artwork beyond ordinary text limits without accepting injected workspace IDs", () => {
    const state = createInitialWizardState();
    const logo = "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg">${" ".repeat(2500)}</svg>`);
    const background = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    const design = { ...state.design, logoSize: 0.37, backgroundOpacity: 0, logoFileId: "injected", backgroundTemplate: "jade" };
    const pendingArtwork = { background, logo };
    const draft = draftWizardState({ ...state, design, pendingArtwork });
    expect(draft?.pendingArtwork).toEqual(pendingArtwork);
    expect(draft?.design).toMatchObject({ backgroundOpacity: 0, logoSize: 0.37 });
    expect(draft?.design.logoFileId).toBeUndefined();
    expect(draft?.design.backgroundTemplate).toBeUndefined();
    expect(draftWizardState({ ...state, pendingArtwork: { logo: "https://example.com/logo" } })).toBeNull();
  });

  test("restores template opacity including zero without trusting arbitrary image sources", () => {
    const state = createInitialWizardState();
    const restored = (backgroundTemplate: string, backgroundOpacity: number) =>
      draftWizardState({ ...state, design: { ...state.design, backgroundTemplate, backgroundOpacity } })?.design;
    expect(restored("sakura", 0)).toMatchObject({ backgroundTemplate: "sakura", backgroundOpacity: 0 });
    expect(restored("cobalt", 57)).toMatchObject({ backgroundTemplate: "cobalt", backgroundOpacity: 57 });
    expect(restored("https://example.com/koi.png", 100)?.backgroundTemplate).toBeUndefined();
  });

  test("restores a valid draft but strips stored secrets", () => {
    const value = createInitialWizardState();
    value.type = "url";
    value.name = "Draft";
    value.advanced.password = "must-not-return";
    value.contents.wifi.password = "must-not-return";

    const restored = draftWizardState(value as unknown as Record<string, unknown>);
    expect(restored?.name).toBe("Draft");
    expect(restored?.advanced.password).toBe("");
    expect(restored?.contents.wifi.password).toBe("");
    expect(draftWizardState({ type: "unknown" })).toBeNull();
  });
});

test("restores ordered URL rules and rejects malformed, truncated or unsafe rules", () => {
  const state = createInitialWizardState();
  const draft = (rules: unknown) => draftWizardState({ ...state, type: "url", advanced: { ...state.advanced, rules } });
  const valid: typeof state.advanced.rules = [
    { conditions: { languages: ["vi"], time: { start: "21:00", end: "05:00", timeZone: "Asia/Ho_Chi_Minh" } }, destination: "https://example.com/vi" },
    { conditions: { devices: ["mobile"] }, destination: "https://example.com/mobile" },
  ];
  expect(draft(valid)?.advanced.rules).toEqual(valid);
  for (const invalid of [null, {}, [null], [{}], Array(21).fill(valid[0]), [{ ...valid[0], destination: "javascript:bad" }]]) {
    expect(draft(invalid)).toBeNull();
  }
});
