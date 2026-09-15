import { describe, expect, mock, test } from "bun:test";

mock.module("@/lib/auth-guard.ts", () => ({
  getCurrentUser: mock(() => Promise.resolve(null)),
}));
mock.module("@qr/db", () => ({
  getDb: mock(() => ({ update: mock(() => ({ set: mock(() => ({ where: mock(() => Promise.resolve()) })) })) })),
  schema: { users: { locale: "locale", id: "id" } },
}));
mock.module("drizzle-orm", () => ({ eq: mock((left: unknown, right: unknown) => [left, right]) }));

const { POST } = await import("./route.ts");

function request(body: unknown) {
  return new Request("https://app.example/api/locale", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/locale", () => {
  test("rejects unsupported locale values", async () => {
    const response = await POST(request({ locale: "en-US" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_locale" });
  });

  test("rejects malformed JSON shapes", async () => {
    const response = await POST(request(null));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_locale" });
  });

  test("sets a one-year cookie for a supported locale", async () => {
    const response = await POST(request({ locale: "ja" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, locale: "ja" });
    expect(response.headers.get("set-cookie")).toContain("NEXT_LOCALE=ja");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=31536000");
  });
});
