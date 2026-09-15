ALTER TABLE "qr_scan_events" ADD COLUMN "message_id" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "language" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "utm_source" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "utm_medium" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "utm_campaign" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "utm_term" text;--> statement-breakpoint
ALTER TABLE "qr_scan_events" ADD COLUMN "utm_content" text;--> statement-breakpoint
CREATE UNIQUE INDEX "scan_message_uq" ON "qr_scan_events" USING btree ("message_id");
