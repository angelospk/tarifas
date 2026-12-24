// Who is asking, and how much they may still ask for. Every conversation costs money, so nothing here is open to the world.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { or, sql } from 'drizzle-orm';
import { usage } from '../db/schema';
import { db, rows } from './db';
import { key, secret } from './keys';

export const today = sql`(now() at time zone 'Europe/Athens')::date`;
/** The hour in Athens when everybody gets new conversations. */
export const OPENS = 19;
/** What is counted for the limits is counted from that hour until the same hour of the next day, under the date it ends. */
export const round = sql`((now() at time zone 'Europe/Athens') - ${OPENS} * interval '1 hour')::date + 1`;

/** Whether two texts are the same, in a time that does not say how much of them is. */
export function same(one: string, other: string) {
  const a = Buffer.from(one), b = Buffer.from(other);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const sign = (what: string) => createHmac('sha256', secret()).update(what).digest('base64url');
/** «value.signature», if we signed it ourselves. */
export function signed(cookie: string | undefined, purpose: string) {
  if (!cookie || !secret()) return null;
  const i = cookie.lastIndexOf('.'), value = cookie.slice(0, i);
  return i > 0 && same(cookie.slice(i + 1), sign(purpose + value)) ? value : null;
}
export const seal = (value: string, purpose: string) => `${value}.${sign(purpose + value)}`;

export const PLAYER = 'tarifas';
export const cookie = { httpOnly: true, secure: !!process.env.VERCEL || !!process.env.SITE_URL?.startsWith('https:'), sameSite: 'lax', path: '/' } as const;

/** Only our own pages may ask. Browsers send one of these two headers and scripts cannot change them. */
export function ours(req: Request) {
  const site = req.headers.get('sec-fetch-site'), origin = req.headers.get('origin');
  if (site) return site === 'same-origin';
  return !!origin && URL.canParse(origin) && new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'));
}
/** An address nobody can read back: it changes every day and is dropped after two. */
export function where(headers: Headers) {
  const ip = (headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  return sign('ip' + new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' }) + ip).slice(0, 16);
}

/** Adds to today's counts. */
export async function count(entries: Record<string, number>) {
  const values = Object.entries(entries).filter(([, n]) => n > 0).map(([k, n]) => ({ day: today as never, key: k, n: Math.round(n) }));
  if (values.length) await (await db()).insert(usage).values(values).onConflictDoUpdate({ target: [usage.day, usage.key], set: { n: sql`${usage.n} + excluded.n` } });
}

// per day: one player, one address (a family, a café, and on mobile networks a few hundred strangers), everybody together
export const EVERYBODY = () => {
  const n = key('DAILY_ANSWERS').trim();
  return n && +n >= 0 ? +n : 5000; // 0 closes the conversations
};
/** An admin has closed the game until OPENS. For everybody else it is as if the day's conversations were used up: friends and passes go on, and it opens by itself. */
const isShut = sql`exists (select from usage where day = ${round} and key = 'shut')`;
/** Whether everybody has conversations, or only those with a pass (lib/settings.ts). */
const forAll = sql`exists (select from settings where key = 'talk' and value = 'true'::jsonb)`;
export async function shut(on: boolean) {
  await rows(on ? sql`insert into usage (day, key, n) values (${round}, 'shut', 1) on conflict (day, key) do nothing returning n` : sql`delete from usage where day = ${round} and key = 'shut' returning n`);
  await rows(sql`select pg_notify('city', '')`); // it looks at once
}
/** Whether the game is open to everybody, and if not whether an admin has closed it or the day is used up. While only those with a pass have conversations it never closes: there is nothing to use up. */
export async function gate(): Promise<'open' | 'shut' | 'used'> {
  const [r] = await rows<{ shut: boolean }>(sql`select ${isShut} as shut`);
  const why = await closed(null, null);
  return why !== 'all' ? 'open' : r.shut ? 'shut' : 'used';
}
const LIMITS = {
  turn: [150, 900, 1], ear: [250, 1500, 2], speak: [150, 900, 1.5], judge: [100, 600, 1], ride: [400, 2400, 10],
} as const;
export type Kind = keyof typeof LIMITS;
/** What a friend's key is good for in a day, in shares of one player: it may be used on two devices, but a link that got around must not cost much. */
const FRIEND = 2;
export const FRIENDLY = LIMITS.turn[0] * FRIEND;
/** Where the answers of one pass are counted. day: when it was made. free: nobody paid for it. It lets them in just the same, but it may be good for a year, so its conversations are counted by the day. days: what it is good for, see PAYER; left out: that. */
export type Pot = { id: string; day: string; free: boolean; days?: number };
/** Somebody with a pass, or with several (lib/hours.ts). id, code: of the one that stands for all of them. until: when the last of them is over. fine: until when they have the extras of the finer one, or 0. free: nobody paid for any of them. pots: one for each, in the order in which they are good. at: when the books said so. */
export type Paid = { id: string; code: string | null; until: number; fine?: number; free: boolean; pots: Pot[]; at: number };
/** What a pass is good for, in shares of one player for a day, unless it was sold with fewer (lib/passes.ts): one that was paid for altogether, a free one every day.
    1500 answers are twelve hours of talking without a break. It is for a program that talks, or a pass that is passed around. */
const PAYER = 10;
export const PAYING = LIMITS.turn[0] * PAYER;
/** How many answers that many shares are. */
export const answers = (days: number) => LIMITS.turn[0] * days;

/** Where the next answer is counted, and under which day: in the first of their passes that has some left, or else the last. */
async function purse(paid: Paid, kind: Kind) {
  const all = paid.pots.map((p) => ({ key: `${p.free ? 'friend' : 'paid'}:${p.id}:${kind}`, day: p.free ? round : sql`${p.day}::date`, most: LIMITS[kind][0] * (p.days ?? PAYER) }));
  if (all.length < 2) return all[0];
  const full = await rows<{ key: string }>(sql`select key from usage where ${or(...all.map((p) => sql`(day = ${p.day} and key = ${p.key} and n >= ${p.most}::int)`))}`);
  return all.find((p) => !full.some((f) => f.key === p.key)) || all.at(-1)!;
}

/** Counts one more, and says who has had enough: this player, or everybody. Or 'off': it is not for them now. What is refused is not counted, or one player could use up everybody's day.
    own: with keys of their own they may go on for ten times as long, and take nothing from the others.
    friend: the id of a friend's key. It has a share of its own, and what everybody else has used up does not matter. paid: the same goes for a pass. */
export async function limited(kind: Kind, player: string, headers: Headers, { own = false, friend = null, paid = null }: { own?: boolean; friend?: string | null; paid?: Paid | null }): Promise<'you' | 'all' | 'off' | null> {
  const [one, address, share] = LIMITS[kind].map((n) => (own ? n * 10 : paid ? n * PAYER : n)), what = own ? `own-${kind}` : paid ? `paid-${kind}` : kind;
  const each = paid && !own ? 2e9 : one; // their passes have limits of their own: whoever has used one up and pays again goes on at once
  let pot = `all:${what}`, all = own ? 2e9 : Math.ceil(share * EVERYBODY()), when = round;
  if (paid && !own) ({ key: pot, day: when, most: all } = await purse(paid, kind)); // for as long as it is good, also past the hour when the others get new ones
  else if (friend) (pot = `friend:${friend}:${kind}`), (all = one * FRIEND);
  const add = (k: string, max: number, after = sql`true`, day = round) => sql`insert into usage (day, key, n) select ${day}, ${k}, 1 where ${max}::int > 0 and ${after} on conflict (day, key) do update set n = usage.n + 1 where usage.n < ${max}::int returning 1`;
  const theirs = own || friend || paid || kind === 'ride'; // not a conversation of those that everybody shares. A ride is written down for all
  const [r] = await rows<{ you: number; all: number; on: boolean }>(sql`
    with a as (${add(`player:${player}:${what}`, each, theirs ? undefined : forAll)}), b as (${add(`ip:${where(headers)}:${what}`, address, sql`exists (select from a)`)}), c as (${add(pot, all, pot === 'all:turn' ? sql`exists (select from b) and not ${isShut}` : sql`exists (select from b)`, when)})
    select (select count(*) from b)::int as you, (select count(*) from c)::int as all, ${forAll} as on`);
  if (!theirs && !r.on) return 'off';
  if (!r.you) return 'you';
  if (r.all) return null;
  if (paid && !own && (await purse(paid, kind)).key !== pot) return limited(kind, player, headers, { paid }); // somebody took the last one of that pass in the same moment, and there is another
  return friend || paid ? 'you' : 'all';
}
/** An account of ours has nothing left. Nobody asks it again for a while, and then somebody finds out whether it has been filled. */
const REST = 10; // minutes
let dryAt = 0;
export const dry = () => Date.now() - dryAt < REST * 60e3;
export async function ranDry(account: 'claude' | 'voice') {
  dryAt = Date.now();
  await rows(sql`insert into usage (day, key, n) values (${today}, ${'dry:' + account}, ${Math.floor(dryAt / 60e3)}) on conflict (day, key) do update set n = excluded.n returning n`);
}
/** Why this player cannot talk now, if that is so, without counting: they or everybody together have used up the day, an account of ours is empty, or it is only for those with a pass. friend, paid: as in limited(). */
export async function closed(player: string | null, friend: string | null, paid: Paid | null = null): Promise<'all' | 'you' | 'dry' | 'off' | null> {
  const pot = paid && (await purse(paid, 'turn'));
  const [r] = await rows<{ on: boolean; shut: boolean; used: number | null; one: number | null; key: number | null; pass: number | null; dry: number | null }>(sql`
    select ${forAll} as on, ${isShut} as shut, (select n from usage where day = ${round} and key = 'all:turn') as used, (select n from usage where day = ${round} and key = ${`player:${player}:turn`}) as one,
           (select n from usage where day = ${pot ? pot.day : sql`null`} and key = ${pot && pot.key}) as pass,
           (select n from usage where day = ${round} and key = ${`friend:${friend}:turn`}) as key, (select max(n) from usage where day >= ${today} - 1 and key like 'dry:%') as dry`);
  if (pot) return (r.pass || 0) >= pot.most ? 'you' : empty(r.dry);
  if (!friend && !r.on) return empty(r.dry) || 'off';
  if (!friend && (r.shut || (r.used || 0) >= EVERYBODY())) return 'all';
  if ((r.one || 0) >= LIMITS.turn[0] || (r.key || 0) >= FRIENDLY) return 'you';
  return empty(r.dry);
}
const empty = (since: number | null) => (Date.now() / 60e3 - (since || 0) < REST ? 'dry' : null);
/** Seconds until everybody gets new conversations. Null if they never open: the limit is 0, which does not count for friends. */
export async function wait(friend: string | null) {
  if (!friend && !EVERYBODY()) return null;
  const [r] = await rows<{ secs: number }>(sql`select ceil(extract(epoch from (${round} + ${OPENS} * interval '1 hour') at time zone 'Europe/Athens' - now()))::int as secs`);
  return r.secs;
}
/** Too much from one address in a day to be people: shifts, new players on their way to the city, letters of notes, visits to the till, and programs that want to be let into /admin or register for it (lib/connect.ts). */
const CROWD = { start: 3000, join: 3000, log: 8e6, keys: 60, pay: 3000, connect: 200, register: 30 };
export async function crowded(headers: Headers, what: keyof typeof CROWD = 'start', n = 1) {
  const [r] = await rows<{ n: number }>(sql`insert into usage (day, key, n) values (${today}, ${`ip:${where(headers)}:${what}`}, ${n}) on conflict (day, key) do update set n = usage.n + excluded.n returning n`);
  return r.n > CROWD[what];
}
/** Drops what was only counted for the limits. */
export const sweep = () => rows(sql`delete from usage where day < ${today} - 2 and (key like 'player:%' or key like 'ip:%' or key like 'login:%')`).then(() => {}, () => {});
