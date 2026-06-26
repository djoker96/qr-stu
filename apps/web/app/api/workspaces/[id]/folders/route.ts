import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import { createFolder, listFolders } from "@qr/qr-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const folders = await listFolders(getDb(), id);
  return NextResponse.json({ folders });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role || role === "analyst" || role === "billing") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, parentId } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const folder = await createFolder(getDb(), {
    workspaceId: id,
    name: name.trim(),
    parentId: parentId ?? undefined,
  });
  return NextResponse.json({ folder }, { status: 201 });
}
