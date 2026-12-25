// What the web asks of the city server (server/index.ts), for /admin. The city believes a request that is signed and a few seconds old at most.
import { seal } from './guard';

/** h, v: which way it drives, and how fast, in metres a second. ride: somebody is in the back. trip: from where to where, if the page has said it: one that was opened before 25 Dec 2026 does not. away: cut off for more than three seconds. A new version of the city cuts everybody off for less than one. quiet: until when an admin, or the third strike, has taken them off the radio, or 0. */
export type Driver = { id: string; licence: number; since: number; at: Place | null; h: number; v: number; ride: boolean; trip: Trip | null; idle: boolean; away: boolean; paid: boolean; radio: boolean; quiet: number };
/** The same for the big map, which does not need to know whose cab it is. */
export type Taxi = Omit<Driver, 'id'>;
export type Place = [x: number, z: number];
/** street: where the passenger got in. name: where they want to go, in the words of our map, or empty if it is not on it. */
export type Trip = { from: Place; to: Place; street: string; name: string };
/** Metres from Syntagma, to the east or the south: nobody is further out than this. The last street of the southern suburbs is at 15,152. */
export const EDGE = 20_000;
/** traffic: the other cars, and thin: which part of the usual number the city can keep up with, 1 unless it has too much to do (server/traffic.ts). */
export type State = { licences: number; offered: number; waiting: number; drivers: Driver[]; traffic?: { cars: number; thin: number }; handover?: Handover | null };
/** The last time that a new version of the city took over: how many drove, and after how many milliseconds each of them was back, the quickest first. */
export type Handover = { at: number; drove: number; back: number[] };
/** WEB: what the web asks. DESK: that an admin may speak on the drivers' radio, which their browser shows to the city (app/admin/voice/route.ts). */
export const WEB = 'web to city ', DESK = 'desk to city ', FRESH = 15_000;
const CITY = process.env.CITY_URL || 'http://localhost:5181';

export const stamp = (what = WEB) => seal(String(Date.now() + FRESH), what);
const ask = (path: string, init: RequestInit = {}) => fetch(CITY + path, { ...init, cache: 'no-store', headers: { authorization: stamp() }, signal: AbortSignal.timeout(3000) });

/** Null when the city does not answer. */
export async function state(): Promise<State | null> {
  try {
    const r = await ask('/city/drivers');
    if (!r.ok) return null;
    const s: State = await r.json(), { known } = await import('./share'); // not at the top: the city itself reads this file, and has no use for all the names
    for (const { trip } of s.drivers) if (trip && !known(trip.name)) trip.name = ''; // the page can say what it likes, and Claude reads this as well
    return s;
  } catch {
    return null;
  }
}
/** The street that each cab is in, by its number. Null when the city does not answer, or is one from before it could tell. */
export async function streets(): Promise<Record<number, string> | null> {
  try {
    const r = await ask('/city/streets');
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
/** Somebody wants to pay to be in at once: whether there is room, which is kept for them for as long as they can pay. Null when the city does not answer. */
export async function reserve(id: string): Promise<boolean | null> {
  try {
    const r = await ask('/city/till', { method: 'POST', body: JSON.stringify({ id }) });
    return r.ok ? (await r.json()).room : null;
  } catch {
    return null;
  }
}
/** Takes somebody's licence away. They may queue again. */
export async function putOut(id: string) {
  const r = await ask('/city/out', { method: 'POST', body: JSON.stringify({ id }) });
  if (!r.ok) throw new Error(`city: ${r.status}`);
}
/** The cars' radios (server/adverts.ts): how many are on, which advert is on air, and when the next break is. */
export type OnAir = { radios: number; air: { id: string; last: number; secs: number } | null; next: { at: number } | null };
export async function onAir(): Promise<OnAir | null> {
  try {
    const r = await ask('/city/radio');
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
/** Plays an advert on every radio that is on, now. Null: there is none by that name any more. Throws when the city does not answer. */
export async function broadcast(id: string): Promise<{ radios: number; secs: number } | null> {
  const r = await ask('/city/ad', { method: 'POST', body: JSON.stringify({ id }) });
  if (!r.ok) throw new Error(`city: ${r.status}`);
  return (await r.json()).out;
}
/** left: who has a licence and has not touched anything for three minutes, or whose line is cut. */
export type Headcount = { free: number; paid: number; licences: number; waiting: number; offered: number; left: number; cabs: Place[]; parked: Place[] };
export function count({ drivers, licences, waiting, offered }: State): Headcount {
  const paid = drivers.filter((d) => d.paid).length, gone = (d: Driver) => d.idle || d.away, places = (l: Driver[]) => l.flatMap((d) => (d.at ? [d.at] : []));
  return { free: drivers.length - paid, paid, licences, waiting, offered, left: drivers.filter(gone).length, cabs: places(drivers.filter((d) => !gone(d))), parked: places(drivers.filter(gone)) };
}
/** How many are in the city right now, and where their cabs are. Null when it does not answer. */
export async function headcount(): Promise<Headcount | null> {
  const s = await state();
  return s && count(s);
}
