import { describe, expect, test } from "bun:test";
import { createInitialWizardState } from "./wizard-model";
import { draftWizardState } from "./wizard-draft";

describe("draftWizardState", () => {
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
