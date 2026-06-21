import { NextResponse } from "next/server";
import { getDb, schema } from "@qr/db";
import { requireMembership } from "@/lib/workspace-guard.ts";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { createCampaign, listCampaigns, attachQrToCampaign } from "@qr/qr-core";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await requireMembership(currentUser.id, id, "qr:read");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const search = url.searchParams.get("search") || undefined;
  const rawStatus = url.searchParams.get("status");
  const ALLOWED_STATUSES = ["draft", "active", "ended"] as const;
  type CampaignStatus = typeof ALLOWED_STATUSES[number];
  const status: CampaignStatus | undefined = ALLOWED_STATUSES.includes(rawStatus as CampaignStatus)
    ? (rawStatus as CampaignStatus) : undefined;
  const ALLOWED_SORTS = ["createdAt", "name", "startDate"] as const;
  type SortKey = typeof ALLOWED_SORTS[number];
  const rawSort = url.searchParams.get("sort");
  const sort: SortKey = ALLOWED_SORTS.includes(rawSort as SortKey) ? (rawSort as SortKey) : "createdAt";
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);

  const db = getDb();
  const result = await listCampaigns(db, id, { search, status, sort, limit, offset });
  return NextResponse.json(result);
}

interface CreateBody {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  objective?: string;
  channels?: string[];
  kpiMetric?: string;
  kpiTarget?: number;
  ownerIds?: Array<{ userId: string; isLead: boolean }>;
  attachQrIds?: string[];
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await requireMembership(currentUser.id, id, "qr:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as CreateBody;
  const { name, description, startDate, endDate, objective, channels, kpiMetric, kpiTarget, ownerIds, attachQrIds } = body;

  if (!name?.trim()) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const db = getDb();
  try {
    const campaign = await createCampaign(db, {
      workspaceId: id,
      name: name.trim(),
      description: description?.trim() || undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      objective: objective || undefined,
      channels: channels?.length ? channels : undefined,
      kpiMetric: kpiMetric || undefined,
      kpiTarget: kpiTarget ? Number(kpiTarget) : undefined,
      ownerIds: ownerIds?.length ? ownerIds : undefined,
    });

    if (attachQrIds?.length) {
      await attachQrToCampaign(db, campaign.id, id, attachQrIds);
    }

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("after startDate")) return NextResponse.json({ error: "invalid_dates" }, { status: 400 });
    throw e;
  }
}