import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { schema } from "@qr/db";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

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
const {
  createFileAccessToken,
  createQrAccessToken,
  getStorage,
  hashQrPassword,
  qrAccessCookieName,
} = await import("@qr/qr-core");
const { GET } = await import(
  "../app/api/public/qr/[qrId]/files/[fileId]/route.ts"
);

const storageKeys: string[] = [];
let qrId: string;
let referencedFileId: string;
let unreferencedFileId: string;

async function insertFile(workspaceId: string, name: string, contents: string) {
  const stored = await getStorage().upload(
    workspaceId,
    Buffer.from(contents),
    name,
    "text/plain",
  );
  storageKeys.push(stored.storageKey);
  const [file] = await db
    .insert(schema.files)
    .values({
      workspaceId,
      originalName: stored.originalName,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      storageKey: stored.storageKey,
    })
    .returning();
  return file!;
}

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_destinations, qr_codes, workspaces, users RESTART IDENTITY CASCADE`;
  const [user] = await db
    .insert(schema.users)
    .values({ email: "public-asset@x.vn" })
    .returning();
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({
      name: "Public Asset",
      ownerId: user!.id,
    })
    .returning();
  const referenced = await insertFile(
    workspace!.id,
    "public.txt",
    "only-this-file",
  );
  const unreferenced = await insertFile(
    workspace!.id,
    "private.txt",
    "must-not-leak",
  );
  const [qr] = await db
    .insert(schema.qrCodes)
    .values({
      workspaceId: workspace!.id,
      type: "dynamic",
      status: "active",
      name: "Public PDF",
      slug: `public-asset-${Date.now()}`,
      contentType: "pdf",
      content: { fileId: referenced.id, title: "Tài liệu" },
      design: { version: 1, foreground: "#111111", background: "#ffffff" },
    })
    .returning();
  qrId = qr!.id;
  referencedFileId = referenced.id;
  unreferencedFileId = unreferenced.id;
});

afterEach(async () => {
  await Promise.all(
    storageKeys.splice(0).map((key) => getStorage().delete(key)),
  );
});

afterAll(async () => {
  await sql.end();
});

d("Public QR assets", () => {
  test("trả 404 cho qrId hoặc fileId sai định dạng", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/qr/not-a-uuid/files/not-a-uuid"),
      { params: Promise.resolve({ qrId: "not-a-uuid", fileId: "not-a-uuid" }) },
    );

    expect(response.status).toBe(404);
  });

  test("chỉ phục vụ file được nội dung QR tham chiếu", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`,
      ),
      { params: Promise.resolve({ qrId, fileId: referencedFileId }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain");
    expect(await response.text()).toBe("only-this-file");
  });

  test("không phục vụ file cùng workspace nhưng không thuộc nội dung QR", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/public/qr/${qrId}/files/${unreferencedFileId}`,
      ),
      { params: Promise.resolve({ qrId, fileId: unreferencedFileId }) },
    );

    expect(response.status).toBe(404);
  });

  test("phục vụ logo được design của QR tham chiếu", async () => {
    await db
      .update(schema.qrCodes)
      .set({
        design: {
          version: 1,
          foreground: "#111111",
          background: "#ffffff",
          logoFileId: unreferencedFileId,
        },
      })
      .where(eq(schema.qrCodes.id, qrId));
    const response = await GET(
      new Request(
        `http://localhost/api/public/qr/${qrId}/files/${unreferencedFileId}`,
      ),
      { params: Promise.resolve({ qrId, fileId: unreferencedFileId }) },
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("must-not-leak");
  });

  test("không phục vụ asset của QR không hoạt động", async () => {
    await db
      .update(schema.qrCodes)
      .set({ status: "paused" })
      .where(eq(schema.qrCodes.id, qrId));
    const response = await GET(
      new Request(
        `http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`,
      ),
      { params: Promise.resolve({ qrId, fileId: referencedFileId }) },
    );

    expect(response.status).toBe(404);
  });

  test("QR có mật khẩu yêu cầu cookie hợp lệ và không cache công khai", async () => {
    const password = await hashQrPassword("secret");
    await db.update(schema.qrCodes).set({ passwordHash: password.hash, passwordSalt: password.salt }).where(eq(schema.qrCodes.id, qrId));
    const url = `http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`;

    const denied = await GET(new Request(url), { params: Promise.resolve({ qrId, fileId: referencedFileId }) });
    expect(denied.status).toBe(401);
    expect(denied.headers.get("cache-control")).toBe("private, no-store");

    const token = createQrAccessToken(qrId, password.hash);
    const allowed = await GET(new Request(url, { headers: { cookie: `${qrAccessCookieName(qrId)}=${token}` } }), { params: Promise.resolve({ qrId, fileId: referencedFileId }) });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("private, no-store");
  });

  test("file có mật khẩu riêng yêu cầu token riêng và không cache công khai", async () => {
    const password = await hashQrPassword("file-secret");
    await db.update(schema.files).set({
      passwordHash: password.hash,
      passwordSalt: password.salt,
    }).where(eq(schema.files.id, referencedFileId));
    const url = `http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`;

    const denied = await GET(new Request(url), {
      params: Promise.resolve({ qrId, fileId: referencedFileId }),
    });
    expect(denied.status).toBe(401);
    expect(denied.headers.get("cache-control")).toBe("private, no-store");

    const token = createFileAccessToken(referencedFileId);
    const allowed = await GET(new Request(`${url}?token=${token}`), {
      params: Promise.resolve({ qrId, fileId: referencedFileId }),
    });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("private, no-store");
  });

  test("file hết hạn trả 410 và không cache", async () => {
    await db.update(schema.files).set({ expiresAt: new Date(Date.now() - 1_000) })
      .where(eq(schema.files.id, referencedFileId));

    const response = await GET(
      new Request(`http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`),
      { params: Promise.resolve({ qrId, fileId: referencedFileId }) },
    );
    expect(response.status).toBe(410);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  test("active content không được render inline trên origin ứng dụng", async () => {
    await db
      .update(schema.files)
      .set({ mimeType: "text/html", originalName: "payload.html" })
      .where(eq(schema.files.id, referencedFileId));

    const response = await GET(
      new Request(
        `http://localhost/api/public/qr/${qrId}/files/${referencedFileId}`,
      ),
      { params: Promise.resolve({ qrId, fileId: referencedFileId }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/octet-stream");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("content-security-policy")).toContain("sandbox");
  });
});
