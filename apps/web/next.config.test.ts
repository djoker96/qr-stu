import { describe, expect, test } from "bun:test";
import nextConfig from "./next.config.ts";

describe("production response headers", () => {
  test("mọi route nhận security headers cơ bản", async () => {
    const rules = await nextConfig.headers?.();
    const headers = new Map(
      rules?.find((rule) => rule.source === "/(.*)")?.headers.map((header) => [
        header.key.toLowerCase(),
        header.value,
      ]),
    );

    expect(headers.get("strict-transport-security")).toContain("max-age=31536000");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("camera=()");
    expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  test("cho phép multipart upload lớn hơn giới hạn file để API tự kiểm tra file", () => {
    expect(nextConfig.experimental?.proxyClientMaxBodySize).toBe("15mb");
  });
});
