/**
 * TDD: Full QR creation flow test
 *
 * Tests the complete pipeline:
 * 1. Content type → encodeContent for all 10 types
 * 2. Body construction for API call (with all options)
 * 3. Response parsing (create QR → get back id)
 * 4. Edge cases and validation
 */
import { describe, expect, test } from "bun:test";
import { encodeContent } from "../src/content.ts";
import { toPublicQr } from "../src/qr.ts";

// ─── 1. Content Encoding for ALL types ─────────────────────

describe("content encoding for 10 QR types", () => {
  // Type: url
  test("url type → returns the URL as-is", () => {
    const result = encodeContent("url", { url: "https://example.com" });
    expect(result).toBe("https://example.com");
  });

  test("url type rejects missing url field", () => {
    expect(() => encodeContent("url", {})).toThrow();
  });

  // Type: text
  test("text type → returns text content", () => {
    const result = encodeContent("text", { text: "Hello World" });
    expect(result).toBe("Hello World");
  });

  test("text type rejects missing text", () => {
    expect(() => encodeContent("text", {})).toThrow();
  });

  // Type: phone
  test("phone type → tel: protocol", () => {
    const result = encodeContent("phone", { phone: "+84912345678" });
    expect(result).toBe("tel:+84912345678");
  });

  // Type: sms
  test("sms type → sms: protocol", () => {
    const result = encodeContent("sms", { phone: "+84912345678" });
    expect(result).toBe("SMSTO:+84912345678");
  });

  test("sms with message → SMSTO:phone:body", () => {
    const result = encodeContent("sms", { phone: "+84912345678", message: "Hello" });
    expect(result).toBe("SMSTO:+84912345678:Hello");
  });

  // Type: email
  test("email type → mailto: protocol", () => {
    const result = encodeContent("email", { email: "test@example.com" });
    expect(result).toBe("mailto:test@example.com");
  });

  test("email with subject and body", () => {
    const result = encodeContent("email", {
      email: "test@example.com",
      subject: "Hello",
      body: "How are you?",
    });
    expect(result).toBe("mailto:test@example.com?subject=Hello&body=How+are+you%3F");
  });

  // Type: wifi
  test("wifi type → WIFI: config string", () => {
    const result = encodeContent("wifi", {
      ssid: "My WiFi",
      password: "secret",
      encryption: "WPA",
    });
    expect(result).toBe("WIFI:T:WPA;S:My WiFi;P:secret;H:false;;");
  });

  test("wifi without password (open network)", () => {
    const result = encodeContent("wifi", {
      ssid: "Free WiFi",
      encryption: "nopass",
    });
    expect(result).toBe("WIFI:T:nopass;S:Free WiFi;P:;H:false;;");
  });

  // Type: vcard
  test("vcard type → VCARD string", () => {
    const result = encodeContent("vcard", {
      name: "Nguyen Van A",
      phone: "+84912345678",
      email: "a@example.com",
    });
    expect(result).toContain("BEGIN:VCARD");
    expect(result).toContain("FN:Nguyen Van A");
    expect(result).toContain("TEL:+84912345678");
    expect(result).toContain("EMAIL:a@example.com");
    expect(result).toContain("END:VCARD");
  });

  // Type: file
  test("file type → /api/files/... path", () => {
    const result = encodeContent("file", { fileId: "abc-123" });
    expect(result).toBe("/api/files/abc-123");
  });

  test("file type with fileName → query param", () => {
    const result = encodeContent("file", { fileId: "abc-123", fileName: "doc.pdf" });
    expect(result).toBe("/api/files/abc-123?name=doc.pdf");
  });

  test("file type rejects missing fileId", () => {
    expect(() => encodeContent("file", {})).toThrow("fileId");
  });

  // Type: landing
  test("landing type → /api/render/... path", () => {
    const result = encodeContent("landing", { qrId: "abc-123" });
    expect(result).toBe("/api/render/abc-123");
  });

  test("landing type rejects missing qrId", () => {
    expect(() => encodeContent("landing", {})).toThrow();
  });

  // Invalid type
  test("invalid type → UnsupportedContentTypeError", () => {
    expect(() => encodeContent("invalid_type" as any, {})).toThrow();
  });
});

// ─── 2. Body Construction (extends qr-creation-body tests) ──

interface WizardState {
  name: string; url: string; folderId: string; fileId: string; fileName: string;
  type: string; expiry: boolean; expiryDate: string;
  password: boolean; passwordValue: string;
  limit: boolean; scanLimit: number;
  tags: string;
}

function buildCreateBody(state: WizardState): Record<string, unknown> {
  const body: Record<string, unknown> = {
    mode: "dynamic",
    name: state.name || "Ma QR moi",
    destination: state.url,
    folderId: state.folderId || undefined,
    tags: state.tags ? state.tags.split(",").map((t) => t.trim()).filter(Boolean) : undefined,
  };
  if (state.password && state.passwordValue) body.password = state.passwordValue;
  if (state.expiry && state.expiryDate) body.expiresAt = state.expiryDate;
  if (state.limit && state.scanLimit > 0) body.scanLimit = state.scanLimit;
  return body;
}

describe("wizard body construction", () => {
  test("basic QR with name and URL", () => {
    const body = buildCreateBody({ name: "My QR", url: "https://example.com", folderId: "", fileId: "", fileName: "", type: "url", expiry: false, expiryDate: "", password: false, passwordValue: "", limit: false, scanLimit: 0, tags: "" });
    expect(body.name).toBe("My QR");
    expect(body.destination).toBe("https://example.com");
    expect(body.mode).toBe("dynamic");
  });

  test("includes tags as array when provided", () => {
    const body = buildCreateBody({ name: "QR", url: "https://x.com", folderId: "", fileId: "", fileName: "", type: "url", expiry: false, expiryDate: "", password: false, passwordValue: "", limit: false, scanLimit: 0, tags: "tag1, tag2, tag3" });
    expect(body.tags).toEqual(["tag1", "tag2", "tag3"]);
  });

  test("empty tags string → undefined", () => {
    const body = buildCreateBody({ name: "QR", url: "https://x.com", folderId: "", fileId: "", fileName: "", type: "url", expiry: false, expiryDate: "", password: false, passwordValue: "", limit: false, scanLimit: 0, tags: "" });
    expect(body.tags).toBeUndefined();
  });

  test("password with empty string → not included", () => {
    const body = buildCreateBody({ name: "QR", url: "https://x.com", folderId: "", fileId: "", fileName: "", type: "url", expiry: false, expiryDate: "", password: true, passwordValue: "", limit: false, scanLimit: 0, tags: "" });
    expect(body.password).toBeUndefined();
  });
});

// ─── 3. Response Parsing ────────────────────────────────────

interface QrApiResponse {
  id?: string;
  slug?: string;
  error?: string;
}

interface PublicQr {
  id: string; name: string; hasPassword: boolean; scanCount: number;
}

function parseCreateResponse(response: QrApiResponse): { id: string; slug?: string } {
  if (response.error) throw new Error(response.error);
  if (!response.id) throw new Error("Missing QR id in response");
  return { id: response.id, slug: response.slug };
}

describe("create API response parsing", () => {
  test("parses successful static QR response", () => {
    const result = parseCreateResponse({ id: "qr-abc-123" });
    expect(result.id).toBe("qr-abc-123");
    expect(result.slug).toBeUndefined();
  });

  test("parses successful dynamic QR response with slug", () => {
    const result = parseCreateResponse({ id: "qr-xyz", slug: "abc123" });
    expect(result.id).toBe("qr-xyz");
    expect(result.slug).toBe("abc123");
  });

  test("throws on error response", () => {
    expect(() => parseCreateResponse({ error: "invalid_input" })).toThrow("invalid_input");
  });

  test("throws on missing id", () => {
    expect(() => parseCreateResponse({})).toThrow("Missing QR id");
  });
});

// ─── 4. toPublicQr (strip sensitive data) ───────────────────

describe("toPublicQr sanitization", () => {
  const mockQr = {
    id: "qr-1", workspaceId: "ws-1", name: "Test", contentType: "url",
    content: { url: "https://example.com" }, status: "active", type: "dynamic",
    slug: "abc", tags: [], design: {}, folderId: null, campaignId: null,
    passwordHash: "abc123", passwordSalt: "def456",
    description: null, expiresAt: null, scanLimit: null, fallbackUrl: null,
    archivedAt: null, updatedAt: new Date(), createdAt: new Date(),
  } as any;

  test("strips passwordHash and passwordSalt", () => {
    const pub = toPublicQr(mockQr);
    expect((pub as any).passwordHash).toBeUndefined();
    expect((pub as any).passwordSalt).toBeUndefined();
  });

  test("adds hasPassword boolean", () => {
    const pub = toPublicQr(mockQr);
    expect(pub.hasPassword).toBe(true);
  });

  test("handles QR without password", () => {
    const noPw = { ...mockQr, passwordHash: null, passwordSalt: null };
    const pub = toPublicQr(noPw);
    expect(pub.hasPassword).toBe(false);
  });
});
