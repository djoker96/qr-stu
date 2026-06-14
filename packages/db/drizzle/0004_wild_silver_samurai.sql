ALTER TABLE "qr_codes" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "content_type" text;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "content" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "tags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "scan_limit" integer;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "password_salt" text;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "fallback_url" text;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD COLUMN "archived_at" timestamp with time zone;