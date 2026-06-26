-- Phase 2: Folders
CREATE TABLE "folders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "name" varchar(255) NOT NULL,
  "parent_id" uuid REFERENCES "folders"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "folder_ws_idx" ON "folders" USING btree ("workspace_id");
--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "folder_id" uuid REFERENCES "folders"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX "qr_folder_idx" ON "qr_codes" USING btree ("folder_id");

-- Phase 2: File QR (8L)
--> statement-breakpoint
CREATE TABLE "files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "qr_id" uuid REFERENCES "qr_codes"("id") ON DELETE SET NULL,
  "original_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "storage_key" text NOT NULL,
  "view_count" integer DEFAULT 0 NOT NULL,
  "download_count" integer DEFAULT 0 NOT NULL,
  "password_hash" text,
  "password_salt" text,
  "expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "file_ws_idx" ON "files" USING btree ("workspace_id");

-- Phase 2: Bulk jobs
--> statement-breakpoint
CREATE TABLE "bulk_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "type" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "total" integer DEFAULT 0 NOT NULL,
  "processed" integer DEFAULT 0 NOT NULL,
  "failed" integer DEFAULT 0 NOT NULL,
  "error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "bulk_job_ws_idx" ON "bulk_jobs" USING btree ("workspace_id");
