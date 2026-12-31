import { randomUUID } from "node:crypto";
import { eq, and, ne, count, ilike, gte, lt, isNull, asc, desc, sql, getTableColumns } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import {
  accountQrCount,
  accountTier,
  allowsContentType,
  canCreateQr,
  getLimits,
  ownerOfWorkspace,
  type PlanLimits,
  type Tier,
} from "@qr/billing-core";
import { ContentValidationError, encodeContent, isHostedContentType, type ContentFields } from "./content.ts";
import type { CachedRule } from "./redirect-rule.ts";
import { isRedirectUrl, isRule, MAX_REDIRECT_RULES } from "./rule-validation.ts";
import { ensureUniqueSlug } from "./slug.ts";
import { hashQrPassword } from "./password.ts";
import { buildCachePayload, refreshQrCache, type CacheSync } from "./cache.ts";
import { escapeLike } from "./search.ts";

type QrRow = typeof schema.qrCodes.$inferSelect;

// Loại field nhạy cảm trước khi trả ra client (passwordHash/salt KHÔNG bao giờ lộ).
export type PublicQr = Omit<QrRow, "passwordHash" | "passwordSalt"> & { hasPassword: boolean; scanCount: number };

export function toPublicQr(qr: QrRow & { scanCount?: number }): PublicQr {
  const { passwordHash, passwordSalt, scanCount = 0, ...rest } = qr;
  return { ...rest, scanCount, hasPassword: passwordHash != null };
}

export class QuotaExceededError extends Error {
  constructor(public limit: number, public resource: "qr" = "qr") {
    super(`vượt giới hạn số mã QR của gói (${limit})`);
    this.name = "QuotaExceededError";
  }
}

// Loại nội dung QR không nằm trong gói hiện tại (Free chỉ có url / pdf / links).
export class ContentTypeNotAvailableError extends Error {
  constructor(public contentType: string, public tier: Tier) {
    super(`loại mã QR "${contentType}" không có trong gói ${tier}`);
    this.name = "ContentTypeNotAvailableError";
  }
}
export class QrNotFoundError extends Error {
  constructor(public qrId: string) {
    super(`QR không tồn tại trong workspace: ${qrId}`);
    this.name = "QrNotFoundError";
  }
}

// Hạn mức tính theo TÀI KHOẢN (chủ workspace), cộng dồn mọi workspace user đó sở hữu.
interface AccountQrQuota {
  tier: Tier;
  limits: PlanLimits;
  qrTotal: number;
}

async function accountQrQuota(db: Db, workspaceId: string, lock = false): Promise<AccountQrQuota> {
  const ownerId = await ownerOfWorkspace(db, workspaceId);
  if (!ownerId) return { tier: "free", limits: getLimits("free"), qrTotal: 0 };
  if (lock) await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`qr-quota:${ownerId}`}, 0))`);
  const tier = await accountTier(db, ownerId);
  return { tier, limits: getLimits(tier), qrTotal: await accountQrCount(db, ownerId) };
}

// Ném lỗi nếu tạo thêm QR sẽ vượt hạn mức — không phân biệt QR tĩnh/động.
export async function assertQrCapacity(tx: Db, workspaceId: string, contentType?: string) {
  const q = await accountQrQuota(tx, workspaceId, true);
  assertContentType(q, contentType);
  if (!canCreateQr(q.qrTotal, q.limits)) {
    throw new QuotaExceededError(q.limits.qrLimit);
  }
}

function assertContentType(q: AccountQrQuota, contentType: string | undefined): void {
  if (!contentType) return;
  if (!allowsContentType(contentType, q.limits)) {
    throw new ContentTypeNotAvailableError(contentType, q.tier);
  }
}

// Quota số QR của tài khoản (dùng cho check upfront khi tạo hàng loạt).
// limit < 0 = không giới hạn.
export async function getQrQuota(
  db: Db,
  workspaceId: string,
): Promise<{ used: number; limit: number }> {
  const q = await accountQrQuota(db, workspaceId);
  return { used: q.qrTotal, limit: q.limits.qrLimit };
}

export interface CreateStaticInput {
  workspaceId: string;
  name: string;
  contentType: string;
  content: ContentFields;
  description?: string;
  tags?: string[];
  design?: Record<string, unknown>;
  folderId?: string;
}

// Static QR: encode nội dung cố định, status=draft, không slug.
export async function createStatic(db: Db, input: CreateStaticInput): Promise<QrRow> {
  return db.transaction(async (tx) => {
    await assertQrCapacity(tx, input.workspaceId, input.contentType);
    encodeContent(input.contentType, input.content);
    const [qr] = await tx
      .insert(schema.qrCodes)
      .values({
        workspaceId: input.workspaceId,
        type: "static",
        status: "draft",
        name: input.name,
        description: input.description ?? null,
        contentType: input.contentType,
        content: input.content,
        tags: input.tags ?? [],
        design: input.design ?? {},
        folderId: input.folderId ?? null,
      })
      .returning();
    return qr!;
  });
}

export interface CreateDynamicInput {
  id?: string;
  workspaceId: string;
  name: string;
  destination: string;
  contentType?: string;
  content?: ContentFields;
  description?: string;
  tags?: string[];
  design?: Record<string, unknown>;
  folderId?: string;
  startsAt?: Date;
  expiresAt?: Date;
  scanLimit?: number;
  password?: string;
  fallbackUrl?: string;
  rules?: CachedRule[];
}

function checkSchedule(startsAt?: Date | null, expiresAt?: Date | null) {
  if (startsAt && expiresAt && startsAt >= expiresAt) {
    throw new ContentValidationError("Thời điểm bắt đầu phải trước thời điểm hết hạn");
  }
}

// Dynamic QR: quota gate → slug unique → insert qr + destination current → KV put (transaction).
export async function createDynamic(
  db: Db,
  cache: CacheSync,
  input: CreateDynamicInput,
): Promise<QrRow> {
  const isUrl = (input.contentType ?? "url") === "url";
  if (isUrl && !isRedirectUrl(input.destination)) throw new ContentValidationError("URL đích không hợp lệ");
  if (!isUrl && (input.startsAt || input.rules !== undefined)) throw new ContentValidationError("Tuỳ chọn chỉ áp dụng cho QR URL");
  checkSchedule(input.startsAt, input.expiresAt);
  if (input.rules !== undefined && (!Array.isArray(input.rules) || input.rules.length > MAX_REDIRECT_RULES || !input.rules.every(isRule))) {
    throw new ContentValidationError("Quy tắc đích không hợp lệ");
  }
  return db.transaction(async (tx) => {
    await assertQrCapacity(tx, input.workspaceId, input.contentType);
    const slug = await ensureUniqueSlug(tx as unknown as Db);
    const pw = input.password ? await hashQrPassword(input.password) : null;

    const [qr] = await tx
      .insert(schema.qrCodes)
      .values({
        id: input.id,
        workspaceId: input.workspaceId,
        type: "dynamic",
        status: "active",
        name: input.name,
        description: input.description ?? null,
        contentType: input.contentType ?? "url",
        content: input.content ?? { url: input.destination },
        slug,
        tags: input.tags ?? [],
        design: input.design ?? {},
        folderId: input.folderId ?? null,
        startsAt: input.startsAt ?? null,
        expiresAt: input.expiresAt ?? null,
        scanLimit: input.scanLimit ?? null,
        passwordHash: pw?.hash ?? null,
        passwordSalt: pw?.salt ?? null,
        fallbackUrl: input.fallbackUrl ?? null,
      })
      .returning();
    await tx
      .insert(schema.qrDestinations)
      .values({ qrId: qr!.id, url: input.destination, isCurrent: true });
    if (input.rules?.length) {
      await tx.insert(schema.qrRedirectRules).values(
        input.rules.map(({ conditions, destination }, priority) => ({ qrId: qr!.id, conditions, destination, priority })),
      );
    }

    await cache.put(slug, buildCachePayload(qr!, input.destination, input.rules));
    return qr!;
  });
}

export async function getQr(db: Db, workspaceId: string, qrId: string): Promise<QrRow> {
  const [qr] = await db
    .select()
    .from(schema.qrCodes)
    .where(and(eq(schema.qrCodes.id, qrId), eq(schema.qrCodes.workspaceId, workspaceId)))
    .limit(1);
  if (!qr) throw new QrNotFoundError(qrId);
  return qr;
}

export interface ListOptions {
  search?: string;
  type?: "static" | "dynamic";
  status?: QrRow["status"];
  tag?: string;
  dateFrom?: Date;
  dateTo?: Date;
  campaignId?: string;
  folderId?: string;
  sort?: "createdAt" | "name" | "expiresAt" | "scanCount";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

// List scope workspace + search/filter/sort/paginate.
export async function listQr(db: Db, workspaceId: string, opts: ListOptions = {}) {
  const conds = [eq(schema.qrCodes.workspaceId, workspaceId)];
  if (opts.search) conds.push(ilike(schema.qrCodes.name, `%${escapeLike(opts.search)}%`));
  if (opts.type) conds.push(eq(schema.qrCodes.type, opts.type));
  if (opts.status) conds.push(eq(schema.qrCodes.status, opts.status));
  else conds.push(ne(schema.qrCodes.status, "archived"));
  if (opts.tag) conds.push(sql`${schema.qrCodes.tags} ? ${opts.tag}`); // jsonb contains key
  if (opts.campaignId === "none") {
    conds.push(isNull(schema.qrCodes.campaignId));
  } else if (opts.campaignId) {
    conds.push(eq(schema.qrCodes.campaignId, opts.campaignId));
  }
  if (opts.folderId === "none") {
    conds.push(isNull(schema.qrCodes.folderId));
  } else if (opts.folderId) {
    conds.push(eq(schema.qrCodes.folderId, opts.folderId));
  }
  const where = and(...conds);
  const scanConds = [eq(schema.qrScanEvents.qrId, schema.qrCodes.id)];
  if (opts.dateFrom) scanConds.push(gte(schema.qrScanEvents.scannedAt, opts.dateFrom));
  if (opts.dateTo) scanConds.push(lt(schema.qrScanEvents.scannedAt, opts.dateTo));
  const scanCount = count(schema.qrScanEvents.id);

  const sortCol =
    opts.sort === "name"
      ? schema.qrCodes.name
      : opts.sort === "expiresAt"
        ? schema.qrCodes.expiresAt
        : schema.qrCodes.createdAt;
  const orderBy = opts.sort === "scanCount"
    ? (opts.order === "asc" ? asc(scanCount) : desc(scanCount))
    : (opts.order === "asc" ? asc(sortCol) : desc(sortCol));

  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));

  const [rows, [total]] = await Promise.all([
    db.select({
      ...getTableColumns(schema.qrCodes),
      scanCount,
    })
      .from(schema.qrCodes)
      .leftJoin(schema.qrScanEvents, and(...scanConds))
      .where(where)
      .groupBy(schema.qrCodes.id)
      .orderBy(orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ c: count() }).from(schema.qrCodes).where(where),
  ]);
  return { items: rows, total: total?.c ?? 0, page, pageSize };
}

// Return all distinct tags used across a workspace's QR codes, sorted A–Z.
export async function listTags(db: Db, workspaceId: string): Promise<string[]> {
  const rows = await db
    .select({ tags: schema.qrCodes.tags })
    .from(schema.qrCodes)
    .where(and(
      eq(schema.qrCodes.workspaceId, workspaceId),
      sql`${schema.qrCodes.tags}::text <> '[]'`,
    ));

  const set = new Set<string>();
  for (const r of rows) {
    for (const t of r.tags) set.add(t);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export interface UpdateQrInput {
  name?: string;
  description?: string | null;
  design?: Record<string, unknown>;
  tags?: string[];
  startsAt?: Date | null;
  expiresAt?: Date | null;
  scanLimit?: number | null;
  fallbackUrl?: string | null;
  password?: string | null; // null = gỡ password
  content?: ContentFields;
}

// Update field hồ sơ/rule (KHÔNG đổi destination/status — dùng hàm riêng ở destination.ts).
export async function updateQr(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  qrId: string,
  patch: UpdateQrInput,
): Promise<void> {
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.description !== undefined) set.description = patch.description;
  if (patch.design !== undefined) set.design = patch.design;
  if (patch.tags !== undefined) set.tags = patch.tags;
  if (patch.startsAt !== undefined) set.startsAt = patch.startsAt;
  if (patch.expiresAt !== undefined) set.expiresAt = patch.expiresAt;
  if (patch.scanLimit !== undefined) set.scanLimit = patch.scanLimit;
  if (patch.fallbackUrl !== undefined) set.fallbackUrl = patch.fallbackUrl;
  if (patch.content !== undefined) set.content = patch.content;
  if (patch.password !== undefined) {
    if (patch.password === null) {
      set.passwordHash = null;
      set.passwordSalt = null;
    } else {
      const pw = await hashQrPassword(patch.password);
      set.passwordHash = pw.hash;
      set.passwordSalt = pw.salt;
    }
  }
  // Serialize partial schedule edits and publish protection changes before commit.
  await db.transaction(async (tx) => {
    const scope = and(eq(schema.qrCodes.id, qrId), eq(schema.qrCodes.workspaceId, workspaceId));
    const [qr] = await tx.select().from(schema.qrCodes).where(scope).for("update");
    if (!qr) throw new QrNotFoundError(qrId);
    if (qr.type !== "dynamic" && (patch.password || patch.fallbackUrl || patch.startsAt)) {
      throw new ContentValidationError("Tuỳ chọn chỉ áp dụng cho QR động");
    }
    if (patch.startsAt && qr.contentType !== "url") {
      throw new ContentValidationError("Thời điểm bắt đầu chỉ áp dụng cho QR URL động");
    }
    if (patch.startsAt !== undefined || patch.expiresAt !== undefined) {
      checkSchedule(
        patch.startsAt === undefined ? qr.startsAt : patch.startsAt,
        patch.expiresAt === undefined ? qr.expiresAt : patch.expiresAt,
      );
    }
    await tx.update(schema.qrCodes).set(set).where(scope);
    if (qr.type === "dynamic" && qr.slug) {
      await refreshQrCache(tx as unknown as Db, cache, workspaceId, qrId);
    }
  });
}

// Clone cấu hình → QR mới draft (slug mới nếu dynamic). KHÔNG copy password/destination history.
export async function duplicateQr(
  db: Db,
  cache: CacheSync,
  workspaceId: string,
  qrId: string,
  options: { publicAppUrl?: string } = {},
): Promise<QrRow> {
  const src = await getQr(db, workspaceId, qrId);
  if (src.type === "static") {
    return createStatic(db, {
      workspaceId,
      name: `${src.name} (copy)`,
      description: src.description ?? undefined,
      contentType: src.contentType ?? "url",
      content: src.content,
      tags: src.tags,
      design: src.design,
      folderId: src.folderId ?? undefined,
    });
  }
  // dynamic → reuse createDynamic (slug mới, status active, KV put)
  const [current] = await db
    .select({ url: schema.qrDestinations.url })
    .from(schema.qrDestinations)
    .where(and(eq(schema.qrDestinations.qrId, qrId), eq(schema.qrDestinations.isCurrent, true)))
    .limit(1);
  let destination = current?.url ?? (src.content as { url?: string }).url ?? "";
  let duplicateId: string | undefined;
  if (src.contentType && isHostedContentType(src.contentType)) {
    duplicateId = randomUUID();
    let appUrl = options.publicAppUrl?.replace(/\/$/, "");
    if (!appUrl) {
      try {
        appUrl = new URL(destination).origin;
      } catch {
        appUrl = "";
      }
    }
    destination = `${appUrl}/p/${duplicateId}`;
  }
  return createDynamic(db, cache, {
    id: duplicateId,
    workspaceId,
    name: `${src.name} (copy)`,
    destination,
    contentType: src.contentType ?? "url",
    content: src.content,
    description: src.description ?? undefined,
    tags: src.tags,
    design: src.design,
    folderId: src.folderId ?? undefined,
    startsAt: src.startsAt ?? undefined,
    expiresAt: src.expiresAt ?? undefined,
    scanLimit: src.scanLimit ?? undefined,
    fallbackUrl: src.fallbackUrl ?? undefined,
  });
}
