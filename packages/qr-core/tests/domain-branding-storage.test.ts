import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";

// ─── Domain tests ───────────────────────────────────────────

function normalizeDomain(input: string): string {
  return input.toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function domainTxtRecord(domain: string): string {
  const hash = createHash("sha256").update(domain).digest("hex").slice(0, 32);
  return `xqr-domain-verify=${hash}`;
}

function isSubdomainOf(domain: string, parent: string): boolean {
  const d = normalizeDomain(domain);
  const p = normalizeDomain(parent);
  return d.endsWith("." + p) || d === p;
}

describe("domain normalization", () => {
  test("removes https:// prefix", () => {
    expect(normalizeDomain("https://example.com")).toBe("example.com");
  });

  test("removes trailing slash", () => {
    expect(normalizeDomain("example.com/")).toBe("example.com");
  });

  test("lowercases", () => {
    expect(normalizeDomain("EXAMPLE.COM")).toBe("example.com");
  });

  test("handles subdomain", () => {
    expect(normalizeDomain("https://app.example.com/")).toBe("app.example.com");
  });
});

describe("domain TXT verification record", () => {
  test("generates deterministic record", () => {
    const r1 = domainTxtRecord("example.com");
    const r2 = domainTxtRecord("example.com");
    expect(r1).toBe(r2);
  });

  test("different domains have different records", () => {
    expect(domainTxtRecord("example.com")).not.toBe(domainTxtRecord("other.com"));
  });

  test("record starts with expected prefix", () => {
    const record = domainTxtRecord("test.com");
    expect(record.startsWith("xqr-domain-verify=")).toBe(true);
  });

  test("record is 32 hex chars after prefix", () => {
    const record = domainTxtRecord("test.com");
    const value = record.slice("xqr-domain-verify=".length);
    expect(value.length).toBe(32);
    expect(/^[a-f0-9]+$/.test(value)).toBe(true);
  });
});

describe("subdomain detection", () => {
  test("exact match is subdomain", () => {
    expect(isSubdomainOf("example.com", "example.com")).toBe(true);
  });

  test("subdomain of parent", () => {
    expect(isSubdomainOf("app.example.com", "example.com")).toBe(true);
  });

  test("different domain is not subdomain", () => {
    expect(isSubdomainOf("other.com", "example.com")).toBe(false);
  });

  test("nested subdomain", () => {
    expect(isSubdomainOf("a.b.example.com", "example.com")).toBe(true);
  });
});

// ─── Branding tests ─────────────────────────────────────────

interface BrandData {
  brandColor: string | null;
  brandLogoUrl: string | null;
  faviconUrl: string | null;
  brandName: string | null;
}

function defaultBrand(workspaceName: string): BrandData {
  return {
    brandColor: null,
    brandLogoUrl: null,
    faviconUrl: null,
    brandName: workspaceName,
  };
}

function hasValidColor(color: string | null): boolean {
  if (color === null) return true; // null = use default
  return /^#[0-9a-fA-F]{6}$/.test(color);
}

describe("branding defaults", () => {
  test("creates default brand with workspace name", () => {
    const brand = defaultBrand("My Workspace");
    expect(brand.brandName).toBe("My Workspace");
    expect(brand.brandColor).toBeNull();
    expect(brand.brandLogoUrl).toBeNull();
  });

  test("validates hex color", () => {
    expect(hasValidColor("#FF5733")).toBe(true);
    expect(hasValidColor("#abc123")).toBe(true);
    expect(hasValidColor(null)).toBe(true);
    expect(hasValidColor("red")).toBe(false);
    expect(hasValidColor("#GGGGGG")).toBe(false);
    expect(hasValidColor("")).toBe(false);
  });

  test("empty workspace name defaults", () => {
    const brand = defaultBrand("");
    expect(brand.brandName).toBe("");
  });
});

// ─── Storage tests ──────────────────────────────────────────

interface S3Config {
  endpoint?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
}

function parseS3Config(env: Record<string, string | undefined>): S3Config | null {
  const endpoint = env["S3_ENDPOINT"];
  const bucket = env["S3_BUCKET"];
  const accessKeyId = env["S3_ACCESS_KEY_ID"];
  const secretAccessKey = env["S3_SECRET_ACCESS_KEY"];

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { endpoint, bucket, accessKeyId, secretAccessKey };
}

function storageKey(workspaceId: string, fileId: string, ext: string): string {
  return `${workspaceId}/${fileId}${ext}`;
}

describe("S3 config parsing", () => {
  test("returns null when missing S3_ENDPOINT", () => {
    expect(parseS3Config({})).toBeNull();
  });

  test("returns null when any required field missing", () => {
    expect(parseS3Config({
      S3_ENDPOINT: "https://s3.example.com",
      S3_BUCKET: "my-bucket",
      S3_ACCESS_KEY_ID: "key",
    })).toBeNull();
  });

  test("returns config when all fields present", () => {
    const config = parseS3Config({
      S3_ENDPOINT: "https://s3.example.com",
      S3_BUCKET: "my-bucket",
      S3_ACCESS_KEY_ID: "AKID123",
      S3_SECRET_ACCESS_KEY: "secret456",
    });
    expect(config).not.toBeNull();
    expect(config!.endpoint).toBe("https://s3.example.com");
    expect(config!.bucket).toBe("my-bucket");
  });
});

describe("storage key generation", () => {
  test("generates correct key format", () => {
    const key = storageKey("ws-abc", "file-xyz", ".pdf");
    expect(key).toBe("ws-abc/file-xyz.pdf");
  });

  test("handles empty extension", () => {
    const key = storageKey("ws-1", "file-2", "");
    expect(key).toBe("ws-1/file-2");
  });

  test("handles extension without dot", () => {
    const key = storageKey("ws-1", "file-2", "bin");
    expect(key).toBe("ws-1/file-2bin");
  });
});

// ─── Job status transitions ─────────────────────────────────

type JobStatus = "pending" | "processing" | "completed" | "failed";

const VALID_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  pending: ["processing"],
  processing: ["completed", "failed"],
  completed: [],
  failed: [],
};

function canTransition(from: JobStatus, to: JobStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

describe("job status transitions", () => {
  test("pending → processing is valid", () => {
    expect(canTransition("pending", "processing")).toBe(true);
  });

  test("processing → completed is valid", () => {
    expect(canTransition("processing", "completed")).toBe(true);
  });

  test("processing → failed is valid", () => {
    expect(canTransition("processing", "failed")).toBe(true);
  });

  test("completed → anything is invalid", () => {
    expect(canTransition("completed", "pending")).toBe(false);
    expect(canTransition("completed", "processing")).toBe(false);
    expect(canTransition("completed", "failed")).toBe(false);
  });

  test("pending → completed is invalid (skip processing)", () => {
    expect(canTransition("pending", "completed")).toBe(false);
  });

  test("failed → processing is invalid (no retry via state machine)", () => {
    expect(canTransition("failed", "processing")).toBe(false);
  });

  test("unknown status returns false", () => {
    expect(canTransition("unknown" as any, "completed")).toBe(false);
  });
});
