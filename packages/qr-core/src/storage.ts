/**
 * Storage abstraction for file QR (8L).
 *
 * Interface: upload, getStream, getUrl, delete, stat.
 *
 * Implementations:
 * - Local filesystem (default, dev/test)
 * - S3-compatible (AWS S3, Cloudflare R2, MinIO, Backblaze B2)
 *
 * Switch via env vars:
 *   S3_ENDPOINT=https://...  S3_REGION=auto  S3_BUCKET=my-bucket
 *   S3_ACCESS_KEY_ID=...     S3_SECRET_ACCESS_KEY=...
 *   S3_PUBLIC_URL_BASE=https://cdn.example.com  (optional, for public URLs)
 */

import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { join, extname } from "node:path";
import { Readable } from "node:stream";
import type { ReadStream } from "node:fs";

// ─── S3 imports ──────────────────────────────────────────────

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";

// ─── Types ────────────────────────────────────────────────────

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
  getStream(storageKey: string): Promise<Readable>;
  /** Public URL for the file (local API endpoint, CDN, or pre-signed). */
  getUrl(storageKey: string): Promise<string>;
  delete(storageKey: string): Promise<void>;
  /** Returns file stats or null if missing. */
  stat(storageKey: string): Promise<{ sizeBytes: number } | null>;
}

// ─── Helpers ──────────────────────────────────────────────────

function keyFrom(workspaceId: string, fileId: string, ext: string): string {
  return `${workspaceId}/${fileId}${ext}`;
}

// ─── Local filesystem implementation ─────────────────────────

function localPath(storageKey: string): string {
  return join(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? join(process.cwd(), "uploads"), storageKey);
}

export function createLocalStorage(): FileStorage {
  return {
    async upload(workspaceId, buffer, originalName, mimeType) {
      const fileId = randomUUID();
      const ext = extname(originalName) || ".bin";
      const storageKey = keyFrom(workspaceId, fileId, ext);
      const fullPath = localPath(storageKey);

      // Ensure directory exists
      await mkdir(localPath(workspaceId), { recursive: true });
      await writeFile(fullPath, buffer);

      return {
        storageKey,
        originalName,
        mimeType,
        sizeBytes: buffer.length,
      };
    },

    async getStream(storageKey: string): Promise<Readable> {
      return createReadStream(localPath(storageKey));
    },

    async getUrl(storageKey: string): Promise<string> {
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

// ─── S3 / R2 implementation ──────────────────────────────────

export interface S3StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Optional: public URL base for direct CDN access instead of proxying. */
  publicUrlBase?: string;
  /** Whether to force path-style addressing (required for MinIO, R2). Default: true. */
  forcePathStyle?: boolean;
}

/**
 * Parse S3 config from environment variables.
 * Returns null if required vars are missing.
 */
export function getS3ConfigFromEnv(): S3StorageConfig | null {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const region = process.env.S3_REGION ?? "auto";
  const publicUrlBase = process.env.S3_PUBLIC_URL_BASE;
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE !== "false";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicUrlBase,
    forcePathStyle,
  };
}

let _s3Client: S3Client | null = null;

function getS3Client(config: S3StorageConfig): S3Client {
  if (!_s3Client) {
    _s3Client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: config.forcePathStyle ?? true,
    });
  }
  return _s3Client;
}

export function createS3Storage(config?: S3StorageConfig): FileStorage {
  const cfg = config ?? getS3ConfigFromEnv();
  if (!cfg) throw new Error("S3 config required — provide config or set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY");

  const client = getS3Client(cfg);
  const bucket = cfg.bucket;

  return {
    async upload(workspaceId, buffer, originalName, mimeType) {
      const fileId = randomUUID();
      const ext = extname(originalName) || ".bin";
      const storageKey = keyFrom(workspaceId, fileId, ext);

      const upload = new Upload({
        client,
        params: {
          Bucket: bucket,
          Key: storageKey,
          Body: buffer,
          ContentType: mimeType,
        },
      });

      await upload.done();

      return {
        storageKey,
        originalName,
        mimeType,
        sizeBytes: buffer.length,
      };
    },

    async getStream(storageKey: string): Promise<Readable> {
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );

      // GetObjectCommand returns Body as Readable | ReadableStream | Blob
      const body = response.Body;
      if (!body) {
        throw new Error(`S3 object not found: ${storageKey}`);
      }

      // In Node.js runtime, body is typically a Readable stream
      // Handle different body types
      if (body instanceof Readable) {
        return body;
      }

      // If it's a Web ReadableStream or Blob, convert to Node Readable
      if (typeof (body as any).getReader === "function") {
        // Web ReadableStream → Node Readable
        const webStream = body as ReadableStream;
        const reader = webStream.getReader();
        const nodeStream = new Readable({
          async read() {
            try {
              const { done, value } = await reader.read();
              if (done) {
                this.push(null);
              } else {
                this.push(Buffer.from(value));
              }
            } catch (err) {
              this.destroy(err as Error);
            }
          },
        });
        return nodeStream;
      }

      // Blob → Readable
      const blob = body as Blob;
      const arrayBuffer = await blob.arrayBuffer();
      return Readable.from(Buffer.from(arrayBuffer));
    },

    async getUrl(storageKey: string): Promise<string> {
      // If public URL base is configured, use it directly (CDN)
      if (cfg.publicUrlBase) {
        return `${cfg.publicUrlBase.replace(/\/+$/, "")}/${storageKey}`;
      }

      // Generate a pre-signed URL (expires in 1 hour)
      const { GetObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");

      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: storageKey,
      });

      const signedUrl = await getSignedUrl(client, command, { expiresIn: 3600 });
      return signedUrl;
    },

    async delete(storageKey: string) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      );
    },

    async stat(storageKey: string) {
      try {
        const response = await client.send(
          new HeadObjectCommand({
            Bucket: bucket,
            Key: storageKey,
          }),
        );
        return {
          sizeBytes: response.ContentLength ?? 0,
        };
      } catch {
        return null;
      }
    },
  };
}

// ─── Singleton ────────────────────────────────────────────────

let _storage: FileStorage | undefined;

export function getStorage(): FileStorage {
  if (_storage) return _storage;

  // Auto-detect: prefer S3 if env vars are set, fall back to local filesystem
  const s3Config = getS3ConfigFromEnv();
  if (s3Config) {
    _storage = createS3Storage(s3Config);
  } else if (process.env.NODE_ENV === "production" && !process.env.UPLOAD_DIR) {
    throw new Error("S3-compatible storage required in production");
  } else {
    _storage = createLocalStorage();
  }

  return _storage;
}
