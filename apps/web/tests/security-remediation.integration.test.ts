import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";
import { confirmTotp, createSession, generateTOTP, setupTotp, verifyUserTotp } from "@qr/auth";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
let token = "";
mock.module("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => name === "qr_session" && token ? { value: token } : undefined }),
}));
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const db = drizzle(sql, { schema });
const HAS_DB = await sql`select 1`.then(() => true, () => false);
const d = HAS_DB ? describe : describe.skip;
const { PATCH } = await import("../app/api/workspaces/[id]/integrations/[connId]/route.ts");
const { GET } = await import("../app/api/workspaces/[id]/integrations/route.ts");
const { POST: setup, PUT: confirm, DELETE: disable } = await import("../app/api/auth/account/2fa/route.ts");
const { PUT: status } = await import("../app/api/workspaces/[id]/qr/[qrId]/status/route.ts");

let userId: string;
let workspaceId: string;
beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE users RESTART IDENTITY CASCADE`;
  const [user, owner] = await db.insert(schema.users).values([
    { email: "editor@security.test", emailVerifiedAt: new Date() },
    { email: "owner@security.test", emailVerifiedAt: new Date() },
  ]).returning();
  userId = user!.id;
  const [workspace] = await db.insert(schema.workspaces).values({ name: "Security", ownerId: owner!.id }).returning();
  workspaceId = workspace!.id;
  await db.insert(schema.workspaceMembers).values({ workspaceId, userId, role: "editor" });
  token = (await createSession(db, userId)).token;
});
afterAll(async () => { await sql.end(); });

function request(method: string, body?: unknown) {
  return new Request("https://app.example/api/test", {
    method, headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

d("security remediation HTTP boundaries", () => {
  test("integration PATCH and GET redact OAuth tokens while preserving stored credentials", async () => {
    const config = { accessToken: "synthetic-access", refreshToken: "synthetic-refresh", spreadsheetId: "sheet-1", email: "google@example.com" };
    const [conn] = await db.insert(schema.integrationConnections).values({ workspaceId, provider: "gsheets", label: "Sheets", config }).returning();
    for (const patch of [{ label: "Renamed" }, { status: "paused" }, {}]) {
      const response = await PATCH(request("PATCH", patch), { params: Promise.resolve({ id: workspaceId, connId: conn!.id }) });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.connection.config).toEqual({ ...config, accessToken: "[REDACTED]", refreshToken: "[REDACTED]" });
    }
    const response = await GET(request("GET"), { params: Promise.resolve({ id: workspaceId }) });
    expect(JSON.stringify(await response.json())).not.toContain("synthetic-");
    const [stored] = await db.select().from(schema.integrationConnections).where(eq(schema.integrationConnections.id, conn!.id));
    expect(stored!.config).toEqual(config);
    expect(stored!.label).toBe("Renamed");
  });

  test("editor cannot reactivate a taken-down QR via HTTP", async () => {
    const [qr] = await db.insert(schema.qrCodes).values({ workspaceId, name: "Removed", type: "dynamic", status: "taken_down" }).returning();
    for (const next of ["active", "paused", "archived"]) {
      const response = await status(request("PUT", { status: next }), { params: Promise.resolve({ id: workspaceId, qrId: qr!.id }) });
      expect(response.status).toBe(403);
    }
    const [stored] = await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.id, qr!.id));
    expect(stored!.status).toBe("taken_down");
  });

  test("session-only setup and disable attempts preserve existing 2FA; valid proof disables", async () => {
    const enrolled = await setupTotp(db, userId, "editor@security.test");
    await confirmTotp(db, userId, generateTOTP(enrolled.secret));
    expect((await setup()).status).toBe(409);
    for (const body of [undefined, {}, { code: null }, { code: {} }, { code: "wrong" }]) {
      expect((await disable(request("DELETE", body))).status).toBe(400);
    }
    expect(await verifyUserTotp(db, userId, generateTOTP(enrolled.secret))).toBe(true);
    expect((await disable(request("DELETE", { code: enrolled.backupCodes[0] }))).status).toBe(200);
    const response = await setup();
    expect(response.status).toBe(200);
    const replacement = await response.json();
    expect((await confirm(request("PUT", { code: generateTOTP(replacement.secret) }))).status).toBe(200);
  });

  test("disabling 2FA limits guesses by account", async () => {
    const enrolled = await setupTotp(db, userId, "editor@security.test");
    await confirmTotp(db, userId, generateTOTP(enrolled.secret));
    for (let i = 0; i < 5; i++) expect((await disable(request("DELETE", { code: "wrong" }))).status).toBe(400);
    const response = await disable(request("DELETE", { code: generateTOTP(enrolled.secret) }));
    expect(response.status).toBe(429);
    expect(await verifyUserTotp(db, userId, generateTOTP(enrolled.secret))).toBe(true);
  });
});
