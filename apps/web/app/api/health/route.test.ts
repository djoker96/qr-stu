import { expect, mock, test } from "bun:test";

mock.module("@qr/db", () => ({
  getDb: () => ({
    execute: async () => {
      throw new Error("postgres://user:secret@database/internal");
    },
  }),
}));

const { GET } = await import("./route.ts");

test("health check không lộ lỗi database hoặc credential", async () => {
  const response = await GET();
  const body = await response.text();

  expect(response.status).toBe(503);
  expect(body).not.toContain("secret");
  expect(body).not.toContain("postgres://");
});
