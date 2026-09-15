import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

export interface ResolvedAddress {
  address: string;
  family: number;
}

export type ResolveHost = (hostname: string) => Promise<ResolvedAddress[]>;

interface SafeFetchDependencies {
  resolveHost?: ResolveHost;
  fetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
}

const defaultResolveHost: ResolveHost = async (hostname) =>
  lookup(hostname, { all: true, verbatim: true });

export async function assertSafeOutboundUrl(
  rawUrl: string,
  resolveHost: ResolveHost = defaultResolveHost,
): Promise<URL> {
  return (await resolveSafeOutboundUrl(rawUrl, resolveHost)).url;
}

async function resolveSafeOutboundUrl(
  rawUrl: string,
  resolveHost: ResolveHost,
): Promise<{ url: URL; addresses: ResolvedAddress[] }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Outbound URL must be a public HTTPS URL");
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Outbound URL must be a public HTTPS URL");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new Error("Outbound URL must be a public HTTPS URL");
  }

  const ipFamily = isIP(hostname);
  const addresses = ipFamily
    ? [{ address: hostname, family: ipFamily }]
    : await resolveHost(hostname);
  if (addresses.length === 0 || addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new Error("Outbound URL must be a public HTTPS URL");
  }

  return { url, addresses };
}

export async function safeFetch(
  rawUrl: string | URL,
  init: RequestInit = {},
  dependencies: SafeFetchDependencies = {},
): Promise<Response> {
  const { url, addresses } = await resolveSafeOutboundUrl(
    rawUrl.toString(),
    dependencies.resolveHost ?? defaultResolveHost,
  );
  const response = dependencies.fetch
    ? await dependencies.fetch(url, { ...init, redirect: "manual" })
    : await pinnedHttpsRequest(url, addresses[0]!, init);
  if (response.status >= 300 && response.status < 400) {
    throw new Error("Outbound redirect is not allowed");
  }
  return response;
}

async function pinnedHttpsRequest(
  url: URL,
  target: ResolvedAddress,
  init: RequestInit,
): Promise<Response> {
  const body = requestBody(init.body);
  const headers = new Headers(init.headers);
  headers.set("host", url.host);

  return new Promise<Response>((resolve, reject) => {
    const req = httpsRequest({
      hostname: target.address,
      family: target.family === 6 ? 6 : 4,
      port: url.port ? Number(url.port) : 443,
      path: `${url.pathname}${url.search}`,
      method: init.method ?? "GET",
      headers: Object.fromEntries(headers.entries()),
      servername: isIP(url.hostname.replace(/^\[|\]$/g, "")) ? undefined : url.hostname,
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) {
          req.destroy(new Error("Outbound response is too large"));
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => {
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(res.headers)) {
          if (Array.isArray(value)) value.forEach((item) => responseHeaders.append(name, item));
          else if (value !== undefined) responseHeaders.set(name, value);
        }
        const status = res.statusCode ?? 502;
        const responseBody = status === 204 || status === 304 ? null : Buffer.concat(chunks);
        resolve(new Response(responseBody, { status, headers: responseHeaders }));
      });
    });

    const abort = () => req.destroy(init.signal?.reason instanceof Error
      ? init.signal.reason
      : new Error("Outbound request aborted"));
    if (init.signal?.aborted) abort();
    else init.signal?.addEventListener("abort", abort, { once: true });

    req.on("error", reject);
    req.on("close", () => init.signal?.removeEventListener("abort", abort));
    if (body) req.write(body);
    req.end();
  });
}

function requestBody(body: RequestInit["body"]): Uint8Array | undefined {
  if (body == null) return undefined;
  if (typeof body === "string" || body instanceof URLSearchParams) {
    return Buffer.from(body.toString());
  }
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (ArrayBuffer.isView(body)) {
    return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  }
  throw new Error("Unsupported outbound request body");
}

function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 6) {
    const normalized = address.toLowerCase();
    const mappedIpv4 = ipv4FromMappedIpv6(normalized);
    if (mappedIpv4) return isBlockedAddress(mappedIpv4);
    if (normalized === "::" || normalized === "::1" || normalized.startsWith("2001:db8:")) {
      return true;
    }
    const first = Number.parseInt(normalized.split(":", 1)[0] || "0", 16);
    return (first & 0xfe00) === 0xfc00
      || (first & 0xffc0) === 0xfe80
      || (first & 0xffc0) === 0xfec0
      || (first & 0xff00) === 0xff00;
  }
  if (family !== 4) return true;
  const parts = address.split(".").map(Number);
  const a = parts[0]!;
  const b = parts[1]!;
  const c = parts[2]!;

  return a === 0
    || a === 10
    || a === 127
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 0 && (c === 0 || c === 2))
    || (a === 192 && b === 88 && c === 99)
    || (a === 192 && b === 168)
    || (a === 198 && (b === 18 || b === 19))
    || (a === 198 && b === 51 && c === 100)
    || (a === 203 && b === 0 && c === 113)
    || a >= 224;
}

function ipv4FromMappedIpv6(address: string): string | null {
  const dotted = address.match(/(?:^|:)ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (dotted) return dotted;

  const hex = address.match(/(?:^|:)ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!hex) return null;
  const high = Number.parseInt(hex[1]!, 16);
  const low = Number.parseInt(hex[2]!, 16);
  return `${high >>> 8}.${high & 0xff}.${low >>> 8}.${low & 0xff}`;
}
