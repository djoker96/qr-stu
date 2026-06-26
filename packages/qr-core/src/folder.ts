import { eq, and, count, asc } from "drizzle-orm";
import { type Db, schema } from "@qr/db";

// ---------- Types ----------
export interface FolderRow {
  id: string;
  workspaceId: string;
  name: string;
  parentId: string | null;
  createdAt: Date;
}

export interface CreateFolderInput {
  workspaceId: string;
  name: string;
  parentId?: string;
}

export interface UpdateFolderInput {
  name?: string;
  parentId?: string | null;
}

// ---------- CRUD ----------
export async function createFolder(db: Db, input: CreateFolderInput): Promise<FolderRow> {
  const rows = await db
    .insert(schema.folders)
    .values({
      workspaceId: input.workspaceId,
      name: input.name,
      parentId: input.parentId ?? null,
    })
    .returning();
  return rows[0] as FolderRow;
}

export async function listFolders(db: Db, workspaceId: string): Promise<FolderRow[]> {
  return db
    .select()
    .from(schema.folders)
    .where(eq(schema.folders.workspaceId, workspaceId))
    .orderBy(asc(schema.folders.name));
}

export async function getFolder(db: Db, folderId: string, workspaceId: string): Promise<FolderRow | undefined> {
  const [folder] = await db
    .select()
    .from(schema.folders)
    .where(and(
      eq(schema.folders.id, folderId),
      eq(schema.folders.workspaceId, workspaceId),
    ))
    .limit(1);
  return folder;
}

export async function updateFolder(
  db: Db,
  folderId: string,
  workspaceId: string,
  input: UpdateFolderInput,
): Promise<FolderRow | undefined> {
  const rows = await db
    .update(schema.folders)
    .set(input)
    .where(and(
      eq(schema.folders.id, folderId),
      eq(schema.folders.workspaceId, workspaceId),
    ))
    .returning();
  return rows[0] as FolderRow | undefined;
}

export async function deleteFolder(db: Db, folderId: string, workspaceId: string): Promise<boolean> {
  const rows = await db
    .delete(schema.folders)
    .where(and(
      eq(schema.folders.id, folderId),
      eq(schema.folders.workspaceId, workspaceId),
    ))
    .returning({ id: schema.folders.id });
  return rows.length > 0;
}

// ---------- Move helpers ----------
export async function moveQrToFolder(
  db: Db,
  qrId: string,
  folderId: string | null,
  workspaceId: string,
): Promise<void> {
  await db
    .update(schema.qrCodes)
    .set({ folderId })
    .where(and(
      eq(schema.qrCodes.id, qrId),
      eq(schema.qrCodes.workspaceId, workspaceId),
    ));
}

export async function bulkMoveQrToFolder(
  db: Db,
  qrIds: string[],
  folderId: string | null,
  workspaceId: string,
): Promise<void> {
  await db
    .update(schema.qrCodes)
    .set({ folderId })
    .where(and(
      eq(schema.qrCodes.workspaceId, workspaceId),
      ...qrIds.map((id) => eq(schema.qrCodes.id, id)),
    ));
}
