LOCK TABLE "payment_sessions" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint

WITH "ranked_pending" AS (
	SELECT "id", row_number() OVER (
		PARTITION BY "workspace_id"
		ORDER BY "created_at" DESC, "id" DESC
	) AS "position"
	FROM "payment_sessions"
	WHERE "status" = 'pending'
)
UPDATE "payment_sessions" AS "session"
SET "status" = 'expired'
FROM "ranked_pending"
WHERE "session"."id" = "ranked_pending"."id"
	AND "ranked_pending"."position" > 1;--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "payment_sessions_pending_workspace_uq"
	ON "payment_sessions" USING btree ("workspace_id")
	WHERE "status" = 'pending';
