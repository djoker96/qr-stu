import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.NEXT_PUBLIC_SITE_URL = "https://site.example.test";
process.env.PUBLIC_APP_URL = "https://app.example.test";
process.env.REDIRECT_BASE_URL = "https://go.example.test";
process.env.INTERNAL_SECRET = "qr-create-secret";

let sessionToken = "";
mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "qr_session" && sessionToken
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
const { GET, POST } = await import("../app/api/workspaces/[id]/qr/route.ts");
const { GET: GET_INTERNAL } = await import(
  "../app/api/internal/qr/[slug]/route.ts"
);
const { POST: DUPLICATE } = await import(
  "../app/api/workspaces/[id]/qr/[qrId]/duplicate/route.ts"
);
const { PUT: UPDATE_DESTINATION } = await import(
  "../app/api/workspaces/[id]/qr/[qrId]/destination/route.ts"
);

let workspaceId: string;
let userId: string;
let folderId: string;
let fileId: string;
let imageFileId: string;

beforeEach(async () => {
  if (!HAS_DB) return;
  // The preceding request may still be writing its asynchronous audit event.
  await sql`TRUNCATE audit_logs, qr_destinations, qr_codes, folders, subscriptions, workspace_members, workspaces, user_sessions, users RESTART IDENTITY CASCADE`;

  const [user] = await db
    .insert(schema.users)
    .values({ emailVerifiedAt: new Date(), email: "qr-create@x.vn" })
    .returning();
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({
      name: "QR Create",
      ownerId: user!.id,
    })
    .returning();
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace!.id,
    userId: user!.id,
    role: "owner",
  });
  // QR động + mọi loại nội dung chỉ có từ gói Pro trở lên.
  await db.insert(schema.subscriptions).values({
    workspaceId: workspace!.id,
    planTier: "premium",
    status: "active",
  });
  const [folder] = await db
    .insert(schema.folders)
    .values({
      workspaceId: workspace!.id,
      name: "Campaign",
    })
    .returning();
  const [file] = await db
    .insert(schema.files)
    .values({
      workspaceId: workspace!.id,
      originalName: "catalog.pdf",
      mimeType: "application/pdf",
      sizeBytes: 128,
      storageKey: `${workspace!.id}/catalog.pdf`,
    })
    .returning();
  const [image] = await db
    .insert(schema.files)
    .values({
      workspaceId: workspace!.id,
      originalName: "cover.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 256,
      storageKey: `${workspace!.id}/cover.jpg`,
    })
    .returning();

  sessionToken = (await createSession(db, user!.id)).token;
  userId = user!.id;
  workspaceId = workspace!.id;
  folderId = folder!.id;
  fileId = file!.id;
  imageFileId = image!.id;
});

afterAll(async () => {
  await sql.end();
});

d("QR create HTTP API", () => {
  const destination = "https://example.com/offer?utm_source=poster#summer";
  const createUrl = (options: Record<string, unknown>) => POST(new Request("http://localhost/qr", {
    method: "POST",
    body: JSON.stringify({ name: "Campaign", contentType: "url", content: { url: destination }, ...options }),
  }), { params: Promise.resolve({ id: workspaceId }) });

  test("giữ cách mã hoá các loại nội dung không phải URL khi thêm tuỳ chọn truy cập", async () => {
    for (const [contentType, content, encoded] of [
      ["phone", { phone: "0123" }, "tel:0123"],
      ["sms", { phone: "0123" }, "SMSTO:0123"],
      ["email", { email: "hello@example.com" }, "mailto:hello@example.com"],
    ] as const) {
      const response = await createUrl({ contentType, content, scanLimit: 10 });
      expect(response.status).toBe(200);
      const created = await response.json();
      const [stored] = await db.select().from(schema.qrDestinations).where(eq(schema.qrDestinations.qrId, created.id));
      expect(stored?.url).toBe(encoded);
    }
  });

  test("giữ UTM, hạn dùng, mật khẩu và các đích khi khôi phục cache", async () => {
    const startsAt = new Date(Date.now() + 3_600_000).toISOString();
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString();
    const options = {
      startsAt, expiresAt, scanLimit: 100, fallbackUrl: "https://example.com/expired",
      rules: [
        { conditions: { languages: ["vi"], time: { start: "22:00", end: "06:00", timeZone: "Asia/Ho_Chi_Minh" } }, destination: "https://example.com/night" },
        { conditions: { devices: ["mobile"], os: ["iOS"], browsers: ["Safari"] }, destination: "https://example.com/ios" },
      ],
    };
    const response = await createUrl({ ...options, password: "test-only" });
    expect(response.status).toBe(200);
    const created = await response.json();
    expect(created.qrData).toBe(`https://go.example.test/${created.slug}`);
    const warm = await GET_INTERNAL(new Request("http://localhost/qr", {
      headers: { "x-internal-secret": "qr-create-secret" },
    }), { params: Promise.resolve({ slug: created.slug }) });
    const payload = await warm.json();
    expect(payload).toMatchObject({ destination, startsAt, expiresAt, scanLimit: 100, fallback: options.fallbackUrl, rules: options.rules });
    expect(payload.passwordHash).toBeTruthy();
    const list = await GET(new Request("http://localhost/qr"), { params: Promise.resolve({ id: workspaceId }) });
    const [item] = (await list.json()).items;
    expect(item.hasPassword).toBe(true);
    expect(item).not.toHaveProperty("passwordHash");
    expect(item).not.toHaveProperty("passwordSalt");
  });

  test("từ chối thuộc tính động trên QR tĩnh và các tùy chọn không hợp lệ trước khi ghi", async () => {
    const rule = { conditions: { countries: ["VN"] }, destination };
    const time = { start: "09:00", end: "17:00", timeZone: "Asia/Ho_Chi_Minh" };
    for (const options of [
      { destination: "javascript:alert(1)" }, { password: "  " }, { password: "a".repeat(201) }, { password: 1 },
      { scanLimit: 0 }, { scanLimit: 0.5 }, { scanLimit: 2_147_483_648 }, { scanLimit: "12" },
      { expiresAt: 1 }, { expiresAt: "invalid" }, { expiresAt: "2099-02-31" }, { expiresAt: "2000-01-01" },
      { startsAt: "2099-03-01T09:30" }, { startsAt: "invalid" }, { mode: "static", startsAt: "2099-01-01T12:00Z" },
      { startsAt: "2099-01-01T12:00:00+07:00", expiresAt: "2099-01-01T05:00:00Z" },
      { contentType: "phone", content: { phone: "0123" }, startsAt: "2099-01-01T12:00Z" },
      { fallbackUrl: "data:text/plain,fallback" }, { rules: {} }, { rules: [null] }, { rules: Array(21).fill(rule) },
      { rules: [{ ...rule, destination: "javascript:alert(1)" }] },
      { rules: [{ ...rule, destination: "https://example.test\n/bad" }] },
      { rules: [{ ...rule, destination: "https://user@example.test" }] },
      ...[{}, { typo: [] }, { countries: ["Vietnam"] }, { devices: ["tablet"] }, { languages: ["vi-VN"] },
        { os: ["DOS"] }, { browsers: ["Unknown"] }, { time: { ...time, start: "24:00" } },
        { time: { ...time, start: time.end } }, { time: { ...time, timeZone: "Unknown/Invalid" } },
      ].map(conditions => ({ rules: [{ ...rule, conditions }] })),
      { mode: "static", password: "test-only" }, { mode: "static", rules: [rule] },
      { mode: "static", scanLimit: 1 }, { mode: "static", expiresAt: "2099-01-01" },
      { mode: "static", fallbackUrl: destination }, { contentType: "phone", content: { phone: "0123" }, rules: [rule] },
    ]) {
      expect((await createUrl(options)).status).toBe(400);
    }
    expect(await db.select().from(schema.qrCodes)).toHaveLength(0);
    expect(await db.select().from(schema.qrRedirectRules)).toHaveLength(0);
  });

  test("chặn giả mạo loại ảnh và liên kết SVG trước khi ghi tệp", async () => {
    const { POST: UPLOAD } = await import("../app/api/workspaces/[id]/files/route.ts");
    const { PATCH: REPLACE } = await import("../app/api/workspaces/[id]/files/[fileId]/route.ts");
    for (const [type, data] of [
      ["image/jpeg", "%PDF-1.4"],
      ["image/webp", "<html>wrong</html>"],
      ["image/png", "<not-a-png/>"],
      ["image/svg+xml", '<svg><use href="remote.svg"/></svg>'],
    ] as const) {
      const form = new FormData();
      form.append("file", new File([data], "image." + type.slice(6).split("+")[0], { type }));
      const request = (method: string) => new Request("http://localhost/files", { method, body: form });
      const params = Promise.resolve({ id: workspaceId, fileId: imageFileId });
      expect((await UPLOAD(request("POST"), { params })).status).toBe(400);
      expect((await REPLACE(request("PATCH"), { params })).status).toBe(400);
    }
  });

  test("ảnh nền và logo phải là ảnh còn hạn trong workspace khi tạo, cập nhật và tạo hàng loạt", async () => {
    const { PATCH } = await import("../app/api/workspaces/[id]/qr/[qrId]/route.ts");
    const { POST: BULK } = await import("../app/api/workspaces/[id]/qr/bulk-create/route.ts");
    const params = Promise.resolve({ id: workspaceId });
    const design = { version: 1, foreground: "#111111", background: "#ffffff", backgroundOpacity: 0 };
    const request = (patch: Record<string, unknown>, method = "POST") => new Request("http://localhost/qr", {
      method,
      body: JSON.stringify({
        design: { ...design, ...patch },
        ...(method === "POST" && {
          name: "Ảnh riêng", contentType: "url", content: { url: "https://example.com" },
          rows: [{ name: "QR", url: "https://example.com" }],
        }),
      }),
    });
    const created = await POST(request({ backgroundFileId: imageFileId }), { params });
    expect(created.status).toBe(200);
    const detail = { params: Promise.resolve({ id: workspaceId, qrId: (await created.json()).id }) };
    const { GET: DETAIL } = await import("../app/api/workspaces/[id]/qr/[qrId]/route.ts");
    const result = await DETAIL(new Request("http://localhost/qr"), detail);
    expect((await result.json()).design).toEqual({ ...design, backgroundFileId: imageFileId });
    await db.update(schema.files).set({ mimeType: "image/svg+xml" }).where(eq(schema.files.id, imageFileId));
    expect((await POST(request({ backgroundFileId: imageFileId }), { params })).status).toBe(400);
    expect((await PATCH(request({ logoFileId: imageFileId }, "PATCH"), detail)).status).toBe(200);
    await db.update(schema.files).set({ mimeType: "image/jpeg", sizeBytes: 8 * 1024 * 1024 + 1 }).where(eq(schema.files.id, imageFileId));
    expect((await POST(request({ backgroundFileId: imageFileId }), { params })).status).toBe(400);
    expect((await POST(request({ logoFileId: imageFileId }), { params })).status).toBe(200);
    await db.update(schema.files).set({ sizeBytes: 256, expiresAt: new Date(1) }).where(eq(schema.files.id, imageFileId));
    for (const key of ["backgroundFileId", "logoFileId"]) {
      for (const id of [fileId, imageFileId, crypto.randomUUID()]) {
        expect((await POST(request({ [key]: id }), { params })).status).toBe(400);
        expect((await PATCH(request({ [key]: id }, "PATCH"), detail)).status).toBe(400);
        expect((await BULK(request({ [key]: id }), { params })).status).toBe(400);
      }
    }
  });

  test("tài khoản chưa xác minh vẫn tạo được QR", async () => {
    await db
      .update(schema.users)
      .set({ emailVerifiedAt: null })
      .where(eq(schema.users.id, userId));
    sessionToken = (await createSession(db, userId)).token;

    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Unverified account QR",
          contentType: "url",
          content: { url: "https://example.com/unverified" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
  });

  test("tạo QR website từ content contract và đọc lại thiết kế, thư mục", async () => {
    const design = {
      version: 1,
      foreground: "#1d4ed8",
      background: "#ffffff",
      dots: "rounded",
      cornerSquare: "extra-rounded",
      cornerDot: "dot",
      frame: "caption",
      frameText: "Quét ngay",
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Website campaign",
          contentType: "url",
          content: { url: "https://example.com/offer" },
          design,
          folderId,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as {
      id: string;
      slug: string;
      qrData: string;
    };
    expect(created.id).toBeTruthy();
    expect(created.slug).toBeTruthy();
    expect(created.qrData).toBe(`https://go.example.test/${created.slug}`);

    const redirectResponse = await GET_INTERNAL(
      new Request(`http://localhost/api/internal/qr/${created.slug}`, {
        headers: { "x-internal-secret": "qr-create-secret" },
      }),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(redirectResponse.status).toBe(200);
    expect(await redirectResponse.json()).toMatchObject({
      qrId: created.id,
      destination: "https://example.com/offer",
      status: "active",
    });

    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        type: string;
        contentType: string;
        content: Record<string, unknown>;
        design: Record<string, unknown>;
        folderId: string | null;
      }>;
    };

    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({
      id: created.id,
      type: "dynamic",
      contentType: "url",
      content: { url: "https://example.com/offer" },
      design,
      folderId,
    });
  });

  test("tạo QR danh sách liên kết với trang đích do server quản lý", async () => {
    const content = {
      title: "Kết nối với chúng tôi",
      description: "Các kênh chính thức",
      links: [
        { label: "Trang chủ", url: "https://example.com" },
        { label: "Cửa hàng", url: "https://shop.example.com" },
      ],
      socials: [{ platform: "facebook", url: "https://facebook.com/example" }],
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Official links",
          contentType: "links",
          content,
          design: { version: 1, foreground: "#111111", background: "#ffffff" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string; slug: string };

    const redirectResponse = await GET_INTERNAL(
      new Request(`http://localhost/api/internal/qr/${created.slug}`, {
        headers: { "x-internal-secret": "qr-create-secret" },
      }),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(redirectResponse.status).toBe(200);
    expect(await redirectResponse.json()).toMatchObject({
      qrId: created.id,
      destination: `https://go.example.test/p/${created.id}`,
      status: "active",
    });

    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "links",
      content,
    });
  });

  test("nhân bản QR hosted giữ nội dung và tạo trang đích riêng", async () => {
    const content = {
      title: "Liên kết cần nhân bản",
      links: [{ label: "Trang chủ", url: "https://example.com" }],
      socials: [],
    };
    const createResponse = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Hosted original",
          contentType: "links",
          content,
          folderId,
          design: { version: 1, foreground: "#111111", background: "#ffffff" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const original = (await createResponse.json()) as { id: string };

    const duplicateResponse = await DUPLICATE(
      new Request(
        `http://localhost/api/workspaces/${workspaceId}/qr/${original.id}/duplicate`,
        { method: "POST" },
      ),
      { params: Promise.resolve({ id: workspaceId, qrId: original.id }) },
    );
    expect(duplicateResponse.status).toBe(200);
    const duplicate = (await duplicateResponse.json()) as {
      id: string;
      slug: string;
    };

    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
        folderId: string | null;
      }>;
    };
    expect(list.items.find((item) => item.id === duplicate.id)).toMatchObject({
      contentType: "links",
      content,
      folderId,
    });

    const redirectResponse = await GET_INTERNAL(
      new Request(`http://localhost/api/internal/qr/${duplicate.slug}`, {
        headers: { "x-internal-secret": "qr-create-secret" },
      }),
      { params: Promise.resolve({ slug: duplicate.slug }) },
    );
    expect(await redirectResponse.json()).toMatchObject({
      qrId: duplicate.id,
      destination: `https://go.example.test/p/${duplicate.id}`,
    });
  });

  test("không cho ghi đè trang đích tích hợp của QR hosted", async () => {
    const createResponse = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Hosted protected",
          contentType: "links",
          content: {
            title: "Acme",
            links: [{ label: "Home", url: "https://example.com" }],
            socials: [],
          },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const created = (await createResponse.json()) as { id: string };

    const response = await UPDATE_DESTINATION(
      new Request(
        `http://localhost/api/workspaces/${workspaceId}/qr/${created.id}/destination`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: "https://attacker.example.com" }),
        },
      ),
      { params: Promise.resolve({ id: workspaceId, qrId: created.id }) },
    );

    expect(response.status).toBe(400);
  });

  test("tạo QR PDF với tệp và thông tin trang đích", async () => {
    const content = {
      fileId,
      company: "Acme",
      title: "Báo cáo năm 2026",
      description: "Báo cáo hoạt động",
      websiteUrl: "https://example.com/reports",
      buttonLabel: "Xem PDF",
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Annual report",
          contentType: "pdf",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "pdf",
      content,
    });
  });

  test("tạo QR thư viện ảnh với danh sách ảnh có thứ tự", async () => {
    const content = {
      title: "Bộ sưu tập mùa hè",
      description: "Hình ảnh mới nhất",
      imageFileIds: [imageFileId],
      websiteUrl: "https://example.com/gallery",
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Summer gallery",
          contentType: "gallery",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "gallery",
      content,
    });
  });

  test("tạo QR vCard dạng danh thiếp số", async () => {
    const content = {
      firstName: "An",
      lastName: "Nguyễn",
      avatarFileId: imageFileId,
      phones: [{ label: "Di động", value: "+84901234567" }],
      emails: [{ label: "Công việc", value: "an@example.com" }],
      websites: [{ label: "Website", value: "https://example.com" }],
      address: "1 Nguyễn Huệ, TP.HCM",
      company: "Acme",
      jobTitle: "Design Lead",
      summary: "Thiết kế sản phẩm số",
      socials: [
        { platform: "linkedin", url: "https://linkedin.com/in/example" },
      ],
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "An contact",
          contentType: "vcard",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        type: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      type: "dynamic",
      contentType: "vcard",
      content,
    });
  });

  test("tạo QR thực đơn số với nhóm món và giờ mở cửa", async () => {
    const content = {
      restaurantName: "Bếp Việt",
      description: "Món Việt theo mùa",
      logoFileId: imageFileId,
      sections: [
        {
          name: "Món chính",
          description: "Phục vụ cả ngày",
          items: [
            {
              name: "Phở bò",
              translatedName: "Beef noodle soup",
              description: "Nước dùng hầm 12 giờ",
              price: "75.000 đ",
              imageFileId,
              allergens: ["gluten"],
            },
          ],
        },
      ],
      openingHours: [
        { day: "monday", from: "08:00", to: "22:00", closed: false },
      ],
      contacts: {
        phone: "+84901234567",
        email: "hello@example.com",
        website: "https://example.com",
      },
      socials: [{ platform: "facebook", url: "https://facebook.com/example" }],
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bếp Việt menu",
          contentType: "menu",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "menu",
      content,
    });
  });

  test("tạo QR ứng dụng với nhiều cửa hàng", async () => {
    const content = {
      appName: "Acme Mobile",
      developer: "Acme",
      logoFileId: imageFileId,
      description: "Ứng dụng khách hàng thân thiết",
      websiteUrl: "https://example.com/app",
      stores: [
        { platform: "apple", url: "https://apps.apple.com/app/id123" },
        {
          platform: "google",
          url: "https://play.google.com/store/apps/details?id=com.example",
        },
      ],
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Acme app", contentType: "app", content }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "app",
      content,
    });
  });

  test("tạo QR phiếu giảm giá có mã và điều kiện", async () => {
    const content = {
      imageFileId,
      company: "Acme Store",
      title: "Ưu đãi mùa hè",
      description: "Áp dụng toàn bộ sản phẩm",
      badge: "GIẢM 25%",
      revealLabel: "Nhận mã",
      code: "SUMMER25",
      validUntil: "2026-12-31",
      terms: "Mỗi khách hàng sử dụng một lần",
      ctaLabel: "Mua ngay",
      ctaUrl: "https://shop.example.com",
      address: "1 Nguyễn Huệ, TP.HCM",
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Summer coupon",
          contentType: "coupon",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "coupon",
      content,
    });
  });

  test("tạo QR social với ảnh và nhiều kênh", async () => {
    const content = {
      title: "Acme Social",
      description: "Theo dõi các kênh chính thức",
      imageFileIds: [imageFileId],
      socials: [
        { platform: "facebook", url: "https://facebook.com/example" },
        { platform: "instagram", url: "https://instagram.com/example" },
      ],
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Acme social",
          contentType: "social",
          content,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as { id: string };
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        contentType: string;
        content: Record<string, unknown>;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      contentType: "social",
      content,
    });
  });

  test("tạo QR Wi-Fi tĩnh với WPA-EAP", async () => {
    const content = {
      ssid: "Acme Office",
      auth: "WPA-EAP",
      password: "secret",
      hidden: true,
      identity: "employee@acme.test",
      anonymousIdentity: "anonymous@acme.test",
      eapMethod: "PEAP",
      phase2Method: "MSCHAPV2",
    };
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Office Wi-Fi",
          contentType: "wifi",
          content,
          folderId,
          design: { version: 1, foreground: "#111111", background: "#ffffff" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(200);
    const created = (await response.json()) as {
      id: string;
      slug?: string;
      qrData: string;
    };
    expect(created.slug).toBeUndefined();
    expect(created.qrData).toBe(
      "WIFI:T:WPA-EAP;S:Acme Office;P:secret;E:PEAP;PH2:MSCHAPV2;I:employee@acme.test;A:anonymous@acme.test;H:true;;",
    );
    const listResponse = await GET(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`),
      { params: Promise.resolve({ id: workspaceId }) },
    );
    const list = (await listResponse.json()) as {
      items: Array<{
        id: string;
        type: string;
        contentType: string;
        content: Record<string, unknown>;
        folderId: string | null;
      }>;
    };
    expect(list.items[0]).toMatchObject({
      id: created.id,
      type: "static",
      contentType: "wifi",
      content,
      folderId,
    });
  });

  test("từ chối file thuộc workspace khác", async () => {
    const [foreignUser] = await db
      .insert(schema.users)
      .values({ emailVerifiedAt: new Date(), email: "foreign-file@x.vn" })
      .returning();
    const [foreignWorkspace] = await db
      .insert(schema.workspaces)
      .values({
        name: "Foreign",
        ownerId: foreignUser!.id,
      })
      .returning();
    const [foreignFile] = await db
      .insert(schema.files)
      .values({
        workspaceId: foreignWorkspace!.id,
        originalName: "secret.pdf",
        mimeType: "application/pdf",
        sizeBytes: 32,
        storageKey: `${foreignWorkspace!.id}/secret.pdf`,
      })
      .returning();

    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Invalid PDF",
          contentType: "pdf",
          content: { fileId: foreignFile!.id, title: "Không hợp lệ" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "ContentValidationError" });
  });

  test("từ chối fileId sai định dạng trước khi truy vấn database", async () => {
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Invalid PDF id",
          contentType: "pdf",
          content: { fileId: "not-a-uuid", title: "Invalid" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(400);
  });

  test("từ chối thư mục thuộc workspace khác", async () => {
    const [foreignUser] = await db
      .insert(schema.users)
      .values({ emailVerifiedAt: new Date(), email: "foreign-folder@x.vn" })
      .returning();
    const [foreignWorkspace] = await db
      .insert(schema.workspaces)
      .values({
        name: "Foreign Folder",
        ownerId: foreignUser!.id,
      })
      .returning();
    const [foreignFolder] = await db
      .insert(schema.folders)
      .values({
        workspaceId: foreignWorkspace!.id,
        name: "Private",
      })
      .returning();

    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Invalid folder",
          contentType: "url",
          content: { url: "https://example.com" },
          folderId: foreignFolder!.id,
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "ContentValidationError" });
  });

  test("từ chối cấu hình thiết kế không hợp lệ", async () => {
    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Invalid design",
          contentType: "url",
          content: { url: "https://example.com" },
          design: {
            version: 1,
            foreground: "red; background-image: url(javascript:alert(1))",
            background: "#ffffff",
            dots: "unknown-pattern",
          },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "ContentValidationError" });
  });

  test("từ chối logo thiết kế thuộc workspace khác", async () => {
    const [foreignUser] = await db
      .insert(schema.users)
      .values({ emailVerifiedAt: new Date(), email: "foreign-logo@x.vn" })
      .returning();
    const [foreignWorkspace] = await db
      .insert(schema.workspaces)
      .values({
        name: "Foreign Logo",
        ownerId: foreignUser!.id,
      })
      .returning();
    const [foreignLogo] = await db
      .insert(schema.files)
      .values({
        workspaceId: foreignWorkspace!.id,
        originalName: "logo.png",
        mimeType: "image/png",
        sizeBytes: 64,
        storageKey: `${foreignWorkspace!.id}/logo.png`,
      })
      .returning();

    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Invalid logo",
          contentType: "url",
          content: { url: "https://example.com" },
          design: {
            version: 1,
            foreground: "#111111",
            background: "#ffffff",
            logoFileId: foreignLogo!.id,
          },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "ContentValidationError" });
  });

  test("gói Free: loại QR ngoài url/pdf/links trả 402", async () => {
    await db
      .update(schema.subscriptions)
      .set({ planTier: "free" })
      .where(eq(schema.subscriptions.workspaceId, workspaceId));

    const response = await POST(
      new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Khoá",
          contentType: "vcard",
          content: { firstName: "An", lastName: "Nguyễn" },
        }),
      }),
      { params: Promise.resolve({ id: workspaceId }) },
    );

    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({ error: "ContentTypeNotAvailableError" });
  });

  // Hạn mức không phân biệt tĩnh/động → Free tạo được QR động, chặn từ cái thứ 4.
  test("gói Free: tạo được 3 QR động, cái thứ 4 trả 402", async () => {
    await db
      .update(schema.subscriptions)
      .set({ planTier: "free" })
      .where(eq(schema.subscriptions.workspaceId, workspaceId));

    const createDynamicQr = (name: string) =>
      POST(
        new Request(`http://localhost/api/workspaces/${workspaceId}/qr`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name,
            contentType: "url",
            content: { url: "https://example.com" },
            mode: "dynamic",
          }),
        }),
        { params: Promise.resolve({ id: workspaceId }) },
      );

    for (const name of ["Động 1", "Động 2", "Động 3"]) {
      expect((await createDynamicQr(name)).status).toBe(200);
    }

    const denied = await createDynamicQr("Động 4");
    expect(denied.status).toBe(402);
    expect(await denied.json()).toEqual({ error: "QuotaExceededError" });
  });
});
