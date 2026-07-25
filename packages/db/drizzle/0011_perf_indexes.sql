-- qr_destinations chỉ có PRIMARY KEY -> mọi lookup destination là seq scan
-- (redirect warm khi KV miss, cache put sau update, header search join).
-- Unique an toàn: đúng 1 row is_current / QR (verify: 0 dupe trước khi tạo).
CREATE UNIQUE INDEX IF NOT EXISTS "qr_dest_current_idx" ON "qr_destinations" USING btree ("qr_id") WHERE is_current;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qr_dest_qr_idx" ON "qr_destinations" USING btree ("qr_id");--> statement-breakpoint

-- scan_qr_time_idx phủ (qr_id, scanned_at) nhưng mọi query analytics còn lọc
-- is_bot = false -> phải vào heap từng row để check. Partial index loại row bot.
CREATE INDEX IF NOT EXISTS "scan_qr_time_human_idx" ON "qr_scan_events" USING btree ("qr_id","scanned_at") WHERE is_bot = false;
