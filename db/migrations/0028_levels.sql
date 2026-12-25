-- Those of before, out of the notes that are there: `thin` says when there was less in the picture and to what level, and `trail` has a point for every 5 seconds of play.
-- The notes come from pages, so nothing in them may stop this. They are read before `sessions` is changed: from then on every shift waits until all of this is done
CREATE TEMPORARY TABLE "thinned" ON COMMIT DROP AS WITH "note" AS (
	SELECT l."visit", (n ->> 0)::numeric AS "t", n ->> 1 AS "what", n -> 2 AS "more" FROM "logs" l, jsonb_array_elements(l."items") n WHERE n ->> 1 IN ('thin', 'trail')
), "thin" AS (
	SELECT "visit", "t", "more" ->> 'to' AS "level", lead("t") OVER (PARTITION BY "visit" ORDER BY "t") AS "end" FROM "note" WHERE "what" = 'thin' AND "more" ->> 'to' IN ('medium', 'low', 'light', 'least')
), "spot" AS (
	SELECT o."visit", CASE WHEN jsonb_typeof(p -> 0) = 'number' THEN (p ->> 0)::numeric END AS "t"
	FROM "note" o, jsonb_array_elements(CASE WHEN jsonb_typeof(o."more") = 'array' THEN o."more" ELSE '[]' END) p WHERE o."what" = 'trail' AND o."visit" IN (SELECT "visit" FROM "thin")
), "spent" AS (
	SELECT h."visit", h."level", count(*)::int * 5 AS "secs" FROM "thin" h JOIN "spot" s ON s."visit" = h."visit" AND s."t" >= h."t" AND (h."end" IS NULL OR s."t" < h."end") GROUP BY 1, 2
)
SELECT "visit", jsonb_object_agg("level", "secs") AS "thinned" FROM "spent" GROUP BY 1;
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "thinned" jsonb;
--> statement-breakpoint
UPDATE "sessions" SET "thinned" = a."thinned" FROM "thinned" a WHERE "sessions"."visit" = a."visit";
