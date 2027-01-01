import { getDb } from "@qr/db";
import { adminAccessResponse, getAdminAccess } from "@/lib/admin-guard";
import { readAuthBody } from "@/lib/auth/input";
import { adminAction, adminConfig, configureArt, expireJobs } from "@/lib/qr-art/config";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const db = getDb();
  await expireJobs(db, new Date());
  return Response.json(await adminConfig(db), { headers });
}

export async function POST(req: Request) {
  const access = await getAdminAccess();
  if (!access.ok) return adminAccessResponse(access);
  const input = adminAction.safeParse(await readAuthBody(req));
  if (!input.success) return Response.json({ error: "invalid" }, { status: 400, headers });
  try {
    const db = getDb();
    await configureArt(db, access.user.id, input.data);
    return Response.json(await adminConfig(db), { headers });
  } catch {
    return Response.json({ error: "connection_failed" }, { status: 422, headers });
  }
}
