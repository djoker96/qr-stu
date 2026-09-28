import { afterAll, beforeEach, describe, expect, test } from "bun:test";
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
const { hashQrPassword } = await import("@qr/qr-core");
const { GET, POST } = await import("../app/p/[qrId]/route.ts");

let qrId: string;
let workspaceId: string;

async function insertHostedQr(
  contentType: string,
  content: Record<string, unknown>,
) {
  const [qr] = await db
    .insert(schema.qrCodes)
    .values({
      workspaceId,
      type: "dynamic",
      status: "active",
      name: `Public ${contentType}`,
      slug: `public-${contentType}-${Date.now()}`,
      contentType,
      content,
      design: { version: 1, foreground: "#1d4ed8", background: "#ffffff" },
    })
    .returning();
  return qr!;
}

beforeEach(async () => {
  if (!HAS_DB) return;
  await sql`TRUNCATE qr_destinations, qr_codes, workspaces, users RESTART IDENTITY CASCADE`;
  const [user] = await db
    .insert(schema.users)
    .values({ email: "public-page@x.vn" })
    .returning();
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({
      name: "Public Page",
      ownerId: user!.id,
    })
    .returning();
  workspaceId = workspace!.id;
  const [qr] = await db
    .insert(schema.qrCodes)
    .values({
      workspaceId: workspace!.id,
      type: "dynamic",
      status: "active",
      name: "Public links",
      slug: `public-${Date.now()}`,
      contentType: "links",
      content: {
        title: "<script>alert('xss')</script>",
        description: "Các kênh chính thức",
        avatarFileId: "11111111-1111-4111-8111-111111111111",
        links: [{ label: "Trang chủ", url: "https://example.com" }],
        socials: [],
      },
      design: { version: 1, foreground: "#1d4ed8", background: "#ffffff" },
    })
    .returning();
  qrId = qr!.id;
});

afterAll(async () => {
  await sql.end();
});

d("Public hosted QR page", () => {
  test("trả 404 cho qrId sai định dạng", async () => {
    const response = await GET(new Request("http://localhost/p/not-a-uuid"), {
      params: Promise.resolve({ qrId: "not-a-uuid" }),
    });

    expect(response.status).toBe(404);
  });

  test("render trang Links và escape nội dung người dùng", async () => {
    const response = await GET(new Request(`http://localhost/p/${qrId}`), {
      params: Promise.resolve({ qrId }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert('xss')</script>");
    expect(html).toContain("Trang chủ");
    expect(html).toContain("https://example.com");
    expect(html).toContain(
      `/api/public/qr/${qrId}/files/11111111-1111-4111-8111-111111111111`,
    );
  });

  test("không render nội dung của QR đã tạm dừng", async () => {
    await db
      .update(schema.qrCodes)
      .set({ status: "paused" })
      .where(eq(schema.qrCodes.id, qrId));
    const response = await GET(new Request(`http://localhost/p/${qrId}`), {
      params: Promise.resolve({ qrId }),
    });
    const html = await response.text();

    expect(response.status).toBe(410);
    expect(html).not.toContain("Các kênh chính thức");
  });

  test("QR có mật khẩu chặn URL trực tiếp và cấp cookie ngắn hạn", async () => {
    const password = await hashQrPassword("secret");
    await db.update(schema.qrCodes).set({ passwordHash: password.hash, passwordSalt: password.salt }).where(eq(schema.qrCodes.id, qrId));
    const url = `http://localhost/p/${qrId}`;

    const denied = await GET(new Request(url), { params: Promise.resolve({ qrId }) });
    expect(denied.status).toBe(401);
    expect(denied.headers.get("cache-control")).toBe("private, no-store");

    const login = await POST(new Request(url, { method: "POST", body: "password=secret", headers: { "content-type": "application/x-www-form-urlencoded" } }), { params: Promise.resolve({ qrId }) });
    expect(login.status).toBe(303);
    const cookie = login.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");

    const allowed = await GET(new Request(url, { headers: { cookie: cookie.split(";")[0]! } }), { params: Promise.resolve({ qrId }) });
    expect(allowed.status).toBe(200);
  });

  test("render trang PDF với thông tin và đường dẫn file công khai", async () => {
    const qr = await insertHostedQr("pdf", {
      fileId: "11111111-1111-4111-8111-111111111111",
      company: "Acme",
      title: "Báo cáo 2026",
      description: "Tổng kết hoạt động",
      websiteUrl: "https://example.com/reports",
      buttonLabel: "Mở tài liệu",
    });

    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Báo cáo 2026");
    expect(html).toContain("Mở tài liệu");
    expect(html).toContain(
      `/api/public/qr/${qr.id}/files/11111111-1111-4111-8111-111111111111`,
    );
  });

  test("render thư viện ảnh theo đúng thứ tự", async () => {
    const qr = await insertHostedQr("gallery", {
      title: "Bộ sưu tập",
      description: "Hai ảnh mới nhất",
      imageFileIds: [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ],
      websiteUrl: "https://example.com/gallery",
    });
    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Bộ sưu tập");
    const first = html.indexOf("11111111-1111-4111-8111-111111111111");
    const second = html.indexOf("22222222-2222-4222-8222-222222222222");
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
  });

  test("render danh thiếp vCard với liên hệ và công ty", async () => {
    const qr = await insertHostedQr("vcard", {
      firstName: "An",
      lastName: "Nguyễn",
      avatarFileId: "11111111-1111-4111-8111-111111111111",
      phones: [{ label: "Di động", value: "+84901234567" }],
      emails: [{ label: "Công việc", value: "an@example.com" }],
      websites: [{ label: "Website", value: "https://example.com" }],
      company: "Acme",
      jobTitle: "Design Lead",
      summary: "Thiết kế sản phẩm số",
      address: "TP.HCM",
      socials: [],
    });
    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("An Nguyễn");
    expect(html).toContain("Design Lead");
    expect(html).toContain("tel:+84901234567");
    expect(html).toContain("mailto:an@example.com");
  });

  test("render thực đơn theo nhóm món, giá và giờ mở cửa", async () => {
    const qr = await insertHostedQr("menu", {
      restaurantName: "Bếp Việt",
      description: "Món Việt theo mùa",
      sections: [
        {
          name: "Món chính",
          items: [
            {
              name: "Phở bò",
              description: "Nước dùng hầm 12 giờ",
              price: "75.000 đ",
              allergens: ["gluten"],
            },
          ],
        },
      ],
      openingHours: [
        { day: "monday", from: "08:00", to: "22:00", closed: false },
      ],
      contacts: { phone: "+84901234567" },
      socials: [],
    });
    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Bếp Việt");
    expect(html).toContain("Món chính");
    expect(html).toContain("Phở bò");
    expect(html).toContain("75.000 đ");
    expect(html).toContain("08:00 – 22:00");
  });

  test("ưu tiên cửa hàng ứng dụng theo thiết bị nhưng vẫn hiển thị các cửa hàng khác", async () => {
    const qr = await insertHostedQr("app", {
      appName: "Acme Mobile",
      developer: "Acme Studio",
      description: "Ứng dụng chăm sóc khách hàng",
      websiteUrl: "https://example.com/app",
      stores: [
        {
          platform: "google",
          url: "https://play.google.com/store/apps/details?id=acme",
        },
        { platform: "apple", url: "https://apps.apple.com/app/id123" },
        {
          platform: "amazon",
          url: "https://www.amazon.com/gp/mas/dl/android?p=acme",
        },
      ],
    });
    const response = await GET(
      new Request(`http://localhost/p/${qr.id}`, {
        headers: {
          "user-agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
        },
      }),
      { params: Promise.resolve({ qrId: qr.id }) },
    );
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Acme Mobile");
    expect(html).toContain("App Store");
    expect(html).toContain("Google Play");
    expect(html).toContain("Amazon Appstore");
    expect(html.indexOf("App Store")).toBeLessThan(html.indexOf("Google Play"));
  });

  test("render phiếu giảm giá với mã, hạn dùng, điều kiện và CTA", async () => {
    const qr = await insertHostedQr("coupon", {
      imageFileId: "11111111-1111-4111-8111-111111111111",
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
    });
    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("GIẢM 25%");
    expect(html).toContain("SUMMER25");
    expect(html).toContain("31/12/2026");
    expect(html).toContain("Mỗi khách hàng sử dụng một lần");
    expect(html).toContain("https://shop.example.com/");
  });

  test("render trang social với bộ ảnh và nhiều mạng xã hội", async () => {
    const qr = await insertHostedQr("social", {
      title: "Acme Social",
      description: "Theo dõi các kênh chính thức",
      imageFileIds: [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ],
      socials: [
        { platform: "Facebook", url: "https://facebook.com/acme" },
        { platform: "Instagram", url: "https://instagram.com/acme" },
      ],
    });
    const response = await GET(new Request(`http://localhost/p/${qr.id}`), {
      params: Promise.resolve({ qrId: qr.id }),
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Acme Social");
    expect(html).toContain("Facebook");
    expect(html).toContain("Instagram");
    expect(html.indexOf("11111111-1111-4111-8111-111111111111")).toBeLessThan(
      html.indexOf("22222222-2222-4222-8222-222222222222"),
    );
  });
});
