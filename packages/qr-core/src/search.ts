import { eq, and, ne, or, ilike } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

// Escape wildcard của LIKE/ILIKE — không escape thì "%" người dùng gõ sẽ match mọi thứ.
export function escapeLike(value: string) {
  return value.replace(/[%_\\]/g, "\\$&");
}

export interface WorkspaceSearchResult {
  qr: { id: string; name: string; type: "static" | "dynamic" }[];
  campaigns: { id: string; name: string; status: string }[];
  links: { id: string; name: string; slug: string | null; url: string }[];
}

/**
 * Gợi ý cho thanh tìm kiếm header: QR theo tên, chiến dịch theo tên, link theo
 * slug hoặc URL đích hiện tại. Một QR match cả tên lẫn link chỉ hiện ở nhóm QR.
 */
export async function searchWorkspace(
  db: Db,
  workspaceId: string,
  query: string,
  limitPerGroup = 5,
): Promise<WorkspaceSearchResult> {
  const q = query.trim();
  if (!q) return { qr: [], campaigns: [], links: [] };
  const pattern = `%${escapeLike(q)}%`;
  const limit = Math.min(20, Math.max(1, limitPerGroup));

  const [qr, campaigns, links] = await Promise.all([
    db
      .select({ id: schema.qrCodes.id, name: schema.qrCodes.name, type: schema.qrCodes.type })
      .from(schema.qrCodes)
      .where(and(
        eq(schema.qrCodes.workspaceId, workspaceId),
        ne(schema.qrCodes.status, "archived"),
        ilike(schema.qrCodes.name, pattern),
      ))
      .orderBy(schema.qrCodes.name)
      .limit(limit),
    db
      .select({ id: schema.campaigns.id, name: schema.campaigns.name, status: schema.campaigns.status })
      .from(schema.campaigns)
      .where(and(
        eq(schema.campaigns.workspaceId, workspaceId),
        ilike(schema.campaigns.name, pattern),
      ))
      .orderBy(schema.campaigns.name)
      .limit(limit),
    db
      .select({
        id: schema.qrCodes.id,
        name: schema.qrCodes.name,
        slug: schema.qrCodes.slug,
        url: schema.qrDestinations.url,
      })
      .from(schema.qrCodes)
      .innerJoin(
        schema.qrDestinations,
        and(eq(schema.qrDestinations.qrId, schema.qrCodes.id), eq(schema.qrDestinations.isCurrent, true)),
      )
      .where(and(
        eq(schema.qrCodes.workspaceId, workspaceId),
        ne(schema.qrCodes.status, "archived"),
        or(ilike(schema.qrCodes.slug, pattern), ilike(schema.qrDestinations.url, pattern)),
      ))
      .orderBy(schema.qrCodes.name)
      // lấy dư rồi lọc trùng nhóm QR, tránh nhóm link rỗng oan khi trùng
      .limit(limit * 2),
  ]);

  const qrIds = new Set(qr.map((r) => r.id));
  return {
    qr,
    campaigns,
    links: links.filter((l) => !qrIds.has(l.id)).slice(0, limit),
  };
}
