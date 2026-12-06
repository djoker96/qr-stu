import { getRedis } from "../redis.ts";
import { randomSecret, sha256 } from "./protocol.ts";

type Grant = { userId: string; sessionId: string; clientId: string; redirectUri: string; challenge: string };
export type AuthorizationRequest = Grant & { state: string };
export type AuthorizationCode = Grant & { workspaceId: string };

function key(kind: "consent" | "code", secret: string) {
  return `agent-oauth:${kind}:${sha256(secret)}`;
}

async function store(kind: "consent" | "code", data: AuthorizationRequest | AuthorizationCode, seconds: number) {
  const secret = randomSecret();
  const result = await (await getRedis()).set(key(kind, secret), JSON.stringify(data), { expiration: { type: "EX", value: seconds }, condition: "NX" });
  if (result !== "OK") throw new Error("Could not create an OAuth transaction");
  return secret;
}

async function lookup<T>(kind: "consent" | "code", secret: string) {
  const redis = await getRedis();
  const redisKey = key(kind, secret);
  const raw = await redis.get(redisKey);
  if (!raw) return null;
  return { data: JSON.parse(raw) as T, consume: async () => (await redis.getDel(redisKey)) === raw };
}

export const createConsentRequest = (data: AuthorizationRequest) => store("consent", data, 600);
export const getConsentRequest = (secret: string) => lookup<AuthorizationRequest>("consent", secret);
export const createAuthorizationCode = (data: AuthorizationCode) => store("code", data, 120);
export const getAuthorizationCode = (secret: string) => lookup<AuthorizationCode>("code", secret);
