import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { getMembership } from "@qr/workspace";
import { requireUser } from "@/lib/auth-guard.ts";
import { getFolder, updateFolder, deleteFolder } from "@qr/qr-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; folderId: string }> }) {
  const user = await requireUser();
  const { id, folderId } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const folder = await getFolder(getDb(), folderId, id);
  if (!folder) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ folder });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; folderId: string }> }) {
  const user = await requireUser();
  const { id, folderId } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role || role === "analyst" || role === "billing") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const input: { name?: string; parentId?: string | null } = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      return NextResponse.json({ error: "invalid name" }, { status: 400 });
    }
    input.name = body.name.trim();
  }
  if (body.parentId !== undefined) {
    input.parentId = body.parentId;
  }

  const folder = await updateFolder(getDb(), folderId, id, input);
  if (!folder) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ folder });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; folderId: string }> }) {
  const user = await requireUser();
  const { id, folderId } = await params;
  const role = await getMembership(getDb(), id, user.id);
  if (!role || role === "analyst" || role === "billing") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const deleted = await deleteFolder(getDb(), folderId, id);
  if (!deleted) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
