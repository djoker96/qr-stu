import { schema, type Db } from "@qr/db";
import { and, count, eq, gt, gte } from "drizzle-orm";
import { expireJobs, JOB_TIMEOUT, quotaFor, startOfDay } from "./config";
import type { Provider } from "./models";
import { artConfigured } from "./provider";

const { users, qrArtSettings: settings, qrArtJobs: jobs, qrArtProviders: providers } = schema;
const owned = (userId: string, id: string) => and(eq(jobs.userId, userId), eq(jobs.id, id));

export async function readArtJob(db: Db, userId: string, id: string) {
  const [job] = await db.select({ status: jobs.status, createdAt: jobs.createdAt }).from(jobs).where(owned(userId, id));
  if (job?.status === "pending" && +job.createdAt <= Date.now() - JOB_TIMEOUT) {
    await expireJobs(db, new Date(), userId);
    const [updated] = await db.select({ status: jobs.status }).from(jobs).where(owned(userId, id));
    return updated?.status ?? null;
  }
  return job?.status ?? null;
}

// Lock the account, then the selected provider, across the quota check and
// reservation only. Network and image work must never hold a DB transaction.
export async function reserveArt(db: Db, userId: string, provider: Provider, id: string) {
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ status: users.status }).from(users).where(eq(users.id, userId)).for("update");
    if (user?.status !== "active" || !artConfigured()) return { kind: "unavailable" } as const;
    const now = new Date();
    await expireJobs(tx, now, userId);
    if (await readArtJob(tx, userId, id)) return { kind: "duplicate" } as const;
    const [ongoing] = await tx.select({ id: jobs.id }).from(jobs)
      .where(and(eq(jobs.userId, userId), eq(jobs.status, "pending"))).limit(1);
    if (ongoing) return { kind: "busy" } as const;
    const [current] = await tx.select().from(settings).where(eq(settings.id, 1));
    const quota = await quotaFor(tx, userId, now, current?.enterpriseLimit ?? 50);
    if (quota.remaining === 0) return { kind: "exhausted" } as const;
    const [model] = await tx.select().from(providers).where(eq(providers.id, provider)).for("update");
    if (!model?.enabled) return { kind: "unavailable" } as const;
    // Even an unusable generation can cost the owner money. Count attempts
    // against the provider cap, but only successful results against user quota.
    const [attempts] = await tx.select({ total: count() }).from(jobs)
      .where(and(eq(jobs.provider, provider), gte(jobs.createdAt, startOfDay(now))));
    if ((attempts?.total ?? 0) >= model.dailyLimit) return { kind: "unavailable" } as const;
    await tx.insert(jobs).values({ id, userId, provider, period: quota.period, createdAt: now });
    return { kind: "reserved", encryptedKey: model.credential } as const;
  });
}

export async function completeArt(db: Db, userId: string, id: string, status: "success" | "failed") {
  const [updated] = await db.update(jobs).set({ status, finishedAt: new Date() }).where(and(
    owned(userId, id), eq(jobs.status, "pending"),
    status === "success" ? gt(jobs.createdAt, new Date(Date.now() - JOB_TIMEOUT)) : undefined,
  )).returning({ id: jobs.id });
  return Boolean(updated);
}
