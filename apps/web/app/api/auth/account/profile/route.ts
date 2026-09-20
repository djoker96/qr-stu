import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { updateProfile, type ProfileUpdate } from "@qr/auth";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { isSupportedTimezone } from "@/lib/timezones.ts";
import {
  isBillingCountryCode,
  normalizeBillingCountry,
} from "@/lib/billing-country.ts";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = await req.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const body = { ...parsed } as ProfileUpdate;
  if (
    "timezone" in body &&
    body.timezone !== null &&
    (typeof body.timezone !== "string" || !isSupportedTimezone(body.timezone))
  ) {
    return NextResponse.json({ error: "invalid_timezone" }, { status: 400 });
  }
  if ("country" in body && body.country !== null) {
    const country = normalizeBillingCountry(body.country);
    if (!isBillingCountryCode(country)) {
      return NextResponse.json({ error: "invalid_country" }, { status: 400 });
    }
    body.country = country;
  }
  await updateProfile(getDb(), user.id, body);
  return NextResponse.json({ ok: true });
}
