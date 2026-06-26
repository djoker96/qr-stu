/**
 * Storage abstraction for file QR (8L).
 *
 * Interface: upload, getStream, getUrl, delete.
 *
 * Current implementation: local filesystem (uploads/ dir).
 * Swap to S3/R2 by replacing the implementation behind the same interface.
 */

import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { join, extname } from "node:path";
import type { ReadStream } from "node:fs";

export interface StoredFile {
  /** Unique key for retrieval/deletion (e.g. S3 key or local relative path). */
  storageKey: string;
  /** Original file name as uploaded. */
  originalName: string;
  /** MIME type detected at upload. */
  mimeType: string;
  /** File size in bytes. */
  sizeBytes: number;
}

export interface FileStorage {
  upload(
    workspaceId: string,
    buffer: Buffer,
    originalName: string,
    mimeType: string,
  ): Promise<StoredFile>;
  /** Returns a readable stream for serving the file. */
  getStream(storageKey: string): ReadStream;
  /** Public URL for the file (local API endpoint). */
  getUrl(storageKey: string): string;
  delete(storageKey: string): Promise<void>;
  /** Returns file stats or null if missing. */
  stat(storageKey: string): Promise<{ sizeBytes: number } | null>;
}

// ─── Local filesystem implementation ─────────────────────────

const UPLOADS_ROOT = process.env.UPLOADS_PATH ?? join(process.cwd(), "uploads");

function localKey(workspaceId: string, fileId: string, ext: string): string {
  return `${workspaceId}/${fileId}${ext}`;
}

function localPath(storageKey: string): string {
  return join(UPLOADS_ROOT, storageKey);
}

export function createLocalStorage(): FileStorage {
  return {
    async upload(workspaceId, buffer, originalName, mimeType) {
      const fileId = randomUUID();
      const ext = extname(originalName) || ".bin";
      const storageKey = localKey(workspaceId, fileId, ext);
      const fullPath = localPath(storageKey);

      // Ensure directory exists
      await mkdir(join(UPLOADS_ROOT, workspaceId), { recursive: true });
      await writeFile(fullPath, buffer);

      return {
        storageKey,
        originalName,
        mimeType,
        sizeBytes: buffer.length,
      };
    },

    getStream(storageKey: string): ReadStream {
      return createReadStream(localPath(storageKey));
    },

    getUrl(storageKey: string): string {
      // Relative URL for Next.js API route
      return `/api/files/${storageKey}`;
    },

    async delete(storageKey: string) {
      await unlink(localPath(storageKey)).catch(() => {});
    },

    async stat(storageKey: string) {
      try {
        const s = await stat(localPath(storageKey));
        return { sizeBytes: s.size };
      } catch {
        return null;
      }
    },
  };
}

// Singleton for the app
let _storage: FileStorage | undefined;

export function getStorage(): FileStorage {
  if (!_storage) {
    // In production, check for S3 env vars and switch implementation
    _storage = createLocalStorage();
  }
  return _storage;
}
