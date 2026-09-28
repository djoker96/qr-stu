const HASH_PREFIX = "pbkdf2-sha256-v1";
const ITERATIONS = 600_000;

export interface QrPasswordHash {
  hash: string;
  salt: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array | null {
  if (!/^(?:[a-f0-9]{2})+$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g)!, (byte) => Number.parseInt(byte, 16));
}

function constantTimeEqualHex(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i++) {
    difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function derive(raw: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(new TextEncoder().encode(raw)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const digest = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: toArrayBuffer(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(digest));
}

export function isLegacyQrPasswordHash(hash: string): boolean {
  return /^[a-f0-9]{64}$/i.test(hash);
}

export async function hashQrPassword(raw: string): Promise<QrPasswordHash> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(saltBytes);
  const hash = `${HASH_PREFIX}$${ITERATIONS}$${await derive(raw, saltBytes)}`;
  return { hash, salt };
}

export async function verifyQrPassword(raw: string, hash: string, salt: string): Promise<boolean> {
  if (!raw) return false;
  const saltBytes = fromHex(salt);

  if (hash.startsWith(`${HASH_PREFIX}$`)) {
    const parts = hash.split("$");
    if (parts.length !== 3) return false;
    const [, iterations, expected] = parts;
    if (iterations !== String(ITERATIONS) || !/^[a-f0-9]{64}$/i.test(expected ?? "") || !saltBytes || saltBytes.length !== 16) {
      return false;
    }
    return constantTimeEqualHex(await derive(raw, saltBytes), expected!.toLowerCase());
  }

  // Compatibility for existing sha256(salt + password) rows; callers rehash after a successful verify.
  if (!isLegacyQrPasswordHash(hash)) return false;
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(new TextEncoder().encode(salt + raw)));
  return constantTimeEqualHex(toHex(new Uint8Array(digest)), hash.toLowerCase());
}
