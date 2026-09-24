import { cookies } from "next/headers";

export const MANAGER_COOKIE = process.env.NODE_ENV === "production" ? "__Host-qr_manager_session" : "qr_manager_session";

export function managerTokenFromRequest(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${MANAGER_COOKIE}=([^;]+)`));
  return match?.[1] ?? null;
}

export async function readManagerCookie(): Promise<string | null> {
  return (await cookies()).get(MANAGER_COOKIE)?.value ?? null;
}

export async function setManagerCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(MANAGER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.PUBLIC_MANAGER_URL?.startsWith("https://") === true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearManagerCookie(): Promise<void> {
  (await cookies()).delete(MANAGER_COOKIE);
}
