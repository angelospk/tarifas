'use server';
import { randomBytes } from 'node:crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { friends, prompts, rides } from '@/db/schema';
import { KINDS, SPANS, allow as allowPass, drop as dropPass, give, shown } from '@/lib/codes';
import { requireAdmin, signIn, signOut } from '@/lib/admin';
import { divide, hangUp, light, takeDown } from '@/lib/ads';
import { broadcast, putOut } from '@/lib/city';
import { db } from '@/lib/db';
import { count, shut } from '@/lib/guard';
import { generate } from '@/lib/generate';
import { refresh } from '@/lib/news';
import { voiced } from '@/lib/prompts';
import { drop as dropAd, keep, turnOn } from '@/lib/radio';
import { MOST, settle, settled } from '@/lib/settings';
import { MOMENTS } from '@/src/game/moments.js';
import { EVERY, LIMIT as HEAVY } from '@/src/game/onair.js';
import { LIMIT, MOST as PANELS } from '@/src/world/posters.js';

export type Told = { ok?: string; error?: string } | null;
const text = (f: FormData, name: string, max = 300) => String(f.get(name) || '').replace(/\s+/g, ' ').trim().slice(0, max);
const id = (kind = 'q') => kind + randomBytes(6).toString('hex');

export async function enter(_: string | null, f: FormData) {
  const error = await signIn(String(f.get('password') || '').slice(0, 200));
  if (error) return error;
  redirect('/admin');
}
export async function leave() {
  await signOut();
  redirect('/admin/login');
}

function read(f: FormData) {
  const tourist = f.get('tourist') === 'on', moment = text(f, 'moment');
  return { el: text(f, 'el'), en: text(f, 'en'), startEl: text(f, 'startEl'), startEn: text(f, 'startEn'), moment: Object.hasOwn(MOMENTS, moment) ? moment : 'any', old: f.get('old') === 'on', tourist };
}
const missing = (q: ReturnType<typeof read>) => (!q.el ? 'Γράψτε την ερώτηση στα ελληνικά.' : q.tourist && !q.en ? 'Ο τουρίστας μιλάει αγγλικά: γράψτε την ερώτηση και στα αγγλικά.' : null);

export async function add(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const q = read(f), error = missing(q);
  if (error) return { error };
  await (await db()).insert(prompts).values({ id: id(), ...q, source: 'own', status: 'on' });
  after(() => voiced());
  revalidatePath('/admin/questions');
  return { ok: 'Μπήκε στο παιχνίδι.' };
}
export async function change(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const q = read(f), error = missing(q);
  if (error) return { error };
  await (await db()).update(prompts).set({ ...q, updatedAt: sql`now()` }).where(eq(prompts.id, text(f, 'id')));
  after(() => voiced());
  revalidatePath('/admin/questions');
  return { ok: 'Αποθηκεύτηκε.' };
}
export async function turn(f: FormData) {
  await requireAdmin();
  const to = text(f, 'to');
  if (to === 'on' || to === 'off') await (await db()).update(prompts).set({ status: to, updatedAt: sql`now()` }).where(eq(prompts.id, text(f, 'id')));
  after(() => voiced());
  revalidatePath('/admin/questions');
  revalidatePath('/admin/news');
}
/** Reads the headlines now, without waiting for the three hours to pass. */
export async function headlines(_: Told, _f: FormData): Promise<Told> {
  await requireAdmin();
  const s = await refresh({ force: true });
  after(() => voiced());
  revalidatePath('/admin/news');
  return !s ? { error: 'Γράφονται ήδη. Ξαναδείτε τη σελίδα σε ένα λεπτό.' } : s.error ? { error: `Δεν βγήκαν καινούργιες, και έμειναν οι προηγούμενες. (${s.error})` } : { ok: 'Έτοιμες, και μπήκαν στο παιχνίδι.' };
}
/** The ones the game came with can only be switched off: the next update would bring them back. */
export async function drop(f: FormData) {
  await requireAdmin();
  await (await db()).delete(prompts).where(and(eq(prompts.id, text(f, 'id')), ne(prompts.source, 'game')));
  revalidatePath('/admin/questions');
}
export async function invent(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const n = Math.min(15, Math.max(1, Math.round(+text(f, 'count')) || 6)), tourist = f.get('tourist') === 'on', d = await db();
  const existing = (await d.select({ el: prompts.el, en: prompts.en, tourist: prompts.tourist, source: prompts.source }).from(prompts)).filter((p) => p.tourist === tourist && p.source !== 'news').map((p) => (tourist ? p.en : p.el));
  try {
    const found = await generate({ count: n, theme: text(f, 'theme', 500), tourist, existing, spent: (u) => count({ 'used:claude-in': u.input_tokens, 'used:claude-out': u.output_tokens }) });
    if (!found.length) return { error: 'Δεν ήρθε καμία ερώτηση. Δοκιμάστε με άλλο θέμα.' };
    await d.insert(prompts).values(found.map((q) => ({ id: id(), el: q.el.trim(), en: q.en.trim(), startEl: q.start_el.trim(), startEn: q.start_en.trim(), moment: q.moment, old: q.old, tourist, status: 'draft' as const, source: 'ai' as const })));
    revalidatePath('/admin/questions');
    return { ok: found.length === 1 ? 'Ήρθε 1 ερώτηση. Διαβάστε την πριν μπει στο παιχνίδι.' : `Ήρθαν ${found.length} ερωτήσεις. Διαβάστε τες πριν μπουν στο παιχνίδι.` };
  } catch (e) {
    console.warn('[admin] generate:', (e as Error).message);
    return { error: 'Το AI δεν απάντησε. Δοκιμάστε ξανά, ή ελέγξτε το ANTHROPIC_API_KEY.' };
  }
}

export async function erase(f: FormData) {
  await requireAdmin();
  await (await db()).delete(rides).where(eq(rides.id, text(f, 'id')));
  revalidatePath('/admin/stories');
}

/** Codes that let somebody in at once, for nothing. */
export async function giveCodes(_: Told, f: FormData): Promise<Told & { codes?: string[] }> {
  await requireAdmin();
  const name = text(f, 'name', 60), kind = text(f, 'kind'), hours = +text(f, 'hours'), n = Math.floor(+text(f, 'n') || 1), fine = text(f, 'fine') === 'on';
  if (!name) return { error: 'Γράψτε για ποιον είναι.' };
  if (!(kind in KINDS) || kind === 'paid' || !(hours in SPANS) || n < 1 || n > 50) return { error: 'Κάτι δεν πάει καλά με τη φόρμα. Από 1 ως 50 κωδικούς τη φορά.' };
  const codes = await give({ kind: kind as 'friend', name, hours, fine, n });
  revalidatePath('/admin/codes');
  return { ok: n === 1 ? `Έτοιμο, για: ${name}.` : `Έτοιμοι ${n}, για: ${name}.`, codes: codes.map(shown) };
}
/** Takes one back, or makes the same one good again. */
export async function allowCode(f: FormData) {
  await requireAdmin();
  await allowPass(text(f, 'id'), text(f, 'to') === 'on');
  revalidatePath('/admin/codes');
}
export async function dropCode(f: FormData) {
  await requireAdmin();
  await dropPass(text(f, 'id'));
  revalidatePath('/admin/codes');
}

/** The friends' links from before there were codes: they only open the conversations, and no new ones are made. */
export async function allow(f: FormData) {
  await requireAdmin();
  await (await db()).update(friends).set({ revokedAt: text(f, 'to') === 'on' ? null : sql`now()` }).where(eq(friends.id, text(f, 'id')));
  revalidatePath('/admin/codes');
}
export async function unfriend(f: FormData) {
  await requireAdmin();
  await (await db()).delete(friends).where(eq(friends.id, text(f, 'id')));
  revalidatePath('/admin/codes');
}

export async function license(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const licences = Math.round(+text(f, 'licences'));
  if (!(licences >= 1 && licences <= MOST)) return { error: `Γράψτε έναν αριθμό από 1 ως ${MOST}.` };
  await settle({ licences });
  revalidatePath('/admin/city');
  return { ok: licences === 1 ? 'Η πόλη έχει τώρα 1 άδεια.' : `Η πόλη έχει τώρα ${licences} άδειες.` };
}
export async function expel(f: FormData) {
  await requireAdmin();
  await putOut(text(f, 'id')).catch((e) => console.warn('[admin] out:', (e as Error).message)); // gone already, or the city is down: the page shows which
  revalidatePath('/admin/city');
}
/** Closes the game to everybody until it opens again by itself, or opens it at once. */
export async function doors(f: FormData) {
  await requireAdmin();
  await shut(text(f, 'to') === 'shut');
  revalidatePath('/admin/city');
}
/** Who talks to the passengers: everybody, or only those with a pass. */
export async function talkers(f: FormData) {
  await requireAdmin();
  await settle({ talk: text(f, 'to') === 'all' });
  revalidatePath('/admin/city');
}
/** Whether the finer of the two passes is for sale. Those that are out there stay good. */
export async function finer(f: FormData) {
  await requireAdmin();
  await settle({ fine: text(f, 'to') === 'on' });
  revalidatePath('/admin/city');
}
/** The radio between drivers, for the whole city. */
export async function wireless(f: FormData) {
  await requireAdmin();
  await settle({ radio: text(f, 'to') === 'on' ? Date.now() : 0 });
  revalidatePath('/admin/city');
}
/** Takes one driver off the air for a day, or lets them speak again. */
export async function silence(f: FormData) {
  await requireAdmin();
  const now = Date.now(), who = text(f, 'id'), quiet = Object.fromEntries(Object.entries((await settled()).quiet).filter(([id, until]) => until > now && id !== who));
  if (text(f, 'to') === 'off') quiet[who] = now + 86400e3;
  await settle({ quiet });
  revalidatePath('/admin/city');
}

/** An advert for the bus shelters, new or changed. */
export async function advertise(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const file = f.get('picture'), sent = file instanceof File && file.size > 0 ? file : null, was = text(f, 'id', 20);
  // one byte more than allowed is enough to be refused
  const r = await hangUp({ id: was || undefined, name: text(f, 'name', 60), picture: sent ? Buffer.from(await sent.slice(0, LIMIT + 1).arrayBuffer()) : undefined });
  if ('error' in r) return r;
  revalidatePath('/admin/ads');
  return { ok: was ? 'Αποθηκεύτηκε.' : r.on ? 'Μπήκε στις στάσεις.' : `Αποθηκεύτηκε σβηστή: ως ${PANELS} μαζί. Βγάλτε πρώτα μία.` };
}
export async function hang(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const error = await light(text(f, 'id', 20), text(f, 'to') === 'on');
  revalidatePath('/admin/ads');
  return error ? { error } : null;
}
/** The percentages of the shelters. An empty field: takes turns with the others. */
export async function share(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const error = await divide(new Map([...f.keys()].filter((k) => k.startsWith('share ')).map((k) => [k.slice(6), text(f, k, 9) ? +text(f, k, 9) : null])));
  revalidatePath('/admin/ads');
  return error ? { error } : { ok: 'Αποθηκεύτηκε. Οι παίκτες το βλέπουν όταν ξανανοίξουν το παιχνίδι.' };
}
export async function unhang(f: FormData) {
  await requireAdmin();
  await takeDown(text(f, 'id', 20));
  revalidatePath('/admin/ads');
}

/** An advert for the car radio, new or changed. */
export async function radioAd(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const file = f.get('sound'), sent = file instanceof File && file.size > 0 ? file : null, was = text(f, 'id', 20);
  const error = await keep({ id: was || undefined, name: text(f, 'name', 60), link: text(f, 'link', 300), gain: +text(f, 'gain', 24), sound: sent ? Buffer.from(await sent.slice(0, HEAVY + 1).arrayBuffer()) : undefined });
  revalidatePath('/admin/radio');
  return error ? { error } : { ok: was ? 'Αποθηκεύτηκε.' : 'Ανέβηκε, και είναι σβηστή. Ακούστε την και ανάψτε την.' };
}
export async function switchRadio(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  await turnOn(text(f, 'id', 20), text(f, 'to') === 'on');
  revalidatePath('/admin/radio');
  return null;
}
export async function dropRadio(f: FormData) {
  await requireAdmin();
  await dropAd(text(f, 'id', 20));
  revalidatePath('/admin/radio');
}
/** Minutes of music between two breaks. */
export async function breaks(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const n = +text(f, 'breaks', 9);
  if (!(Number.isInteger(n) && n >= EVERY[0] && n <= EVERY[1])) return { error: `Γράψτε έναν αριθμό από ${EVERY[0]} ως ${EVERY[1]}.` };
  await settle({ breaks: n });
  revalidatePath('/admin/radio');
  return { ok: 'Αποθηκεύτηκε.' };
}
/** By hand: on every radio that is on, whatever the clock says. */
export async function broadcastAd(_: Told, f: FormData): Promise<Told> {
  await requireAdmin();
  const r = await broadcast(text(f, 'id', 20)).catch((e) => (console.warn('[admin] radio:', (e as Error).message), undefined));
  revalidatePath('/admin/radio');
  if (!r) return { error: r === null ? 'Δεν υπάρχει πια.' : 'Ο διακομιστής της πόλης δεν απαντάει. Δοκιμάστε ξανά σε λίγο.' };
  return r.radios ? { ok: `Παίζει σε ${r.secs} δευτερόλεπτα, σε ${r.radios === 1 ? '1 ραδιόφωνο' : `${r.radios} ραδιόφωνα`}.` } : { error: 'Κανείς δεν έχει ανοιχτό το ραδιόφωνο αυτή τη στιγμή.' };
}
