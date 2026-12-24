// Which streets of Athens a driver knows: all those they have driven on, on whatever day. There is no GPS, but one remembers.
// Kept in the browser, by where each stretch of street is: the numbers of the map change when it is made anew.
const STORE = 'tarifas-streets';
const EVERY = 0.4, KEEP = 6; // seconds between two looks at the street, and between two times that it is written down
const NEAR = 9; // metres from the middle of a street
const HALF = 8192, SPAN = HALF * 2, SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', LONG = 5; // a place, to the metre, in five letters

/** The middle of a stretch as letters, and back. */
export const write = ([x, z]) => {
  // to the west and the south the map goes further than it once did: whatever lies there has a mark, and the rest is written as ever
  const u = Math.round(x) + HALF, v = Math.round(z) + HALF;
  let n = (((u + SPAN) % SPAN) + (u < 0 ? SPAN : 0) + (v >= SPAN ? SPAN * 2 : 0)) * SPAN + (v % SPAN), t = '';
  for (let k = 0; k < LONG; k++) (t += SIGNS[n % 64]), (n = Math.floor(n / 64));
  return t;
};
export const read = (t) => {
  let n = 0;
  for (let k = LONG - 1; k >= 0; k--) n = n * 64 + SIGNS.indexOf(t[k]);
  const u = Math.floor(n / SPAN), far = Math.floor(u / SPAN);
  return [(u % SPAN) - HALF - (far & 1 ? SPAN : 0), (n % SPAN) - HALF + (far & 2 ? SPAN : 0)];
};
const kept = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
};

const drives = (e) => e.main && e.cls < 6;
const counts = (e) => e.name > 0 && e.cls < 5;

export class Streets {
  constructor(game) {
    this.g = game;
    this.on = new Set(); // stretches driven on up to the last passenger who paid. The map shows no others: the end of the line would say where the cab is
    this.fresh = new Set(); // and since then
    this.names = new Set();
    this.gone = this.later = ''; // of both, those that are not on the map now, because the south is not here: as they are written down
    this.wait = this.since = 0;
    const { nav } = game, { on = '' } = kept();
    this.of = new Set(nav.edges.filter((e) => e.main && counts(e)).map((e) => e.name)).size;
    this.find(on);
  }
  /** Streets as they are written down. */
  find(on) {
    const { nav } = this.g;
    this.gone = '';
    for (let k = 0; k + LONG <= on.length; k += LONG) {
      const t = on.slice(k, k + LONG), [x, z] = read(t), hit = nav.nearest(x, z, 4, (e) => drives(e) && Math.hypot(nav.at(e, e.len / 2)[0] - x, nav.at(e, e.len / 2)[1] - z) < 4);
      hit ? this.add(hit.e) : (this.gone += t);
    }
  }
  /** The south has come or gone (../south.js), and with it some of the streets. */
  changed() {
    const { nav } = this.g, was = this.told(this.on);
    this.on.clear(), this.names.clear();
    this.find(was + this.gone);
    const left = [...this.fresh].filter((e) => nav.edges[e.i] !== e);
    this.later += this.told(left);
    for (const e of left) this.fresh.delete(e);
  }
  told(list) {
    return [...list].map((e) => write(this.g.nav.at(e, e.len / 2))).join('');
  }
  /** How many streets the map shows. A street has many stretches. */
  get n() {
    return this.names.size;
  }
  add(e) {
    this.on.add(e);
    if (counts(e)) this.names.add(e.name);
  }
  update(dt) {
    this.since += dt;
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    const { car, nav } = this.g, hit = Math.abs(car.v) > 1 && nav.nearest(car.x, car.z, NEAR, drives);
    if (!hit || this.on.has(hit.e) || this.fresh.has(hit.e)) return;
    const [, , dx, dz] = nav.at(hit.e, hit.s);
    if (Math.abs(dx * Math.cos(car.h) + dz * Math.sin(car.h)) < 0.8) return; // only driving across it
    this.fresh.add(hit.e);
    if (this.since > KEEP) this.save();
  }
  /** Somebody has paid: from now on the map shows the streets up to here. */
  settle() {
    for (const e of this.fresh) this.add(e);
    this.fresh.clear();
    this.find(this.gone + this.later), (this.later = '');
    this.save();
    this.g.record.note('streets', this.n);
  }
  save() {
    this.since = 0;
    try {
      localStorage.setItem(STORE, JSON.stringify({ on: this.told([...this.on, ...this.fresh]) + this.gone + this.later }));
    } catch {}
  }
  /** A new game: somebody else may be at the wheel. */
  forget() {
    this.on.clear(), this.fresh.clear(), this.names.clear(), (this.gone = this.later = '');
    localStorage.removeItem(STORE);
  }
}
