// Adverts on the cars' radios: everybody who has theirs on hears the same one at the same moment. This says when; the pages turn the station down and play it (src/game/onair.js).
// Set up in /admin/radio. What went out, and when, is in the database (lib/radio.ts), so a new city server goes on where the one before stopped.

export type Spot = { id: string; name: string; link: string; hash: string; secs: number; gain: number; every: number; on: boolean; last: number }; // every: minutes; last: its last first word, 0 if it never went out
export type Airing = { id: string; at: number; byHand: boolean; radios: number };
export type ToRadio = { t: 'ad'; at: number; in: number; hash: string; secs: number; gain: number; name?: string; link?: string }; // in: milliseconds until the first word, less than nothing once it is over

const LEAD = 6000; // milliseconds between telling the pages and the first word: they have to fetch it
const REST = 180_000; // from the end of one to the next that the clock starts
const BREATH = 2000; // and to one that an admin starts
const SETTLED = 20_000; // for this long a radio has to be on before the clock starts anything because of it: nobody should turn it on and get an advert
const LATE = 60_000; // after the end: who says only then that they heard it is not believed

type Outside = { now: () => number; tell: (id: string, m: ToRadio) => void; aired: (a: Airing) => void; heard: (at: number, id: string) => void; opened: (at: number, id: string) => void };

export class Adverts {
  spots: Spot[] = [];
  /** Whose radio is on, and since when. */
  dials = new Map<string, number>();
  /** By hand, for as soon as the one on air is over. */
  private waiting: string[] = [];
  constructor(private o: Outside) {}

  /** What the database says, every few seconds. What we have just started may not be written down yet. */
  plan(spots: Spot[]) {
    const had = new Map(this.spots.map((s) => [s.id, s.last]));
    this.spots = spots.map((s) => ({ ...s, last: Math.max(s.last, had.get(s.id) || 0) }));
  }
  private end = (s: Spot) => (s.last ? s.last + s.secs * 1000 : 0);
  /** The one that is on, or about to be. */
  get air(): Spot | null {
    const t = this.o.now();
    return this.spots.find((s) => t < this.end(s)) ?? null;
  }
  private get over() {
    return Math.max(0, ...this.spots.map(this.end));
  }
  private due = (s: Spot) => s.last + s.every * 60_000 - LEAD; // from first word to first word
  /** What the clock starts next, and when at the soonest. */
  get next(): { id: string; at: number } | null {
    const t = this.o.now(), [s] = this.spots.filter((s) => s.on).sort((a, b) => this.due(a) - this.due(b));
    return s ? { id: s.id, at: Math.max(t, this.due(s), this.over + REST) } : null;
  }

  /** Somebody has turned their radio on or off, or is gone. */
  dial(id: string, on: boolean) {
    if (!on) return void this.dials.delete(id);
    if (this.dials.has(id)) return;
    this.dials.set(id, this.o.now());
    const { air } = this;
    if (air) this.tell(id, air); // in the middle of it: they hear the rest
  }
  private tell(id: string, { last: at, hash, secs, gain, name, link }: Spot) {
    this.o.tell(id, { t: 'ad', at, in: at - this.o.now(), hash, secs, gain, ...(link && { name, link }) }); // a name without a link is only for /admin
  }
  private start(s: Spot, byHand: boolean) {
    s.last = this.o.now() + LEAD;
    for (const id of this.dials.keys()) this.tell(id, s);
    this.o.aired({ id: s.id, at: s.last, byHand, radios: this.dials.size });
  }
  /** Once a second. */
  tick() {
    const t = this.o.now();
    if (!this.dials.size) return void (this.waiting = []); // nobody would hear it, so it did not go out
    if (t < this.over + BREATH) return;
    for (let id; (id = this.waiting.shift()); ) {
      const s = this.spots.find((x) => x.id === id);
      if (s) return this.start(s, true);
    }
    const { next } = this;
    if (next && next.at <= t && [...this.dials.values()].some((since) => t - since >= SETTLED)) this.start(this.spots.find((s) => s.id === next.id)!, false);
  }
  /** An admin wants it now. secs: until its first word; radios: how many will hear it, and if that is nobody it does not go out. Null: there is no such advert. */
  play(id: string): { radios: number; secs: number } | null {
    const s = this.spots.find((x) => x.id === id), t = this.o.now(), radios = this.dials.size;
    if (!s) return null;
    if (!radios) return { radios, secs: 0 };
    if (!this.waiting.length && t >= this.over + BREATH) return this.start(s, true), { radios, secs: LEAD / 1000 };
    if (!this.waiting.includes(id)) this.waiting.push(id);
    const before = this.waiting.slice(0, this.waiting.indexOf(id)).reduce((n, x) => n + LEAD + BREATH + (this.spots.find((s) => s.id === x)?.secs || 0) * 1000, 0);
    return { radios, secs: Math.round((Math.max(0, this.over + BREATH - t) + before + LEAD) / 1000) };
  }
  /** A page says that it has played the one of that moment from beginning to end. */
  heard(id: string, at: number) {
    const s = this.spots.find((x) => x.last === at), t = this.o.now();
    if (s && this.dials.has(id) && t > this.end(s) - 1000 && t < this.end(s) + LATE) this.o.heard(at, id);
  }
  /** And that somebody has opened its link: it is on their screen from a second before the first word. */
  opened(id: string, at: number) {
    const s = this.spots.find((x) => x.last === at), t = this.o.now();
    if (s?.link && this.dials.has(id) && t > at - 2000 && t < this.end(s) + LATE) this.o.opened(at, id);
  }
}
