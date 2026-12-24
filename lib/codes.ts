// Access codes: whoever types one in is in the city at once, without the queue, for as long as it is good. Those who pay get one (lib/pay.ts), and /admin gives them to friends for nothing.
import { randomBytes } from 'node:crypto';
import { and, desc, eq, getTableColumns, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { passes } from '../db/schema';
import { CENTS } from '../src/game/fine.js';
import { db, rows } from './db';
import { SITE } from './site';

export const KINDS = { paid: 'Πληρωμένος', friend: 'Φίλος', press: 'Δημοσιογράφος', gift: 'Δώρο', test: 'Δοκιμή' } as const;
export type Kind = keyof typeof KINDS;
/** For how long one can be given, in hours. They count from when it is first typed in. */
export const SPANS = { 24: '24 ώρες', 48: '48 ώρες', 72: '3 μέρες', 168: '1 εβδομάδα', 720: '30 μέρες', 8760: '1 χρόνος' } as const;

const SIGNS = 'AEHKMNPTXYZ34679'; // sixteen that are not taken for each other, and whose letters a Greek keyboard has as well
const LATIN: Record<string, string> = { Α: 'A', Ε: 'E', Η: 'H', Κ: 'K', Μ: 'M', Ν: 'N', Ρ: 'P', Π: 'P', Τ: 'T', Χ: 'X', Υ: 'Y', Ζ: 'Z' };
const LONG = 8; // four thousand million of them: nobody finds one by trying

export const make = () => [...randomBytes(LONG)].map((b) => SIGNS[b & 15]).join('');
export const shown = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;
/** What somebody has typed, in Greek or Latin letters, small or capital, with or without the dash. Null if it cannot be a code. */
export function read(text: string) {
  const s = [...text.normalize('NFD').toUpperCase()].map((c) => LATIN[c] || c).join('').replace(/[^A-Z0-9]/g, '');
  return s.length === LONG && [...s].every((c) => SIGNS.includes(c)) ? s : null;
}
/** Types the code in for whoever opens it. */
export const link = (code: string) => `${SITE}/?code=${shown(code)}`;

/** Whether one is of the finer kind. A web from before there were two leaves that out when somebody pays, but not how much it was. */
export const FINER = sql<boolean>`(${passes.fine} or (${passes.kind} = 'paid' and ${passes.cents} = ${CENTS}))`;

/** Makes some for nothing. name: who they are for, which only /admin shows. fine: of the finer kind, also while that is not for sale. */
export async function give({ kind, name, hours, fine = false, n = 1 }: { kind: Exclude<Kind, 'paid'>; name: string; hours: number; fine?: boolean; n?: number }) {
  const made = Array.from({ length: n }, () => ({ id: `c_${randomBytes(12).toString('hex')}`, code: make(), kind, fine, name, hours, cents: 0 }));
  await (await db()).insert(passes).values(made);
  return made.map((m) => m.code);
}
/** Takes one back, or makes the same one good again. The city looks at once: whoever drives with it loses the licence. Those that were paid for end at Stripe, together with the money. */
export async function allow(id: string, to: boolean) {
  await (await db()).update(passes).set({ refundedAt: to ? null : sql`now()` }).where(and(eq(passes.id, id), ne(passes.kind, 'paid')));
  await rows(sql`select pg_notify('city', '')`);
}
/** For good. Only one that nobody has typed in, or whose time is over: until then a browser may hold it, and the city asks us which are taken back. */
export async function drop(id: string) {
  await (await db()).delete(passes).where(and(eq(passes.id, id), ne(passes.kind, 'paid'), or(isNull(passes.until), lt(passes.until, sql`now()`))));
}

export type Code = { id: string; code: string | null; kind: Kind; fine: boolean; name: string | null; hours: number; cents: number; at: Date; until: Date | null; said: number; is: 'new' | 'good' | 'over' | 'gone' };
/** All of them, the newest first. said: answers of passengers so far. */
export async function everyCode(most = 500): Promise<Code[]> {
  const list = await (await db()).select({ ...getTableColumns(passes), fine: FINER }).from(passes).orderBy(desc(passes.createdAt), desc(passes.id)).limit(most);
  const pots = list.flatMap((p) => [`paid:${p.id}:turn`, `friend:${p.id}:turn`]);
  const used = pots.length ? await rows<{ key: string; n: number }>(sql`select key, sum(n)::int as n from usage where ${inArray(sql`key`, pots)} group by key`) : [], said = new Map(used.map((u) => [u.key.split(':')[1], u.n]));
  return list.map((p) => ({
    id: p.id, code: p.code, kind: p.kind as Kind, fine: p.fine, name: p.name, hours: p.hours, cents: p.cents, at: p.createdAt, until: p.until, said: said.get(p.id) || 0,
    is: p.refundedAt ? 'gone' : !p.until ? 'new' : +p.until > Date.now() ? 'good' : 'over',
  }));
}
