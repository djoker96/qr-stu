import { createHash, randomBytes } from "node:crypto";
import { getRedis } from "../redis";
import { safeReturnTo } from "./return-to";

export const HANDOFF_TTL = 120;
export const HANDOFF_COOKIE = "qr_handoff";
export const SOURCE_COOKIE = "qr_handoff_source";
export const CHECKED_COOKIE = "qr_handoff_checked";
export const handoffId = () => randomBytes(32).toString("hex");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const validHandoffId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

export function handoffNext(value: unknown): string {
  const path = safeReturnTo(value);
  const url = new URL(path, "https://internal.invalid");
  // A handoff must never redirect back into itself or an API mutation.
  if (url.pathname === "/transfer" || url.pathname.startsWith("/api/")) return "/";
  return path;
}

export async function putHandoff(kind: string, data: object): Promise<string> {
  const id = handoffId();
  await (await getRedis()).set(`handoff:${kind}:${digest(id)}`, JSON.stringify(data), { EX: HANDOFF_TTL });
  return id;
}

export async function takeHandoff<T>(kind: string, id: unknown, binding?: string): Promise<T | null> {
  if (!validHandoffId(id)) return null;
  const redis = await getRedis();
  // Check browser binding before deletion, so another browser cannot burn a code.
  const raw = await redis.eval(`
    local value = redis.call('GET', KEYS[1])
    if not value then return nil end
    if ARGV[1] ~= '' and cjson.decode(value).binding ~= ARGV[1] then return nil end
    redis.call('DEL', KEYS[1])
    return value
  `, { keys: [`handoff:${kind}:${digest(id)}`], arguments: [binding ?? ""] });
  return typeof raw === "string" ? JSON.parse(raw) as T : null;
}
