// visitor_hash = SHA-256(ip|ua|dailySalt). KHÔNG lưu IP thô (docs/04_decisions §2,§5).

export function ymdUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

export async function visitorHash(ip: string, ua: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${ip}|${ua}|${salt}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
