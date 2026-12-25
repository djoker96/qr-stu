import { accountPlan } from "@qr/billing-core";
import { schema, type Db } from "@qr/db";
import { and, count, eq, gt, gte, lte, or } from "drizzle-orm";
import { z } from "zod";
import { artAllowance } from "./limits";
import { PROVIDERS, type ArtAdminConfig, type ArtAvailability } from "./models";
import { artConfigured, checkConnection, lockCredential, unlockCredential } from "./provider";

const { qrArtProviders: providers, qrArtSettings: settings, qrArtJobs: jobs } = schema;
export const JOB_TIMEOUT = 210_000;
const provider = z.enum(PROVIDERS);
const key = z.string().trim().max(2048).regex(/^[!-~]*$/);
export const adminAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), provider, key, dailyLimit: z.number().int().min(1).max(100000),
    enabled: z.boolean(), primary: z.boolean() }).strict(),
  z.object({ action: z.literal("test"), provider, key }).strict(),
  z.object({ action: z.literal("remove"), provider }).strict(),
  z.object({ action: z.literal("enterprise"), limit: z.number().int().min(0).max(100000) }).strict(),
]);

export async function configureArt(db: Db, admin: string, input: z.infer<typeof adminAction>, verify = checkConnection) {
  const id = input.action === "enterprise" ? null : input.provider;
  if (input.action === "test" || input.action === "save") {
    const [existing] = await db.select().from(providers).where(eq(providers.id, input.provider));
    if (!input.key && !existing) throw new Error("key_required");
    if (input.action === "test" || input.key || (input.enabled && !existing?.enabled)) {
      if (!artConfigured()) throw new Error("art_not_configured");
      await verify(input.provider, input.key || unlockCredential(input.provider, existing!.credential));
    }
    if (input.action === "test") return;
  }

  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
    let defaultProvider = current?.defaultProvider ?? null;
    if (input.action === "enterprise") {
      await tx.update(settings).set({ enterpriseLimit: input.limit }).where(eq(settings.id, 1));
    } else {
      const slug = input.provider;
      if (input.action === "remove") {
        await tx.delete(providers).where(eq(providers.id, slug));
      } else {
        const values = { dailyLimit: input.dailyLimit, enabled: input.enabled };
        if (input.key) {
          const row = { ...values, credential: lockCredential(slug, input.key), verifiedAt: new Date() };
          await tx.insert(providers).values({ id: slug, ...row }).onConflictDoUpdate({ target: providers.id, set: row });
        } else {
          const [saved] = await tx.update(providers).set(values).where(eq(providers.id, slug)).returning({ id: providers.id });
          if (!saved) throw new Error("key_required");
        }
      }
      const active = await tx.select({ id: providers.id }).from(providers).where(eq(providers.enabled, true)).orderBy(providers.id);
      const selected = input.action === "save" && input.enabled && input.primary ? slug : defaultProvider;
      defaultProvider = active.find((p) => p.id === selected)?.id ?? active[0]?.id ?? null;
      await tx.update(settings).set({ defaultProvider }).where(eq(settings.id, 1));
    }
    await tx.insert(schema.auditLogs).values({
      actorUserId: admin, action: `admin:qr_art:${input.action}`, targetType: "qr_art", targetId: id,
      metadata: input.action === "save"
        ? { enabled: input.enabled, defaultProvider, dailyLimit: input.dailyLimit, keyChanged: Boolean(input.key) }
        : input.action === "enterprise" ? { limit: input.limit } : { defaultProvider },
    });
  });
}

export function startOfDay(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function adminConfig(db: Db, now = new Date()): Promise<ArtAdminConfig> {
  const [[current], rows, totals] = await Promise.all([
    db.select().from(settings).where(eq(settings.id, 1)),
    db.select({ id: providers.id, enabled: providers.enabled, dailyLimit: providers.dailyLimit }).from(providers),
    db.select({ id: jobs.provider, status: jobs.status, total: count() }).from(jobs)
      .where(gte(jobs.createdAt, startOfDay(now))).groupBy(jobs.provider, jobs.status),
  ]);
  return {
    ready: artConfigured(), enterpriseLimit: current?.enterpriseLimit ?? 50, defaultProvider: current?.defaultProvider ?? null,
    providers: PROVIDERS.map((id) => {
      const row = rows.find((p) => p.id === id);
      const total = (status: string) => totals.find((r) => r.id === id && r.status === status)?.total ?? 0;
      return { id, connected: Boolean(row), enabled: row?.enabled ?? false, dailyLimit: row?.dailyLimit ?? 100,
        success: total("success"), failed: total("failed"), pending: total("pending") };
    }),
  };
}

export async function quotaFor(db: Db, userId: string, now: Date, enterpriseLimit: number) {
  const plan = await accountPlan(db, userId, now);
  const allowance = artAllowance(plan, now, enterpriseLimit);
  const [used] = await db.select({ total: count() }).from(jobs).where(and(
    eq(jobs.userId, userId), eq(jobs.period, allowance.period),
    or(eq(jobs.status, "success"), and(eq(jobs.status, "pending"), gt(jobs.createdAt, new Date(+now - JOB_TIMEOUT)))),
  ));
  return { ...allowance, remaining: Math.max(0, allowance.limit - (used?.total ?? 0)) };
}

export async function expireJobs(db: Db, now: Date, userId?: string) {
  await db.update(jobs).set({ status: "failed", finishedAt: now }).where(and(
    eq(jobs.status, "pending"), lte(jobs.createdAt, new Date(+now - JOB_TIMEOUT)),
    userId ? eq(jobs.userId, userId) : undefined,
  ));
}

export async function availability(db: Db, userId: string | null, now = new Date()): Promise<ArtAvailability> {
  if (!artConfigured()) return { providers: [], quota: null };
  const config = await adminConfig(db, now);
  const available = config.providers.filter((p) => p.enabled && p.success + p.pending + p.failed < p.dailyLimit)
    .map((p) => p.id).sort((a, b) => Number(b === config.defaultProvider) - Number(a === config.defaultProvider));
  return { providers: available, quota: userId ? await quotaFor(db, userId, now, config.enterpriseLimit) : null };
}
