CREATE TABLE "qr_art_settings" (
  "id" integer PRIMARY KEY DEFAULT 1,
  "default_provider" text,
  "enterprise_limit" integer NOT NULL DEFAULT 50
);
--> statement-breakpoint
INSERT INTO "qr_art_settings" ("id") VALUES (1);
--> statement-breakpoint
CREATE TABLE "qr_art_providers" (
  "id" text PRIMARY KEY,
  "credential" text NOT NULL,
  "enabled" boolean NOT NULL DEFAULT false,
  "daily_limit" integer NOT NULL DEFAULT 100,
  "verified_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "qr_art_jobs" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "period" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "qr_art_user_period_idx" ON "qr_art_jobs" ("user_id", "period");
--> statement-breakpoint
CREATE INDEX "qr_art_provider_time_idx" ON "qr_art_jobs" ("provider", "created_at");
