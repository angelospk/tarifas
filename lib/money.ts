// What came in and what it cost, day by day, for /admin. Days are Athens days, amounts are euros. Nothing here is from the books of a bank: it follows from what was sold and used, and from the prices below and in lib/talk/prices.ts.
import { sql } from 'drizzle-orm';
import { rows } from './db';
import { today } from './guard';
import { LAST24, period } from './period';
import { PRICE } from './talk/prices';

const VOICE = 40; // dollars per million letters, for eleven_v4_turbo
/** Dollars for an hour of listening: on a phone every answer is written down twice, by scribe_v3_live and by scribe_v3, while desktop hold-to-talk is transcribed once and falls back through /talk/hear when its browser is slow or blocked. How long somebody spoke is only in the notes, so it follows from what they said: 14 letters for a second with the key down, measured on 24 December 2026. */
const EAR = 0.22 + 0.2 + 2 * 0.05, PACE = 14;
/** And for an hour of the drivers' wireless, written down once by scribe_v3, also with words to look out for, while it is being checked (lib/moderate.ts). */
const AIR = 0.2 + 0.05;
/** Dollars a month for the machine that everything runs on, and for the bucket at DigitalOcean Spaces with the nightly copies of its database (deploy/backup.sh): one price for up to 250 GB. The machine was made larger twice, the newest price first: 8 processors and 16 GB, before that 4 and 8. */
export const SERVER = [{ month: 128, since: '2026-12-27' }, { month: 64, since: '2026-12-26' }, { month: 32, since: '' }], COPIES = { month: 5, since: '2026-12-25' };
/** And for the plan at Resend, which carries our letters (lib/letters.ts). Until then it was the free one. */
export const EMAILS = { month: 20, since: '2026-12-28' };
/** And for the plan at ElevenLabs. Its credits come to about the same as VOICE and EAR, so it is not added to what was used: it is the least that a day costs, because credits that nobody uses are paid for too. */
export const PLAN = { month: 100, since: '2026-12-25' };
/** And for our own subscription to Claude. What the passengers say goes over the API and is paid for apart, so this comes on top of what was used. */
export const MAKING = { month: 200, since: '2026-12-28' };
/** Dollars for one euro. The European Central Bank had 1.0695 on 24 December 2026. */
export const RATE = 1.07;
/** Of every payment: the VAT that is in the price, which Stripe pays for us (that of Greece: hardly anybody buys from elsewhere), and what Stripe keeps, 1.5% for the card and 3.5% for being the seller (lib/pay.ts). */
export const VAT = 0.24, FEE = { each: 0.25, part: 0.05 };

/** What is left of a payment, in euros, after the VAT in it and what Stripe keeps. */
export const kept = (cents: number) => cents / 100 / (1 + VAT) - FEE.each - (cents / 100) * FEE.part;

/** The letters that drivers said, by day, to go with the counts in `usage`. */
export const heard = sql`select (created_at at time zone 'Europe/Athens')::date as day, 'said:letters' as key, sum(length(text))::int as n from answers where not typed group by 1`;
/** What Claude and ElevenLabs took, in dollars. used: the counts of a day, by key. */
export const spent = (used: Record<string, number>) => ({
  claude: Object.entries(PRICE).reduce((sum, [what, price]) => sum + ((used['used:' + what] || 0) * price) / 1e6, 0),
  voice: ((used['used:voice-letters'] || 0) * VOICE) / 1e6 + ((used['said:letters'] || 0) / PACE / 3600) * EAR + ((used['used:air-ms'] || 0) / 3600e3) * AIR,
});

/** Over how many days, today included, the price of an answer is taken. */
export const LATELY = 7;
/** What one answer of a passenger costs, in euros: all that Claude and ElevenLabs took in the last days, at the prices above, by the answers of those days. The questions from the news and the wireless between drivers are in it as well: nobody counts them apart, and they are little. Null: nobody has been answered in those days. */
export async function answer(): Promise<number | null> {
  const used = await rows<{ key: string; n: number }>(sql`
    select key, sum(n)::float8 as n from (select day, key, n from usage where key like 'used:%' union all ${heard} union all select (created_at at time zone 'Europe/Athens')::date, 'said', count(*)::int from answers group by 1) u
    where day > ${today} - ${LATELY}::int group by key`);
  const u = Object.fromEntries(used.map((r) => [r.key, r.n])), { claude, voice } = spent(u);
  return u.said ? (claude + voice) / RATE / u.said : null;
}

/** A day's part of what is paid by the month, in euros. */
const part = (month: number) => (month * 12) / 365 / RATE;
/** What the machine, the copies and the letters cost on a day, in euros. */
export const machine = (day: string) => part(SERVER.find((s) => day >= s.since)!.month + [COPIES, EMAILS].reduce((sum, { month, since }) => sum + (day >= since ? month : 0), 0));
/** What our subscription to Claude costs on a day, in euros, whatever was used. */
export const subscribed = (day: string) => (day >= MAKING.since ? part(MAKING.month) : 0);
/** What ElevenLabs costs on a day, in euros. dollars: what was used. */
export const voiced = (day: string, dollars: number) => Math.max(dollars / RATE, day >= PLAN.since ? part(PLAN.month) : 0);

/** paid: what players paid, without what went back to them. claude: what was used, and our subscription. voice: ElevenLabs, for speaking and for listening, at least the plan's part of the day. server: with the copies and the letters. */
export type Day = { day: string; sold: number; paid: number; vat: number; stripe: number; claude: number; voice: number; server: number; profit: number };
/** The days one by one, or for 1 the last 24 hours by the hour (lib/period.ts). since: the first day of which we know anything. Those before it cost nothing here, but only because nobody has counted. */
export async function money(days: number): Promise<{ list: Day[]; since: string | null }> {
  if (days === LAST24) return hours();
  const [sales, used, since] = await Promise.all([
    rows<{ day: string; sold: number; cents: number }>(sql`
      select to_char(d, 'YYYY-MM-DD') as day, count(p.id)::int as sold, coalesce(sum(p.cents), 0)::int as cents from generate_series(${today} - ${days - 1}::int, ${today}, interval '1 day') d
      left join passes p on p.kind = 'paid' and p.refunded_at is null and (p.created_at at time zone 'Europe/Athens')::date = d::date group by d order by d`),
    took(days), first(),
  ]);
  return {
    since,
    list: sales.map(({ day, sold, cents }) => {
      const dollars = used(day), known = since && day >= since;
      return left(day, sold, cents, { claude: dollars.claude / RATE + (known ? subscribed(day) : 0), voice: known ? voiced(day, dollars.voice) : dollars.voice / RATE, server: known ? machine(day) : 0 });
    }),
  };
}
/** What was used on each of the last days, in dollars. */
async function took(days: number) {
  const by = Map.groupBy(await rows<{ day: string; key: string; n: number }>(sql`select to_char(day, 'YYYY-MM-DD') as day, key, n from (select day, key, n from usage where key like 'used:%' union all ${heard}) u where day > ${today} - ${days}::int`), (u) => u.day);
  return (day: string) => spent(Object.fromEntries((by.get(day) || []).map((u) => [u.key, u.n])));
}
const first = async () => (await rows<{ since: string | null }>(sql`
  select to_char(least((select min(day) from usage where key like 'used:%'), (select min((created_at at time zone 'Europe/Athens')::date) from passes where kind = 'paid')), 'YYYY-MM-DD') as since`))[0].since;
/** What is left of the payments of a day or an hour. */
function left(day: string, sold: number, cents: number, costs: Pick<Day, 'claude' | 'voice' | 'server'>): Day {
  const paid = cents / 100, vat = paid - paid / (1 + VAT), stripe = sold * FEE.each + paid * FEE.part;
  return { day, sold, paid, vat, stripe, ...costs, profit: paid - vat - stripe - costs.claude - costs.voice - costs.server };
}
/** The last 24 hours. What was used is only counted by the day, so each of the two days is spread over its hours as its answers were, or evenly while it has none. The machine, the plan and the subscription cost as much as on a whole day. */
async function hours(): Promise<{ list: Day[]; since: string | null }> {
  const { each, inside, name, of, start } = period(LAST24), date = (t: string) => sql.raw(`(${t} at time zone 'Europe/Athens')::date`), midnight = sql`(${date('g.at')}::timestamp at time zone 'Europe/Athens')`;
  const [list, used, since] = await Promise.all([
    rows<{ day: string; sold: number; cents: number; long: number; part: number }>(sql`
      with p as (select ${of('created_at')} as at, count(*)::int as sold, sum(cents)::int as cents from passes where kind = 'paid' and refunded_at is null and ${inside('created_at')} group by 1),
           a as (select ${of('created_at')} as at, count(*)::float8 as n from answers where ${inside('created_at')} group by 1),
           d as (select ${date('created_at')} as day, count(*)::float8 as n from answers where created_at >= ((${today} - 1)::timestamp at time zone 'Europe/Athens') group by 1),
           h as (select g.at, ${date('g.at')} as day, extract(epoch from least(g.at + interval '1 hour', now()) - greatest(g.at, ${start}))::float8 / 3600 as long, extract(epoch from least(${midnight} + interval '1 day', now()) - ${midnight})::float8 / 3600 as whole from ${each} g)
      select ${name('h.at')} as day, coalesce(p.sold, 0)::int as sold, coalesce(p.cents, 0)::int as cents, h.long, case when d.n > 0 then coalesce(a.n, 0) / d.n else h.long / greatest(h.whole, 0.001) end as part
      from h left join p on p.at = h.at left join a on a.at = h.at left join d on d.day = h.day order by h.at`),
    took(2), first(),
  ]);
  const spread = list.map((h) => { const all = used(h.day.slice(0, 10)); return { ...h, claude: all.claude * h.part, voice: all.voice * h.part }; });
  const voice = spread.reduce((sum, h) => sum + h.voice, 0), day = list.at(-1)!.day.slice(0, 10), all = since && day >= since ? voiced(day, voice) : voice / RATE;
  const fixed = (h: { day: string; long: number }, cost: (day: string) => number) => (since && h.day >= since ? (cost(h.day.slice(0, 10)) * h.long) / 24 : 0);
  return { since, list: spread.map((h) => left(h.day, h.sold, h.cents, { claude: h.claude / RATE + fixed(h, subscribed), voice: voice > 0 ? (h.voice / voice) * all : (h.long / 24) * all, server: fixed(h, machine) })) };
}
/** All of them together. */
export const total = (list: Day[]) => list.reduce((a, b) => (Object.fromEntries(Object.entries(a).map(([k, v]) => [k, k === 'day' ? '' : +v + +b[k as keyof Day]])) as Day), { day: '', sold: 0, paid: 0, vat: 0, stripe: 0, claude: 0, voice: 0, server: 0, profit: 0 });
