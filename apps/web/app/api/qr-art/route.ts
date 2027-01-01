import { after } from "next/server";
import { checkRateLimit } from "@qr/auth";
import { getDb } from "@qr/db";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth-guard";
import { getRateStore } from "@/lib/auth/deps";
import { readAuthBody } from "@/lib/auth/input";
import { appOrigin, requestOrigin, siteOrigin, splitOrigins } from "@/lib/urls";
import { getRedis } from "@/lib/redis";
import { availability } from "@/lib/qr-art/config";
import { finishGeneration, normalizeUpload, resultKey } from "@/lib/qr-art/generate";
import { readArtJob, reserveArt } from "@/lib/qr-art/jobs";
import { PROVIDERS } from "@/lib/qr-art/models";
import { artConfigured } from "@/lib/qr-art/provider";
import { ART_MAX_BYTES, ART_STYLES, artUrlError } from "@/lib/qr-art/shared";

export const runtime = "nodejs";
export const maxDuration = 200;

const bodyLimit = 4 * Math.ceil(ART_MAX_BYTES / 3);
const createJob = z.object({
  id: z.uuid(), provider: z.enum(PROVIDERS), style: z.enum(ART_STYLES), blend: z.number().int().min(0).max(100),
  url: z.string().max(500).refine((value) => !artUrlError(value)), image: z.string().min(1).max(bodyLimit),
}).strict();

function allowed(req: Request) {
  const origin = req.headers.get("origin");
  if (splitOrigins() && requestOrigin(req) !== appOrigin()) return false;
  if (!origin) return req.method === "GET";
  return origin === requestOrigin(req) || (splitOrigins() && origin === siteOrigin());
}

function respond(req: Request, data: object, status = 200) {
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin" });
  if (allowed(req) && req.headers.get("origin") === siteOrigin()) {
    headers.set("Access-Control-Allow-Origin", siteOrigin());
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return Response.json(data, { status, headers });
}

export function OPTIONS(req: Request) {
  return respond(req, {}, allowed(req) ? 200 : 403);
}

export async function GET(req: Request) {
  if (!allowed(req)) return respond(req, { error: "forbidden" }, 403);
  const id = new URL(req.url).searchParams.get("id");
  if (!id && !artConfigured()) return respond(req, { providers: [], quota: null });
  try {
    const db = getDb();
    const user = await getCurrentUser();
    if (!id) return respond(req, await availability(db, user?.id ?? null));
    if (!user) return respond(req, { error: "login" }, 401);
    const status = z.uuid().safeParse(id).success && await readArtJob(db, user.id, id);
    if (!status) return respond(req, { error: "not_found" }, 404);
    if (status !== "success") return respond(req, { status });
    const output = await (await getRedis()).get(resultKey(user.id, id));
    return output ? respond(req, { status, ...JSON.parse(output) }) : respond(req, { error: "expired" }, 410);
  } catch {
    return respond(req, { error: "unavailable" }, 503);
  }
}

export async function POST(req: Request) {
  if (!allowed(req)) return respond(req, { error: "forbidden" }, 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return respond(req, { error: "invalid" }, 415);
  try {
    const user = await getCurrentUser();
    if (!user) return respond(req, { error: "login" }, 401);
    if (!artConfigured()) return respond(req, { error: "unavailable" }, 503);
    const limit = await checkRateLimit(getRateStore(), `qr-art:requests:${user.id}`, { max: 6, windowMs: 60_000 });
    if (!limit.allowed) return respond(req, { error: "busy" }, 429);
    const parsed = createJob.safeParse(await readAuthBody(req, bodyLimit + 4096));
    if (!parsed.success) return respond(req, { error: "invalid" }, 400);
    const { image, ...input } = parsed.data;
    const png = await normalizeUpload(image);
    if (!png) return respond(req, { error: "image" }, 400);
    const db = getDb();
    const reservation = await reserveArt(db, user.id, input.provider, input.id);
    if (reservation.kind === "reserved") {
      after(() => finishGeneration(db, { ...input, userId: user.id }, reservation.encryptedKey, png));
    } else if (reservation.kind !== "duplicate") {
      return respond(req, { error: reservation.kind }, reservation.kind === "exhausted" ? 429 : 409);
    }
    return respond(req, { id: input.id }, 202);
  } catch {
    return respond(req, { error: "unavailable" }, 503);
  }
}
