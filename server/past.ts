// What the ETA learns from, and how good it was (server/eta.ts).
import { inArray, sql } from 'drizzle-orm';
import { afar, crowd, passes, waits } from '../db/schema';
import { db, rows } from '../lib/db';
import { hold } from '../lib/hours';
import type { Bought, Word } from './city';
import type { Eta } from './eta';

/** How long the shifts of the last thirty days were, in minutes. Those that may still go on are left out. */
export async function shifts() {
  const l = await rows<{ m: number }>(sql`
    select (extract(epoch from seen_at - started_at) / 60)::float as m from sessions
    where started_at > now() - interval '30 days' and seen_at < now() - interval '5 minutes' order by started_at desc limit 5000`);
  return l.map((r) => r.m);
}
/** The payments whose money went back while they were still good (lib/pay.ts). */
export async function returned() {
  return (await rows<{ id: string }>(sql`select id from passes where refunded_at is not null and until > now()`)).map((r) => r.id);
}
/** What has become of the passes of these people, by what we have for each of them. Of one that is not in these books it says nothing. */
export async function books(people: Map<string, Bought>) {
  const all = new Map<string, Word>(), has = await hold([...people.keys()]), rest = [...people].filter(([id]) => !has.has(id));
  for (const [id, p] of has) all.set(id, { was: people.get(id)!, now: { until: p.until, which: p.id, ...(p.fine && { fine: p.fine }), at: p.at } });
  if (!rest.length) return all;
  const theirs = new Map((await (await db()).select().from(passes).where(inArray(passes.id, rest.map(([, was]) => was.which)))).map((p) => [p.id, p]));
  for (const [id, was] of rest) {
    const p = theirs.get(was.which);
    if (p) all.set(id, { was, now: p.refundedAt ? 'refund' : p.playerId === id ? 'over' : 'elsewhere' });
  }
  return all;
}
/** Somebody's turn has come. */
export async function remember(place: number, [from, to]: Eta, minutes: number) {
  await (await db()).insert(waits).values({ place, from, to, minutes });
}
/** How many are here this minute. While one city takes over from another both may say so: the last word counts. */
export async function count(now: { free: number; paid: number; waiting: number }) {
  await (await db()).insert(crowd).values({ at: sql`date_trunc('minute', now())`, ...now }).onConflictDoUpdate({ target: crowd.at, set: now });
}
/** And how far from Syntagma each of them is, in metres. A minute without anybody is not noted. */
export async function spread(metres: number[]) {
  const far = metres.map((m) => Math.min(Math.round(m / 100), 999));
  if (far.length) await (await db()).insert(afar).values({ at: sql`date_trunc('minute', now())`, far }).onConflictDoUpdate({ target: afar.at, set: { far } });
}
