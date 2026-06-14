import { hash, verify } from "@node-rs/argon2";

// OWASP argon2id params. KHÔNG bao giờ lưu plaintext / so sánh chuỗi thường.
const ARGON2_OPTS = {
  algorithm: 2, // Argon2id
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(pw: string): Promise<string> {
  return hash(pw, ARGON2_OPTS);
}

export async function verifyPassword(passwordHash: string, pw: string): Promise<boolean> {
  try {
    return await verify(passwordHash, pw);
  } catch {
    // hash hỏng / sai format → coi như không khớp, không throw
    return false;
  }
}
