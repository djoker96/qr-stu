import { getDb } from "@qr/db";
import { startProTrial } from "@qr/billing-core";
import { getCurrentUser } from "@/lib/auth-guard";
import { getEmailSender } from "@/lib/auth/deps";
import { sendTrialNotices } from "@/lib/pro-trial";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (process.env.PRO_TRIAL_ENABLED !== "true") return Response.json({ error: "trial_disabled" }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) {
    return Response.json({ error: "invalid_input" }, { status: 400 });
  }
  const db = getDb();
  const result = await startProTrial(db, user.id);
  if (result.status !== "active") {
    return Response.json({ error: result.status }, { status: result.status === "verification_required" ? 403 : 409 });
  }
  try {
    await sendTrialNotices(db, getEmailSender(), new Date(), user.id);
  } catch {
    console.error("Trial activated, confirmation pending retry");
  }
  return Response.json(result);
}
