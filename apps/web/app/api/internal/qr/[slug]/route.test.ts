import { beforeEach, describe, expect, mock, test } from "bun:test";

const LEGACY_HASH = "bede90386d450cea8b77b822f8887065e4e5abf132c2f9dccfcc7fbd4cba5e35";
const NEW_HASH = "pbkdf2-sha256-v1$600000$" + "a".repeat(64);
const NEW_SALT = "b".repeat(32);
let qr = {
  id: "qr-1",
  workspaceId: "workspace-1",
  passwordHash: LEGACY_HASH,
  passwordSalt: "salt",
};
const mockUpdate = mock(async () => {});
const mockRefreshQrCache = mock(async () => {});
const mockDb = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => [qr] }) }) }),
  update: () => ({
    set: (values: Partial<typeof qr>) => ({
      where: () => ({
        returning: async () => {
          await mockUpdate();
          qr = { ...qr, ...values };
          return [{ passwordHash: qr.passwordHash, passwordSalt: qr.passwordSalt }];
        },
      }),
    }),
  }),
};

process.env.INTERNAL_SECRET = "internal-test-secret";
mock.module("@qr/db", () => ({
  getDb: () => mockDb,
  schema: { qrCodes: { id: "id", workspaceId: "workspace_id", slug: "slug", passwordHash: "password_hash", passwordSalt: "password_salt" } },
}));
mock.module("@qr/qr-core", () => ({
  buildCachePayload: mock(() => ({})),
  listRules: mock(async () => []),
  rulesToCached: mock(() => []),
  hashQrPassword: mock(async () => ({ hash: NEW_HASH, salt: NEW_SALT })),
  isLegacyQrPasswordHash: (hash: string) => hash === LEGACY_HASH,
  refreshQrCache: mockRefreshQrCache,
  verifyQrPassword: mock(async (password: string, hash: string, salt: string) =>
    password === "secret" && ((hash === LEGACY_HASH && salt === "salt") || (hash === NEW_HASH && salt === NEW_SALT))),
}));
mock.module("@/lib/qr/deps.ts", () => ({ getQrCache: () => ({}) }));

const { POST } = await import("./route.ts");

function request(secret: string | null, password: string) {
  return new Request("https://app.example/api/internal/qr/slug-1", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret ? { "x-internal-secret": secret } : {}),
    },
    body: JSON.stringify({ password }),
  });
}

describe("POST /api/internal/qr/[slug] password migration", () => {
  beforeEach(() => {
    qr = { id: "qr-1", workspaceId: "workspace-1", passwordHash: LEGACY_HASH, passwordSalt: "salt" };
    mockUpdate.mockClear();
    mockRefreshQrCache.mockClear();
  });

  test("requires the internal secret and a valid legacy password", async () => {
    expect((await POST(request(null, "secret"), { params: Promise.resolve({ slug: "slug-1" }) })).status).toBe(401);
    expect((await POST(request("internal-test-secret", "wrong"), { params: Promise.resolve({ slug: "slug-1" }) })).status).toBe(401);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test("verifies current passwords without rewriting the QR or its scan count in KV", async () => {
    qr = { ...qr, passwordHash: NEW_HASH, passwordSalt: NEW_SALT };
    const ctx = { params: Promise.resolve({ slug: "slug-1" }) };
    expect((await POST(request("internal-test-secret", "wrong"), ctx)).status).toBe(401);
    const response = await POST(request("internal-test-secret", "secret"), ctx);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ passwordHash: NEW_HASH, passwordSalt: NEW_SALT });
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockRefreshQrCache).not.toHaveBeenCalled();
  });

  test("upgrades a verified legacy hash and refreshes the edge cache", async () => {
    const response = await POST(request("internal-test-secret", "secret"), { params: Promise.resolve({ slug: "slug-1" }) });

    expect(response.status).toBe(200);
    expect(qr.passwordHash).toBe(NEW_HASH);
    expect(await response.json()).toEqual({ passwordHash: NEW_HASH, passwordSalt: NEW_SALT });
    expect(mockRefreshQrCache).toHaveBeenCalledTimes(1);
  });
});
