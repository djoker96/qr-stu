import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession } from "@qr/auth";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => name === "qr_session" && sessionToken
      ? { value: sessionToken }
      : undefined,
  }),
}));

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const db = drizzle(sql, { schema });

async function reachable() {
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}

const HAS_DB = await reachable();
const d = HAS_DB ? describe : describe.skip;
const { getStorage } = await import("@qr/qr-core");
const { GET } = await import("../app/api/files/[fileId]/route.ts");

let fileId: string;
let storageKey: string | null = null;

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE files, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;

  const [owner] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "file-owner@x.vn" }).returning();
  const [outsider] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: "file-outsider@x.vn" }).returning();
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "Victim files",
    ownerId: owner!.id,
  }).returning();
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace!.id,
    userId: owner!.id,
    role: "owner",
  });
  const stored = await getStorage().upload(
    workspace!.id,
    Buffer.from("private contents"),
    "private.txt",
    "text/plain",
  );
  storageKey = stored.storageKey;
  const [file] = await db.insert(schema.files).values({
    workspaceId: workspace!.id,
    originalName: stored.originalName,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    storageKey: stored.storageKey,
  }).returning();

  sessionToken = (await createSession(db, outsider!.id)).token;
  fileId = file!.id;
});

afterEach(async () => {
  if (storageKey) await getStorage().delete(storageKey);
  storageKey = null;
});

afterAll(async () => {
  await sql.end();
});

d("Authenticated file HTTP authorization", () => {
  test("user ngoài workspace không thể tải file bằng UUID", async () => {
    const response = await GET(
      new Request(`http://localhost/api/files/${fileId}`),
      { params: Promise.resolve({ fileId }) },
    );

    expect(response.status).toBe(404);
  });
});
