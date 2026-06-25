ALTER TABLE "campaigns" ADD COLUMN "objective" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "channels" text[];--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "kpi_metric" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "kpi_target" integer;--> statement-breakpoint
CREATE TABLE "campaign_owners" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "campaign_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "is_lead" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "campaign_owners_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "campaign_owners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_owner_uq" ON "campaign_owners" USING btree ("campaign_id","user_id");--> statement-breakpoint
CREATE INDEX "campaign_owner_campaign_idx" ON "campaign_owners" USING btree ("campaign_id");
