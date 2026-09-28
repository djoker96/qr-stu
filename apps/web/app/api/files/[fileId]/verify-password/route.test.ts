import { beforeEach, describe, expect, mock, test } from "bun:test";

const LEGACY_HASH = "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35";
const NEW_HASH = "pbkdf2-sha256-v1$600000$" + "a".repeat(64);
const NEW_SALT = "b".repeat(32);
let file = {
  id: "file-1",
  expiresAt: null as Date | null,
  passwordHash: LEGACY_HASH,
  passwordSalt: "salt",
};
const mockUpdate = mock(async () => {});
const mockDb = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => [file] }) }) }),
  update: () => ({
    set: (values: Partial<typeof file>) => ({
      where: () => ({
        returning: async () => {
          await mockUpdate();
          file = { ...file, ...values };
          return [{ id: file.id }];
        },
      }),
    }),
  }),
};

mock.module("@qr/db", () => ({
  getDb: () => mockDb,
  schema: { files: { id: "id", expiresAt: "expires_at", passwordHash: "password_hash", passwordSalt: "password_salt" } },
}));
mock.module("@qr/auth", () => ({
  checkRateLimit: mock(async () => ({ allowed: true, count: 1, remaining: 9, retryAfterMs: 0 })),
  rateLimitKey: (_scope: string, id: string) => id,
}));
mock.module("@qr/qr-core", () => ({
  verifyFilePassword: mock(async (password: string, hash: string, salt: string) =>
    password === "secret" && ((hash === LEGACY_HASH && salt === "salt") || (hash === NEW_HASH && salt === NEW_SALT))),
  createFileAccessToken: mock(() => "short-lived-token"),
  hashQrPassword: mock(async () => ({ hash: NEW_HASH, salt: NEW_SALT })),
  isLegacyQrPasswordHash: (hash: string) => hash === LEGACY_HASH,
}));
mock.module("@/lib/auth/deps.ts", () => ({
  getRateStore: () => ({}),
  requestContext: () => ({ ipAddress: "192.0.2.10", userAgent: "test" }),
}));

const { POST } = await import("./route.ts");

function request(password: string) {
  return new Request("https://app.example/api/files/file-1/verify-password", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

describe("POST /api/files/[fileId]/verify-password legacy migration", () => {
  beforeEach(() => {
    file = { id: "file-1", expiresAt: null, passwordHash: LEGACY_HASH, passwordSalt: "salt" };
    mockUpdate.mockClear();
  });

  test("upgrades a verified legacy hash before issuing the access token", async () => {
    const response = await POST(request("secret"), { params: Promise.resolve({ fileId: "file-1" }) });

    expect(response.status).toBe(200);
    expect(file.passwordHash).toBe(NEW_HASH);
    expect(await response.json()).toMatchObject({ success: true, token: "short-lived-token" });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  test("a wrong password cannot trigger the migration", async () => {
    const response = await POST(request("wrong"), { params: Promise.resolve({ fileId: "file-1" }) });

    expect(response.status).toBe(401);
    expect(file.passwordHash).toBe(LEGACY_HASH);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
