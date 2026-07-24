import { describe, expect, test } from "bun:test";
import {
  MAX_UPLOAD_BYTES,
  isFileTooLarge,
  isRequestBodyTooLarge,
} from "./upload-limits.ts";

describe("upload limits", () => {
  test("rejects oversized transport body before parsing", () => {
    const req = new Request("http://localhost/upload", {
      method: "POST",
      headers: { "content-length": String(15 * 1024 * 1024 + 1) },
    });

    expect(isRequestBodyTooLarge(req)).toBe(true);
  });

  test("rejects a file larger than 10MB before reading its bytes", () => {
    expect(isFileTooLarge({ size: MAX_UPLOAD_BYTES + 1 })).toBe(true);
    expect(isFileTooLarge({ size: MAX_UPLOAD_BYTES })).toBe(false);
  });
});
