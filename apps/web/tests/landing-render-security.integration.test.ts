import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";

process.env.DATABASE_URL ??= "postgres://qr:qr@localhost:5432/qr_saas";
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
const { GET } = await import("../app/api/render/[qrId]/route.ts");

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_codes, workspaces, users RESTART IDENTITY CASCADE`;
});

afterAll(async () => {
  await sql.end();
});

d("landing render security", () => {
  test("response cô lập script bằng escaping và CSP", async () => {
    const [owner] = await db.insert(schema.users).values({ email: "landing-security@example.com" }).returning();
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Landing", ownerId: owner!.id }).returning();
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace!.id,
      type: "dynamic",
      status: "active",
      name: "Unsafe landing",
      contentType: "landing",
      content: {
        title: "Unsafe",
        blocks: [{ type: "html", html: "<script>alert(1)</script>" }],
        theme: { fontFamily: "Arial", bgColor: "#fff", textColor: "#000" },
      },
    }).returning();

    const response = await GET(
      new Request(`http://localhost/api/render/${qr!.id}`),
      { params: Promise.resolve({ qrId: qr!.id }) },
    );

    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain("<script>");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
});
