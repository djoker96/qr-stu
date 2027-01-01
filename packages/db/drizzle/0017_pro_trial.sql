ALTER TABLE "users"
  ADD COLUMN "pro_trial_started_at" timestamp with time zone,
  ADD COLUMN "pro_trial_ends_at" timestamp with time zone,
  ADD COLUMN "pro_trial_converted_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE "pro_trial_events" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "occurred_at" timestamp with time zone NOT NULL,
  "notified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "pro_trial_event_uq" ON "pro_trial_events" ("user_id", "kind");
