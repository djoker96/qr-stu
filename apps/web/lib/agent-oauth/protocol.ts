import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { appOrigin, siteOrigin } from "../urls.ts";
import {
  OAUTH_AUTHORIZE_PATH, OAUTH_DOC_PATH, OAUTH_JWKS_PATH, OAUTH_QR_PATH, OAUTH_TOKEN_PATH, QR_LIST_SCOPE,
} from "./paths.ts";

export const LOCAL_CLIENT_ID = "qrstu-local-agent";
export const randomSecret = () => randomBytes(32).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("base64url");
export const secretString = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const verifierString = z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/);
export const stateString = z.string().regex(/^[\x21-\x7e]{1,256}$/);
const localCallback = /^http:\/\/(?:127\.0\.0\.1|\[::1\]):([1-9]\d{0,4})\/oauth\/callback$/;
const configuredClients = z.array(z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  name: z.string().trim().min(1).max(80),
  redirectUri: z.string().max(512).refine((value) => {
    const url = URL.parse(value);
    return url?.protocol === "https:" && url.href === value && !url.username && !url.password &&
      !value.includes("#") && !["code", "error", "iss", "state", "error_description", "error_uri"].some((key) => url.searchParams.has(key));
  }),
})).max(20).refine((clients) =>
  new Set(clients.map(({ id }) => id)).size === clients.length && clients.every(({ id }) => id !== LOCAL_CLIENT_ID),
);

export function clientName(id: string, redirectUri: string) {
  if (id === LOCAL_CLIENT_ID) {
    const match = localCallback.exec(redirectUri);
    return match && Number(match[1]) <= 65535 ? "Local agent" : null;
  }
  const clients = configuredClients.parse(JSON.parse(process.env.AGENT_OAUTH_CLIENTS || "[]"));
  return clients.find((client) => client.id === id && client.redirectUri === redirectUri)?.name ?? null;
}

export function resourceUrl() {
  return siteOrigin() + OAUTH_QR_PATH;
}

export function authorizationMetadata() {
  return {
    issuer: siteOrigin(),
    authorization_endpoint: appOrigin() + OAUTH_AUTHORIZE_PATH,
    token_endpoint: siteOrigin() + OAUTH_TOKEN_PATH,
    jwks_uri: siteOrigin() + OAUTH_JWKS_PATH,
    scopes_supported: [QR_LIST_SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    authorization_response_iss_parameter_supported: true,
    service_documentation: siteOrigin() + OAUTH_DOC_PATH,
  };
}

export const noStore = { "Cache-Control": "private, no-store", "Pragma": "no-cache", "Referrer-Policy": "no-referrer" };

export function oauthError(error: string, status = 400, headers: Record<string, string> = {}) {
  return Response.json({ error }, { status, headers: { ...noStore, ...headers } });
}

export function redirectResponse(url: URL) {
  return new Response(null, { status: 303, headers: { ...noStore, Location: url.href } });
}

export function authorizationCallback(redirectUri: string, state: string | null, result: { code: string } | { error: string }) {
  const target = new URL(redirectUri);
  // Preserve exact registered callback query bytes and reject provider parameter collisions at registration.
  const reply = new URLSearchParams({ ...result, iss: siteOrigin(), ...(state !== null ? { state } : {}) });
  target.search = target.search ? target.search + "&" + reply : reply.toString();
  return target;
}

export async function oauthForm(request: Request) {
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/x-www-form-urlencoded" ||
      !request.body || Number(request.headers.get("content-length")) > 4096) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const form = new URLSearchParams(body + decoder.decode());
    return new Set(form.keys()).size === [...form.keys()].length ? form : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
