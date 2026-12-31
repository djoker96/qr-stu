export interface ScanEvent {
  qrId: string;
  isBot: boolean;
  visitorHash: string;
  country: string | null;
  region?: string | null;
  city?: string | null;
  language?: string | null;
  ua: string;
  ts: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmTerm?: string | null;
  utmContent?: string | null;
}

export interface ScanEnvelope {
  messageId: string;
  event: ScanEvent;
}

const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;
const MAX_UTM_LENGTH = 512;

export function utmFromDestination(destination: string) {
  let url: URL | null = null;
  try {
    url = new URL(destination);
  } catch {
    // Invalid legacy destinations simply have no attribution.
  }
  return Object.fromEntries(
    UTM_KEYS.map((key) => {
      const value = url?.searchParams.get(`utm_${key}`)?.trim();
      // Pasted URLs can exceed the builder's field limit or contain encoded NULs.
      const safe = value && value.length <= MAX_UTM_LENGTH && !value.includes("\0");
      return [`utm${key[0]!.toUpperCase()}${key.slice(1)}`, safe ? value : null];
    }),
  ) as Pick<ScanEvent, "utmSource" | "utmMedium" | "utmCampaign" | "utmTerm" | "utmContent">;
}

export function parsePreferredLanguage(header: string | null): string | null {
  if (!header) return null;
  const candidates = header
    .split(",")
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(";");
      const quality = params.find((param) => /^q=/i.test(param.trim()));
      return { tag: rawTag?.trim() ?? "", quality: quality ? Number(quality.trim().slice(2)) : 1, index };
    })
    .filter(({ tag, quality }) => tag !== "*" && /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(tag) && Number.isFinite(quality) && quality > 0 && quality <= 1)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);
  return candidates[0]?.tag ?? null;
}

function nullableString(value: unknown, max: number): boolean {
  return value === undefined || value === null || (typeof value === "string" && value.length <= max);
}

export function isScanEnvelope(value: unknown): value is ScanEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as Record<string, unknown>;
  if (typeof envelope.messageId !== "string" || envelope.messageId.length < 1 || envelope.messageId.length > 255) return false;
  if (!envelope.event || typeof envelope.event !== "object") return false;
  const event = envelope.event as Record<string, unknown>;
  return typeof event.qrId === "string"
    && event.qrId.length > 0
    && event.qrId.length <= 255
    && typeof event.isBot === "boolean"
    && typeof event.visitorHash === "string"
    && event.visitorHash.length <= 255
    && typeof event.ua === "string"
    && event.ua.length <= 4096
    && typeof event.ts === "string"
    && Number.isFinite(Date.parse(event.ts))
    && nullableString(event.country, 32)
    && nullableString(event.region, 255)
    && nullableString(event.city, 255)
    && nullableString(event.language, 64)
    && nullableString(event.utmSource, MAX_UTM_LENGTH)
    && nullableString(event.utmMedium, MAX_UTM_LENGTH)
    && nullableString(event.utmCampaign, MAX_UTM_LENGTH)
    && nullableString(event.utmTerm, MAX_UTM_LENGTH)
    && nullableString(event.utmContent, MAX_UTM_LENGTH);
}
