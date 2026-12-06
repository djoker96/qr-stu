import { createPrivateKey, createPublicKey, hkdfSync, randomUUID } from "node:crypto";
import { calculateJwkThumbprint, CompactEncrypt, compactDecrypt, exportJWK, exportPKCS8, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { getAuthSecret } from "../auth/deps.ts";
import { getRedis } from "../redis.ts";
import { siteOrigin } from "../urls.ts";
import { QR_LIST_SCOPE } from "./paths.ts";
import { resourceUrl } from "./protocol.ts";
import type { AuthorizationCode } from "./transactions.ts";

const ALGORITHM = "RS256";
export const TOKEN_TTL_SECONDS = 600;
const claims = z.object({
  sub: z.uuid(),
  sid: z.uuid(),
  workspace_id: z.uuid(),
  client_id: z.string(),
  jti: z.uuid(),
  scope: z.literal(QR_LIST_SCOPE),
});

async function keyMaterial(envelope: string, protectionKey: Uint8Array) {
  const { plaintext } = await compactDecrypt(envelope, protectionKey, {
    keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
  });
  const privateKey = createPrivateKey(new TextDecoder().decode(plaintext));
  const publicKey = createPublicKey(privateKey);
  const jwk = await exportJWK(publicKey);
  const kid = await calculateJwkThumbprint(jwk);
  return { privateKey, publicKey, jwk: { ...jwk, kid, alg: ALGORITHM, use: "sig" } };
}

const keyPurpose = "qrstu:agent-oauth:signing-key:v1";
let generating: Promise<string> | undefined;
let cached: { envelope: string; issuer: string; material: ReturnType<typeof keyMaterial> } | undefined;

async function signingKey() {
  const issuer = siteOrigin();
  const secret = getAuthSecret();
  const redis = await getRedis();
  const key = new Uint8Array(hkdfSync("sha256", secret, issuer, keyPurpose, 32));
  const keyId = Buffer.from(hkdfSync("sha256", secret, issuer, keyPurpose + ":id", 16)).toString("hex");
  const redisKey = `${keyPurpose}:${keyId}`;
  let envelope = await redis.get(redisKey);
  if (!envelope) {
    generating ??= (async () => {
      const { privateKey } = await generateKeyPair(ALGORITHM, { extractable: true });
      const encoded = new TextEncoder().encode(await exportPKCS8(privateKey));
      const candidate = await new CompactEncrypt(encoded).setProtectedHeader({ alg: "dir", enc: "A256GCM" }).encrypt(key);
      if ((await redis.set(redisKey, candidate, { condition: "NX" })) === "OK") return candidate;
      const winner = await redis.get(redisKey);
      if (!winner) throw new Error("OAuth signing key unavailable");
      return winner;
    })().finally(() => { generating = undefined; });
    envelope = await generating;
  }
  if (cached?.envelope !== envelope || cached.issuer !== issuer) cached = { envelope, issuer, material: keyMaterial(envelope, key) };
  return cached.material;
}

export async function publicJwks() {
  return { keys: [(await signingKey()).jwk] };
}

export async function issueAccessToken(grant: AuthorizationCode) {
  const { privateKey, jwk } = await signingKey();
  return new SignJWT({ sid: grant.sessionId, workspace_id: grant.workspaceId, client_id: grant.clientId, scope: QR_LIST_SCOPE })
    .setProtectedHeader({ alg: ALGORITHM, typ: "at+jwt", kid: jwk.kid })
    .setIssuer(siteOrigin())
    .setAudience(resourceUrl())
    .setSubject(grant.userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_TTL_SECONDS}s`)
    .sign(privateKey);
}

export async function readAccessToken(token: string) {
  const { publicKey, jwk } = await signingKey();
  try {
    const { payload, protectedHeader } = await jwtVerify(token, publicKey, {
      algorithms: [ALGORITHM],
      typ: "at+jwt",
      issuer: siteOrigin(),
      audience: resourceUrl(),
      requiredClaims: ["exp", "iat"],
      maxTokenAge: TOKEN_TTL_SECONDS,
    });
    if (protectedHeader.kid !== jwk.kid || payload.aud !== resourceUrl()) return null;
    const parsed = claims.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
