CREATE TABLE "afar" (
	"at" timestamp with time zone PRIMARY KEY NOT NULL,
	"far" smallint[] NOT NULL
);
--> statement-breakpoint
-- The minutes of before, out of the notes that are there: `trail` has a point for every 5 seconds of play, by the clock of the page, which sent it at the moment of the note.
-- The notes come from pages, so nothing in them may stop this
INSERT INTO "afar" ("at", "far")
WITH "note" AS (
	SELECT l."visit", l."created_at", (n ->> 0)::numeric AS "t", n -> 2 AS "more" FROM "logs" l, jsonb_array_elements(l."items") n WHERE n ->> 1 = 'trail' AND jsonb_typeof(n -> 2) = 'array'
), "spot" AS (
	SELECT o."visit", o."created_at", o."t" - (p ->> 0)::numeric AS "ago", least(sqrt((p ->> 1)::numeric ^ 2 + (p ->> 2)::numeric ^ 2) / 100, 999) AS "far"
	FROM "note" o, LATERAL (SELECT p FROM jsonb_array_elements(o."more") p WHERE jsonb_typeof(p -> 0) = 'number' AND jsonb_typeof(p -> 1) = 'number' AND jsonb_typeof(p -> 2) = 'number' OFFSET 0) p
), "minute" AS (
	SELECT date_trunc('minute', "created_at" - "ago"::float8 * interval '1 second') AS "at", "visit", round(avg("far"))::smallint AS "far" FROM "spot" WHERE "ago" BETWEEN -1 AND 600 GROUP BY 1, 2
)
SELECT "at", array_agg("far") FROM "minute" GROUP BY 1;
