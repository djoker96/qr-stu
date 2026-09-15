import { describe, expect, test } from "bun:test";
import { GET } from "../app/api/render/[qrId]/route.ts";

describe("legacy landing route", () => {
  test("chuyển về public QR gate và không cache", async () => {
    const qrId = "11111111-1111-4111-8111-111111111111";
    const response = await GET(
      new Request(`http://localhost/api/render/${qrId}`),
      { params: Promise.resolve({ qrId }) },
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost/p/${qrId}`);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
