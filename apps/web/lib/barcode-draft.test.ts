import { afterEach, beforeEach, expect, test } from "bun:test";
import { BARCODE_DRAFT_KEY, clearBarcodeDraft, readBarcodeDraft, saveBarcodeDraft } from "./barcode-draft";
import type { BarcodeDesign } from "./barcode-data";

const design: BarcodeDesign = { format: "ean-13", value: "40063", foreground: "#000000", background: "#ffffff", margin: 12, showText: true };
const store = new Map<string, string>();
const original = globalThis.window;

beforeEach(() => {
  store.clear();
  globalThis.window = { localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  } } as never;
});
afterEach(() => { globalThis.window = original; });

test("restores unfinished input for seven days, then forgets it", () => {
  expect(readBarcodeDraft()).toBeNull();
  expect(saveBarcodeDraft(design, 1000)).toBe(true);
  expect(readBarcodeDraft(1001)).toEqual(design);
  expect(readBarcodeDraft(1000 + 7 * 86_400_000)).toBeNull();
  clearBarcodeDraft();
  expect(store.size).toBe(0);
});

test("ignores damaged or unsafe drafts", () => {
  for (const raw of ["{", "null", "[]", JSON.stringify({ expiresAt: 9e15, design: { ...design, foreground: "url(x)" } })]) {
    store.set(BARCODE_DRAFT_KEY, raw);
    expect(readBarcodeDraft()).toBeNull();
  }
  globalThis.window = {} as never;
  expect(saveBarcodeDraft(design)).toBe(false);
  expect(readBarcodeDraft()).toBeNull();
});
