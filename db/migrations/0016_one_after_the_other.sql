-- From now on the passes of one player stand one after the other, and each has only its own hours (lib/hours.ts). Codes that were typed in while another pass was still good ran side by side with it: they get what is left of their own hours.
-- For nobody does everything end sooner than it did, nor the extras of the finer one. Whoever has more than that by now, because something that stood before it has gone elsewhere, keeps it as it is.
DO $$ BEGIN
LOCK TABLE passes IN SHARE ROW EXCLUSIVE MODE; -- the version before is still at work, and somebody may be paying
WITH good AS (
  SELECT id, player_id, until, created_at, kind = 'paid' AS paid, fine OR (kind = 'paid' AND cents = 550) AS finer, until - hours * interval '1 hour' AS typed,
    least(extract(epoch FROM until - now()), hours * 3600) AS mine
  FROM passes WHERE player_id IS NOT NULL AND refunded_at IS NULL AND until > now()
), own AS (
  -- a finer one that was bought after a code had been typed in made that code wait, and wrote its own hours on top of those of the code
  SELECT g.id, g.player_id, g.until, g.finer, g.paid OR g.finer AS first, CASE WHEN g.paid THEN g.created_at ELSE g.typed END AS came,
    CASE WHEN g.paid THEN g.mine ELSE greatest(0, least(g.mine, extract(epoch FROM g.until - now()) - coalesce((
      SELECT sum(f.mine) FROM good f WHERE f.player_id = g.player_id AND f.paid AND f.finer AND f.created_at > g.typed AND f.until < g.until), 0))) END AS mine
  FROM good g
), laid AS (
  SELECT id, player_id, until, finer, now() + sum(mine) OVER (PARTITION BY player_id ORDER BY first DESC, came, id) * interval '1 second' AS ends FROM own
), fit AS (
  SELECT player_id FROM laid GROUP BY player_id
  HAVING max(ends) > max(until) - interval '1 second' AND coalesce(max(ends) FILTER (WHERE finer) > max(until) FILTER (WHERE finer) - interval '1 second', true)
)
UPDATE passes p SET until = laid.ends FROM laid JOIN fit USING (player_id) WHERE p.id = laid.id AND abs(extract(epoch FROM laid.ends - laid.until)) > 1;
END $$;
