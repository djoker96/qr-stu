import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LOGO_PRESETS } from "./logo-presets";
import { checkSvgUpload } from "./svg-upload";

const root = join(import.meta.dir, "../public");

test("our own logo leads, followed by every social logo we ship", () => {
  expect(LOGO_PRESETS[0]).toMatchObject({ name: "QR STUDIO", src: "/QR-STU-FAVICON.svg" });
  const shipped = readdirSync(join(root, "social")).filter((name) => name.endsWith(".svg")).sort();
  expect(LOGO_PRESETS.slice(1).map(({ file }) => file).sort()).toEqual(shipped);
  expect(new Set(LOGO_PRESETS.map(({ file }) => file)).size).toBe(LOGO_PRESETS.length);
});

test("every preset passes the same check as an uploaded SVG", () => {
  for (const { file, src } of LOGO_PRESETS) {
    const path = join(root, src);
    expect(existsSync(path)).toBe(true);
    expect({ file, ...checkSvgUpload(readFileSync(path), file, "image/svg+xml") }).toMatchObject({ file, ok: true });
  }
});
