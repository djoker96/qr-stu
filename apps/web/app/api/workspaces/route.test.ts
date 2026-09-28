import { beforeEach, describe, expect, mock, test } from "bun:test";

let workspaceCount = 0;
let oldDbReads = 0;
let releaseOldDbReads: () => void = () => {};
let oldDbReadsReady = new Promise<void>(() => {});
let lockTail = Promise.resolve();
const mockGetCurrentUser = mock(() => Promise.resolve({ id: "user-1" }));
const mockCreateWorkspace = mock(async (_db: unknown, name: string) => {
  workspaceCount++;
  return { id: `workspace-${workspaceCount}`, name };
});
const mockDb = {
  transaction: async <T>(callback: (tx: { execute(): Promise<void> }) => Promise<T>): Promise<T> => {
    let release: (() => void) | undefined;
    const tx = {
      execute: async () => {
        const previous = lockTail;
        lockTail = new Promise<void>((resolve) => { release = resolve; });
        await previous;
      },
    };
    try {
      return await callback(tx);
    } finally {
      release?.();
    }
  },
};

function resetOldDbReadBarrier() {
  oldDbReads = 0;
  oldDbReadsReady = new Promise<void>((resolve) => { releaseOldDbReads = resolve; });
}

mock.module("@qr/db", () => ({ getDb: () => mockDb }));
mock.module("@qr/billing-core", () => ({
  accountTier: mock(async () => "free"),
  accountWorkspaceCount: mock(async (db: unknown) => {
    const used = workspaceCount;
    if (db === mockDb) {
      oldDbReads++;
      if (oldDbReads === 2) releaseOldDbReads();
      await oldDbReadsReady;
    }
    return used;
  }),
  canCreateWorkspace: (used: number, limits: { maxWorkspaces: number }) => used < limits.maxWorkspaces,
  getLimits: () => ({ maxWorkspaces: 1 }),
}));
mock.module("@qr/workspace", () => ({
  createWorkspace: mockCreateWorkspace,
  listForUser: mock(async () => []),
}));
mock.module("@/lib/auth-guard.ts", () => ({ getCurrentUser: mockGetCurrentUser }));
mock.module("@/lib/plan-guard.ts", () => ({
  planForUser: mock(async () => ({ limits: { maxWorkspaces: 1 } })),
  quotaExceededResponse: () => new Response(JSON.stringify({ error: "quota_exceeded" }), { status: 402 }),
}));

const { POST } = await import("./route.ts");

function request(name: string) {
  return new Request("https://app.example/api/workspaces", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

describe("POST /api/workspaces quota", () => {
  beforeEach(() => {
    workspaceCount = 0;
    lockTail = Promise.resolve();
    resetOldDbReadBarrier();
    mockCreateWorkspace.mockClear();
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
  });

  test("serializes quota check and creation for concurrent requests", async () => {
    const responses = await Promise.all([POST(request("First")), POST(request("Second"))]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 402]);
    expect(workspaceCount).toBe(1);
    expect(mockCreateWorkspace).toHaveBeenCalledTimes(1);
  });
});
