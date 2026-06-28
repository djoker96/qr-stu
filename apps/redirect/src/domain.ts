/**
 * Domain-to-workspace lookup for the redirect edge.
 *
 * Custom domains are stored in a separate KV namespace (DOMAIN_MAP)
 * or in the same QR_CACHE KV with a `_domain:` key prefix.
 *
 * Key: `_domain:<hostname>`
 * Value: JSON `{ workspaceId, workspaceName, brandColor, logoUrl }`
 */

export interface DomainConfig {
  workspaceId: string;
  workspaceName: string;
  brandColor: string | null;
  logoUrl: string | null;
  whiteLabelEnabled: boolean;
}

export interface KvLike {
  get(key: string): Promise<string | null>;
}

/**
 * Look up workspace config by domain hostname.
 * Returns null if the domain is not mapped to any workspace.
 */
export async function lookupDomain(
  kv: KvLike,
  hostname: string,
): Promise<DomainConfig | null> {
  const raw = await kv.get(`_domain:${hostname}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DomainConfig;
  } catch {
    return null;
  }
}

/**
 * Build the KV key for a domain mapping.
 */
export function domainKey(domain: string): string {
  return `_domain:${domain}`;
}
