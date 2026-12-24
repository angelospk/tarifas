// Keeps the drivers' wireless bearable, while an admin has this switched on (moderate in lib/settings.ts). Whatever somebody has said is written down, Jev says whether it could be anything, and if so Claude decides whether it is a strike.
// Swear words are none: it is about attacks on others, hatred and extreme obscenity (lib/talk/referee.ts). The third strike in a week takes them off the air for a week. The city server runs this (server/index.ts), and /admin/wireless shows it.
// No sound is ever kept. The words are deleted after 48 hours, whether this is on or not, and they are in no copy of the database (deploy/backup.sh).
import { sql } from 'drizzle-orm';
import { RATE, decode } from '../src/game/adpcm.js';
import { rows } from './db';
import { settle, settled } from './settings';
import type { Heard, Ruling } from './talk/referee';
import type { Services } from './talk/services';
import { why } from './why';

export const STRIKES = 3; // so many ...
export const SPAN = 7; // ... in so many days ...
export const OFF = 7; // ... and they are off the air for so many
export const KEEP = 48; // hours that the words are kept
export const DOUBT = 0.15; // of Jev, from 0 to 1: from here on Claude is asked
const SAME = 60_000; // milliseconds after a strike in which the next one is still the same outburst: they have hardly read the warning
const TALK = 180_000, LINES = 6; // how far back Claude is told what others said, and how much of it
const LATE = 120_000; // when something was wrong for a while: a warning that comes later than this is about nothing any more
const LEAST = 0.4; // seconds: a slip of the finger

export type Kind = Exclude<Ruling['verdict'], 'none'>;
/** What somebody has just said, as it came from their page: a tenth of a second in each piece. */
export type Spoken = { id: string; licence: number; at: number; pieces: Uint8Array[] };
export type Strike = { n: number; of: number; days: number; kind: Kind };
type Outside = { ears: Pick<Services, 'words' | 'doubt' | 'referee'>; told: (id: string, s: Strike) => void; now?: () => number };

/** As a file that anybody can read. */
export function wav(pieces: Uint8Array[]) {
  const sound = pieces.filter((p) => p.length > 4).map((p) => decode(p) as Float32Array), n = sound.reduce((sum, s) => sum + s.length, 0), out = new Uint8Array(44 + n * 2), v = new DataView(out.buffer);
  const word = (at: number, text: string) => [...text].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'), v.setUint32(4, 36 + n * 2, true), word(8, 'WAVEfmt '), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true), v.setUint32(28, RATE * 2, true), v.setUint16(32, 2, true), v.setUint16(34, 16, true), word(36, 'data'), v.setUint32(40, n * 2, true);
  let at = 44;
  for (const s of sound) for (const x of s) v.setInt16(at, Math.round(x * 32767), true), (at += 2);
  return { file: out, secs: n / RATE };
}

/** Whether something is a strike. Without Jev Claude hears all of it. */
export async function judge(ears: Outside['ears'], said: Heard, before: Heard[]): Promise<Ruling> {
  const doubt = await ears.doubt(said.text).catch((e) => console.warn('[wireless] Jev:', why(e).slice(0, 40))); // no more of it: it could have the words in it
  return doubt && Math.max(...Object.values(doubt)) < DOUBT ? { verdict: 'none', why: '' } : ears.referee(said, before);
}

/** Listens, one after the other as they spoke. */
export class Moderator {
  private before: (Heard & { at: number })[] = [];
  private turn: Promise<void> = Promise.resolve();
  constructor(private o: Outside) {}
  heard(s: Spoken) {
    const { file, secs } = wav(s.pieces);
    if (secs < LEAST) return this.turn;
    const words = this.o.ears.words(file, secs).then((text) => ({ text, trouble: null }), (e) => ({ text: '', trouble: why(e) })); // several at once, but judged in their order
    return (this.turn = this.turn.then(async () => this.weigh(s, secs, await words)).catch((e) => console.warn('[wireless]', why(e))));
  }
  private async weigh({ id, licence, at }: Spoken, secs: number, { text, trouble }: { text: string; trouble: string | null }) {
    if (!text && !trouble) return; // only noise
    const now = this.o.now?.() ?? Date.now(), before = this.before.filter((b) => at - b.at < TALK).slice(-LINES);
    let r: Ruling = { verdict: 'none', why: '' };
    if (text) this.before = [...before, { licence, text, at }];
    if (text && now - at > LATE) trouble = 'Άργησε, και δεν ελέγχθηκε.';
    else if (text) r = await judge(this.o.ears, { licence, text }, before).catch((e) => ((trouble = why(e)), r));
    const kind = r.verdict === 'none' ? null : r.verdict, had = kind ? await strikes(id) : [], counts = !had.length || at - had[0] > SAME;
    const [kept] = await rows(sql`
      insert into talks (player_id, licence, at, secs, text, strike, why, counts, trouble) select id, ${licence}::int, ${new Date(at).toISOString()}::timestamptz, ${secs}::real, ${text}, ${kind}, ${kind ? r.why : ''}, ${counts}, ${trouble}
      from players where id = ${id} returning id`); // whoever has had everything about them deleted is not there any more
    if (!kept || !kind || !counts) return;
    const n = had.length + 1;
    if (n >= STRIKES) await quieten(id, now + OFF * 86400e3);
    this.o.told(id, { n, of: STRIKES, days: OFF, kind });
  }
}

/** When the strikes were that still count for somebody, the last one first. */
const strikes = async (player: string) => (await rows<{ at: number }>(sql`select (extract(epoch from at) * 1000)::float8 as at from talks where player_id = ${player} and strike is not null and counts and at > now() - make_interval(days => ${SPAN}) order by at desc`)).map((r) => r.at);

/** Off the air until then, or longer if they were already, or with 0 back on it. */
export async function quieten(who: string, until: number) {
  const now = Date.now(), { [who]: was = 0, ...others } = Object.fromEntries(Object.entries((await settled()).quiet).filter(([, t]) => t > now));
  await settle({ quiet: until ? { ...others, [who]: Math.max(until, was) } : others });
}
/** An admin lets them speak again: they start anew. */
export async function pardon(who: string) {
  await rows(sql`update talks set counts = false where player_id = ${who} and strike is not null and counts returning id`);
  await quieten(who, 0);
}
/** An admin takes one strike back, and if it was one of the three also what came of them. False: there is none, or it does not count anyway. */
export async function forgive(strike: string) {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(strike)) return false;
  const [r] = await rows<{ player: string }>(sql`update talks set counts = false where id = ${strike} and strike is not null and counts returning player_id as player`);
  if (r && (await strikes(r.player)).length === STRIKES - 1) await quieten(r.player, 0);
  return !!r;
}

/** Deletes what is old. */
export async function prune() {
  const old = sql`at < now() - make_interval(hours => ${KEEP})`;
  await rows(sql`delete from talks where ${old} and (strike is null or at < now() - make_interval(days => ${SPAN})) returning id`);
  await rows(sql`update talks set text = '', why = '', trouble = null where ${old} and (text <> '' or why <> '' or trouble is not null) returning id`);
}

export type Talk = { id: string; player: string; licence: number; at: number; secs: number; text: string; strike: Kind | null; why: string; counts: boolean; trouble: string | null };
const PAGE = 100;
const talk = sql`t.id, t.player_id as player, t.licence, (extract(epoch from t.at) * 1000)::float8 as at, t.secs, t.strike, t.counts`, fresh = sql`t.at > now() - make_interval(hours => ${KEEP})`;
/** For /admin/wireless. talks: of the last 48 hours, the latest first, of everybody or of one. strikes: all that count or did, without the words once those are gone. off: who may not speak now. */
export async function wireless({ page = 0, player }: { page?: number; player?: string } = {}) {
  const [list, bad, { quiet, radio, moderate }] = await Promise.all([
    rows<Talk>(sql`select ${talk}, t.text, t.why, t.trouble from talks t where ${fresh} ${player ? sql`and t.player_id = ${player}` : sql``} order by t.at desc, t.id limit ${PAGE + 1} offset ${page * PAGE}`),
    rows<Talk>(sql`select ${talk}, case when ${fresh} then t.text else '' end as text, case when ${fresh} then t.why else '' end as why, null as trouble from talks t where t.strike is not null and t.at > now() - make_interval(days => ${SPAN}) order by t.at desc limit 200`),
    settled(),
  ]), now = Date.now();
  const off = Object.entries(quiet).filter(([, until]) => until > now).map(([who, until]) => ({ player: who, until, licence: bad.find((t) => t.player === who)?.licence ?? null, strikes: bad.filter((t) => t.player === who && t.counts).length }));
  return { on: !!radio && moderate, radio: !!radio, moderate, talks: list.slice(0, PAGE), further: list.length > PAGE, strikes: bad, off };
}
