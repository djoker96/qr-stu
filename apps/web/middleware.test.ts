import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy.ts";

describe("mutation origin guard", () => {
  test("chặn POST cross-site vào API dùng cookie", () => {
    const response = proxy(new NextRequest("https://app.example/api/checkout", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    }));

    expect(response.status).toBe(403);
  });
});
