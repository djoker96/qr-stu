-- Multi-currency billing and provider metadata.
ALTER TYPE "public"."gateway_name" ADD VALUE IF NOT EXISTS 'sepay';--> statement-breakpoint
ALTER TYPE "public"."gateway_name" ADD VALUE IF NOT EXISTS 'paddle';--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "public"."currency_code" AS ENUM('VND', 'USD');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint

ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "currency" "currency_code" DEFAULT 'VND' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "payment_provider" "gateway_name";--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "provider_customer_id" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "provider_subscription_id" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "provider_price_id" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "provider_updated_at" timestamp with time zone;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "billing_reminder_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subscription_id" uuid NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "billing_reminder_logs" ADD CONSTRAINT "billing_reminder_logs_subscription_id_subscriptions_id_fk"
 FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "billing_reminder_idem_uq"
  ON "billing_reminder_logs" USING btree ("subscription_id", "period_end", "kind");--> statement-breakpoint

ALTER TABLE "payment_sessions" ADD COLUMN IF NOT EXISTS "currency" "currency_code" DEFAULT 'VND' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_sessions" ADD COLUMN IF NOT EXISTS "gateway_order_id" text;--> statement-breakpoint
ALTER TABLE "payment_sessions" ADD COLUMN IF NOT EXISTS "billing_country" text;--> statement-breakpoint
ALTER TABLE "payment_sessions" ADD COLUMN IF NOT EXISTS "residency_confirmed_at" timestamp with time zone;--> statement-breakpoint

ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "currency" "currency_code" DEFAULT 'VND' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "plan_tier" "plan_tier";--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "billing_cycle" text;--> statement-breakpoint

ALTER TABLE "webhook_logs" ADD COLUMN IF NOT EXISTS "event_type" text;--> statement-breakpoint
ALTER TABLE "webhook_logs" ADD COLUMN IF NOT EXISTS "occurred_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "currency" "currency_code" DEFAULT 'VND' NOT NULL;--> statement-breakpoint

-- Existing paid subscriptions remain legacy VND; infer their provider from
-- the most recent payment when available and leave free rows unlinked.
UPDATE "subscriptions" AS s
SET "payment_provider" = COALESCE(
  (SELECT p."gateway" FROM "payments" AS p
   WHERE p."workspace_id" = s."workspace_id" AND p."status" = 'success'
   ORDER BY p."created_at" DESC LIMIT 1),
  'vnpay'::gateway_name
)
WHERE s."plan_tier" <> 'free' AND s."payment_provider" IS NULL;--> statement-breakpoint

UPDATE "payments" AS p
SET "plan_tier" = s."plan_tier",
    "billing_cycle" = s."billing_cycle"
FROM "payment_sessions" AS s
WHERE p."session_id" = s."id"
  AND (p."plan_tier" IS NULL OR p."billing_cycle" IS NULL);--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "payments_gateway_txn_uq"
  ON "payments" USING btree ("gateway", "gateway_txn_id")
  WHERE "gateway_txn_id" IS NOT NULL AND "gateway_txn_id" <> '';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payments_session_success_uq"
  ON "payments" USING btree ("session_id")
  WHERE "session_id" IS NOT NULL AND "status" = 'success';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "subscriptions_provider_subscription_uq"
  ON "subscriptions" USING btree ("provider_subscription_id")
  WHERE "provider_subscription_id" IS NOT NULL;
