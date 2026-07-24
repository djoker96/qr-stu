/**
 * Workspace branding configuration.
 *
 * Controls the visual appearance of status pages and QR redirect pages
 * when accessed via custom domain (or when white-label is enabled).
 */

import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { getDb, schema } from "@qr/db";

// ─── Types ──────────────────────────────────────────────────

export interface BrandConfig {
  workspaceName: string;
  brandColor: string | null;
  brandColors: string[];
  logoUrl: string | null;
  whiteLabelEnabled: boolean;
}

export interface BrandUpdate {
  brandColor?: string;
  brandColors?: string[];
  logoUrl?: string | null;
  whiteLabelEnabled?: boolean;
}

// ─── CRUD ───────────────────────────────────────────────────

/**
 * Get branding configuration for a workspace.
 */
export async function getWorkspaceBranding(
  db: Db,
  workspaceId: string,
): Promise<BrandConfig | null> {
  const [ws] = await db
    .select({
      workspaceName: schema.workspaces.name,
      brandColor: schema.workspaces.brandColor,
      brandColors: schema.workspaces.brandColors,
      logoUrl: schema.workspaces.logoUrl,
      whiteLabelEnabled: schema.workspaces.whiteLabelEnabled,
    })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, workspaceId))
    .limit(1);

  if (!ws) return null;

  return {
    workspaceName: ws.workspaceName,
    brandColor: ws.brandColor,
    brandColors: ws.brandColors ?? [],
    logoUrl: ws.logoUrl,
    whiteLabelEnabled: ws.whiteLabelEnabled,
  };
}

/**
 * Update branding configuration for a workspace.
 */
export async function updateBranding(
  db: Db,
  workspaceId: string,
  update: BrandUpdate,
): Promise<BrandConfig> {
  const setFields: Record<string, unknown> = {};
  if (update.brandColor !== undefined) setFields.brandColor = update.brandColor;
  if (update.brandColors !== undefined) setFields.brandColors = update.brandColors;
  if (update.logoUrl !== undefined) setFields.logoUrl = update.logoUrl;
  if (update.whiteLabelEnabled !== undefined) setFields.whiteLabelEnabled = update.whiteLabelEnabled;

  if (Object.keys(setFields).length === 0) {
    return (await getWorkspaceBranding(db, workspaceId))!;
  }

  await db
    .update(schema.workspaces)
    .set(setFields)
    .where(eq(schema.workspaces.id, workspaceId));

  return (await getWorkspaceBranding(db, workspaceId))!;
}

/**
 * Convert workspace row to BrandConfig for edge consumption.
 */
export function brandingToEdgePayload(
  ws: { name: string; brandColor: string | null; brandColors?: string[] | null; logoUrl: string | null; whiteLabelEnabled: boolean },
): BrandConfig {
  return {
    workspaceName: ws.name,
    brandColor: ws.brandColor,
    brandColors: ws.brandColors ?? [],
    logoUrl: ws.logoUrl,
    whiteLabelEnabled: ws.whiteLabelEnabled,
  };
}
