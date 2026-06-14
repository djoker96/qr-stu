import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SLUG_LEN = 7;
const MAX_RETRY = 5;

export class SlugCollisionError extends Error {
  constructor() {
    super("không sinh được slug duy nhất sau nhiều lần thử");
    this.name = "SlugCollisionError";
  }
}

export function generateSlug(len = SLUG_LEN): string {
  const bytes = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += BASE62[bytes[i]! % BASE62.length];
  return s;
}

// Sinh slug chưa tồn tại trong qr_codes. Retry khi đụng (unique index bảo chứng cuối cùng).
export async function ensureUniqueSlug(db: Db): Promise<string> {
  for (let i = 0; i < MAX_RETRY; i++) {
    const slug = generateSlug();
    const [existing] = await db
      .select({ id: schema.qrCodes.id })
      .from(schema.qrCodes)
      .where(eq(schema.qrCodes.slug, slug))
      .limit(1);
    if (!existing) return slug;
  }
  throw new SlugCollisionError();
}
