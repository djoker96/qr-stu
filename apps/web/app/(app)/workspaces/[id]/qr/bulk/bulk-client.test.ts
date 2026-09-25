import { describe, expect, test } from "bun:test";
import { parseRows } from "./bulk-client";

describe("parseRows", () => {
  test("accepts url or name,url and rejects unsupported schemes", () => {
    expect(parseRows("example.com\nChi nhánh,https://example.com/q1\nLỗi,ftp://example.com")).toEqual([
      { name: "", url: "https://example.com", valid: true },
      { name: "Chi nhánh", url: "https://example.com/q1", valid: true },
      { name: "Lỗi", url: "ftp://example.com", valid: false },
    ]);
  });
});
