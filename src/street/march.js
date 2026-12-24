// The πορεία: a crowd that walks down an avenue behind its banners, one who knows the slogans, one with a drum, and police who are in no hurry.
// Which avenue, when and for what: src/game/shut.js. Where each of them is follows from the city's clock; for a cab they step aside, and so does the banner.
import * as THREE from 'three';
import { sink } from '../actors/gait.js';
import { look } from '../actors/people.js';
import { CROWD } from '../game/shut.js';
import { Kit } from './kit.js';
import { chance, dice, PIC, smooth } from './paper.js';

const WIDE = 5.6; // metres, a banner
const ROWS = [0, 17, 37]; // how far behind the first people the banners are
const HOLD = 5; // people at each of them
const RIOT = { top: 0x23302a, legs: 0x1e2824 }, TRAFFIC = { top: 0xa9bfd2, legs: 0x18202e };

// ---------------------------------------------------------------- models
function banner(n) {
  const k = new Kit(), sag = (g) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) - 0.07 * Math.cos((P.getZ(i) / WIDE) * Math.PI * 4) ** 2 * (0.4 + P.getY(i) * 0.4)); g.computeVertexNormals(); return g; };
  const sway = (x, y, z) => 0.08 * Math.sin(((z / WIDE) * 2 + 1) * Math.PI) ** 2;
  k.add(sag(new THREE.PlaneGeometry(WIDE, 1.02, 20, 2).rotateY(Math.PI / 2).translate(0, 1.04, 0)), 0xffffff, { pic: PIC.banner(n), rough: 0.95, sway });
  k.add(sag(new THREE.PlaneGeometry(WIDE, 1.02, 20, 2).rotateY(-Math.PI / 2).translate(-0.01, 1.04, 0)), n % 3 === 1 ? 0x8e1a1c : 0xdcd6c6, { rough: 0.95, sway });
  for (const z of [-WIDE / 2, 0, WIDE / 2]) k.tube([-0.03, 0.45, z], [-0.03, 1.68, z], 0.014, 0.014, 0xb58a55, {}, 5);
  return k.done();
}
const placard = (n) => new Kit().tube([-0.02, 0.9, 0], [-0.02, 2.25, 0], 0.012, 0.012, 0xb58a55, {}, 5).sheet(0.54, 0.66, 0.002, 1.88, 0, 0xffffff, { pic: PIC.placard(n) }).sheet(0.54, 0.66, -0.008, 1.88, 0, 0xb39b72).done();
function drum() {
  const k = new Kit().at(0.36, 0.98, 0, 0, 0.25);
  k.tube([0, -0.17, 0], [0, 0.17, 0], 0.25, 0.25, 0xb3261e, { rough: 0.35 }, 18);
  for (const y of [-0.17, 0.17]) k.ring(0, y, 0, 0.25, 0.014, 0xd9dcde, { rough: -0.3 }, 18);
  k.tube([0, 0.172, 0], [0, 0.178, 0], 0.24, 0.24, 0xefeadc, { rough: 0.6 }, 18).at();
  for (const z of [-0.16, 0.16]) k.tube([0.1, 1.2, z], [0.34, 1.19, z * 0.7], 0.009, 0.007, 0xc9a26a, {}, 5);
  return k.done();
}
const loudhailer = () => new Kit().tube([0, 0, 0], [0.24, 0, 0], 0.03, 0.12, 0xe8e4da, { rough: 0.4 }, 16).tube([-0.05, 0, 0], [0, 0, 0], 0.035, 0.03, 0xb02a22, {}, 10).tube([0.03, -0.12, 0], [0.03, 0, 0], 0.014, 0.014, 0x1a1a1a, {}, 6).done();
/** What a riot policeman has with him: a helmet on the head, a shield against the leg and a coffee in one hand. */
function gear() {
  const k = new Kit();
  k.add(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1.05, 1.02, 0.92).translate(-0.008, 1.655, 0), 0x2e3a34, { rough: 0.25 });
  k.add(new THREE.SphereGeometry(0.15, 12, 4, Math.PI * 0.75, Math.PI * 0.5, Math.PI * 0.17, Math.PI * 0.2).scale(1, 1.02, 0.95).translate(0.006, 1.672, 0), 0x9fb0b8, { rough: 0.08 }); // the visor is up
  k.at(0.2, 0.02, -0.42, 0.25, 0.12).slab(0.035, 1.02, 0.54, 0, 0, 0, 0.016, 0x8fa3ad, { rough: 0.12 }).box(0.012, 0.12, 0.42, 0.022, 0.62, 0, 0x1c2c4c).at();
  k.lathe([[0, 0], [0.027, 0], [0.034, 0.095]], 0x4a2c18, { rough: 0.12 }, 10), k.parts.at(-1).translate(0.43, 1.2, 0.17);
  k.lathe([[0.034, 0.095], [0.037, 0.13], [0, 0.135]], 0xc9a177, { rough: 0.5 }, 10), k.parts.at(-1).translate(0.43, 1.2, 0.17);
  k.tube([0.43, 1.3, 0.17], [0.4, 1.42, 0.18], 0.0035, 0.0035, 0xd23a2e, {}, 4);
  return k.done();
}
/** A cap with a peak: white for the traffic police. */
export const cap = (colour = 0xf2f2ee) => new Kit().tube([-0.01, 1.7, 0], [-0.015, 1.775, 0], 0.1, 0.125, colour, { rough: 0.6 }, 16).tube([-0.012, 1.695, 0], [-0.01, 1.72, 0], 0.104, 0.104, 0x1a2338, {}, 16).at(0.09, 1.69, 0, 0, -0.22).slab(0.1, 0.012, 0.15, 0, 0, 0, 0.04, 0x101216, { rough: 0.2 }).at().done();

export function* marchModels() {
  const all = { drum: drum(), hailer: loudhailer(), gear: gear(), cap: cap() };
  for (let n = 0; n < 18; n++, yield) all['banner' + n] = banner(n);
  for (let n = 0; n < 24; n++, yield) all['placard' + n] = placard(n);
  return all;
}

/** Room for a banner beside what drives through: gaps [from, to] taken out of -half to half. Returns the middle and the width. */
export function squeeze(half, gaps, wide = WIDE) {
  let free = [[-half, half]];
  for (const [a, b] of gaps) free = free.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([p, q]) => q - p > 0.01));
  if (!free.length) return [0, 0.5];
  const [p, q] = free.reduce((m, f) => (Math.min(f[1] - f[0], wide) > Math.min(m[1] - m[0], wide) + 0.01 ? f : m)), w = Math.min(wide, q - p);
  return [Math.min(Math.max(0, p + w / 2), q - w / 2), Math.max(0.5, w)];
}

// ---------------------------------------------------------------- the march
export class March {
  constructor(closed) {
    Object.assign(this, { kind: 'march', cl: closed, folk: [], rows: [], guards: [] });
  }
  enter(o) {
    const { k } = this.cl, seed = o.id * 733, half = (this.half = Math.min(5.4, Math.min(...o.way.map((l) => l.e.hw)) - 0.7));
    let i = 0;
    const man = (b, v, more) => {
      const q = seed + i++;
      return { b, v, seed: q, look: look(dice(q)), phase: chance(q, 1) * 6, stride: 0, wave: 0, side: v + (chance(q, 2) - 0.5) * 3 > 0 ? 1 : -1, come: chance(q, 3), go: chance(q, 4), ...more };
    };
    this.o = o;
    this.folk = [];
    this.rows = ROWS.map((b, n) => ({ b, name: 'banner' + (o.cause * 3 + n), v: 0, w: WIDE, men: Array.from({ length: HOLD }, (_, j) => man(b + 0.36, 0, { hold: true, frac: (j / (HOLD - 1) - 0.5) * 0.94, come: 0.1 * chance(j, n), go: 0.3 + 0.2 * chance(j, n) })) }));
    for (const r of this.rows) this.folk.push(...r.men);
    this.folk.push((this.lead = man(-2.6, 1.1, { hold: true, back: true, thing: 'hailer', come: 0 })), man(2.1, -1.5, { hold: true, thing: 'drum', come: 0.1 }), man(18.9, 1.3, { hold: true, thing: 'drum' }));
    // everybody else, however many there are: close together behind each banner, and then fewer and fewer
    for (let n = Math.round(116 * Math.min(1, 0.3 + k * 0.8)), j = 1; j <= n; j++) {
      const from = ROWS[j % ROWS.length], to = ROWS[(j % ROWS.length) + 1] ?? CROWD, b = from + 1.5 + (to - from - 3.8) * ((j * 0.6180339) % 1) ** 1.5;
      const v = (((j * 0.7548777) % 1) * 2 - 1) * half, sign = chance(seed, j) < 0.2;
      this.folk.push(man(b + (chance(seed, j + 500) - 0.5) * 0.4, v, sign ? { hold: true, thing: 'placard' + (o.cause * 4 + (j % 4)) } : { fist: chance(seed, j + 900) < 0.4 }));
    }
    this.guards = [], (this.look = 0);
  }
  leave() {
    const { things } = this.cl;
    for (const p of [...this.folk, ...this.guards, ...(this.officers ?? [])]) things.drop(p.it), (p.it = null);
    for (const r of this.rows) things.drop(r.it), (r.it = null);
    for (const b of this.barriers ?? []) things.drop(b.it);
    (this.barriers = this.gaps = this.officers = null), (this.folk = []), (this.rows = []), (this.guards = []);
  }
  /** Dressed alike, no long coats and no bags. */
  uniform(seed, { top, legs }) {
    const l = look(dice(seed));
    return l.top.set(top), l.legs.set(legs), (l.kind = [Math.max(1, l.kind[0]), 0, 0, 0]), (l.size = Math.max(0.97, l.size)), l;
  }
  /** Room for the riot police on the pavement, where the march comes by: one place looked at in each picture. */
  post(o) {
    const { cl } = this, side = this.look % 2 ? 1 : -1, s = o.len * 0.62 + ((this.look >> 2) + 1) * ((this.look >> 1) % 2 ? 3 : -3), q = o.at(Math.min(o.len - 20, Math.max(20, s)));
    this.look++;
    if (!cl.g.people.path(q.e, side * q.dir)) return;
    const v = side * (q.e.hw + 1.25), x = q.x - q.dz * v, z = q.z + q.dx * v;
    if (!cl.st.places.clear(x, z, 1.5, 0.8) || !cl.nav.offRoad(x, z)) return;
    this.look = 99;
    this.guards = [[-1.35, 0.1, 0.5], [-0.62, 0.45, -0.1], [0.2, 0.5, 0.15], [0.95, 0.2, -0.5], [1.7, -0.25, -1]].slice(0, cl.k < 0.3 ? 3 : 5).map(([u, w, turn], i) => ({
      x: x + q.dx * u - q.dz * side * w, z: z + q.dz * u + q.dx * side * w, h: Math.atan2(-side * q.dx, side * q.dz) + turn * side, look: this.uniform(o.id * 91 + i, RIOT), phase: i, stride: 0, wave: 0, hold: true, up: 0.14, thing: 'gear',
    }));
  }

  update(dt, ms) {
    const { cl, o } = this, { things, city } = cl, { car } = cl.g;
    cl.bars(this, o, ms > o.set - 8000 && ms < o.open - 4000);
    this.tick = (this.tick || 0) + 1;
    const span = o.span(ms);
    if (!span) return this.fade();
    if (this.look < 48) this.post(o);
    const head = span[1], going = ms > o.go && ms < o.done;
    for (const r of this.rows) this.carry(r, o.at(head - r.b, (r.q ??= {})), head, dt, ms);
    for (const p of this.folk) {
      // out of the side streets and the arcades, and at the end back into them
      const from = o.set + p.come * (o.go - o.set - 7500), to = o.done + p.go * 8000, a = smooth(from, from + 6500, ms) * (1 - smooth(to, to + 6500, ms));
      if (a <= 0) { if (p.it) things.drop(p.it), (p.it = null); p.cx = undefined; continue; }
      const q = o.at(head - p.b, (p.q ??= {})), row = p.frac !== undefined && this.rows.find((r) => r.b === p.b - 0.36), v = row ? row.v + p.frac * row.w : p.v, out = p.side * (q.e.hw + 2.7), w = out + (v - out) * a;
      const x = q.x - q.dz * w, z = q.z + q.dx * w, moves = a < 1, along = Math.atan2(q.dz, q.dx), aside = Math.atan2(p.side * q.dx, -p.side * q.dz);
      const want = moves ? (ms < o.go ? aside + Math.PI : aside) : along + (p.back ? Math.PI : 0) + 0.12 * Math.sin(ms / 1700 + p.seed);
      p.turn = (p.turn ?? want) + Math.atan2(Math.sin(want - (p.turn ?? want)), Math.cos(want - (p.turn ?? want))) * Math.min(1, dt * 4);
      // fists in the air, in time with the drum (Sounds.beat is as long)
      const fist = p.fist && !moves && (Math.floor(ms / 7040) + p.seed) % 3 === 0;
      p.lift = Math.max(0, Math.min(1, (p.lift || 0) + (fist ? dt : -dt) * 2.5));
      p.wave = smooth(0, 1, p.lift) * (1 + 0.17 * Math.abs(Math.sin((ms / 440) * Math.PI))); // well above the head: any lower and the arm would stick out sideways
      p.up = Math.abs(w) > q.e.hw ? 0.14 : 0;
      cl.person(p, x, z, p.turn, dt, o, this.half + 1.5, !!row);
      cl.draw(p);
      if (!p.thing) continue;
      const c = Math.cos(p.h), s = Math.sin(p.h), f = p.thing === 'hailer' ? 0.36 : p.thing === 'drum' ? 0 : 0.42, up = p.thing === 'hailer' ? 1.5 : 0, g = f > 0.4 ? 0.18 : 0; // a placard is in the right hand
      this.hold(p, p.x + c * f - s * g, p.z + s * f + c * g, p.h, up, 150);
    }
    for (const p of this.guards) {
      cl.person(p, p.x0 ??= p.x, p.z0 ??= p.z, (p.h0 ??= p.h) + 0.14 * Math.sin(ms / 2300 + p.phase * 2), dt, o, 0);
      cl.draw(p), this.hold(p, p.x, p.z, p.h, 0, 110);
    }
    this.police(dt, ms);
    this.noise(dt, ms, head, going);
  }
  /** What somebody carries. */
  hold(p, x, z, h, up, far) {
    const { things, city } = this.cl, y = city.H(x, z) + up + (p.up || 0) + sink(p) * p.look.size;
    if (!p.it) p.it = things.put(p.thing, x, y, z, h, { far, s: p.look.size });
    else Object.assign(p.it, { x, y, z, h, p: 0.04 * p.stride * Math.sin(p.phase) }), things.set(p.it);
  }
  fade() {
    for (const p of [...this.folk, ...this.rows, ...this.guards]) if (p.it) this.cl.things.drop(p.it), (p.it = null);
    if (this.officers) this.police(0, this.cl.nav.shut.now);
  }
  /** A banner goes to the side and folds as far as it must when somebody drives through. */
  carry(r, q, head, dt, ms) {
    const { cl, o } = this, gaps = [];
    for (const m of cl.near) {
      const dx = m.x - q.x, dz = m.z - q.z, c = Math.abs(Math.cos(m.h) * q.dx + Math.sin(m.h) * q.dz), s = Math.sqrt(Math.max(0, 1 - c * c)), L = (m.len || 4.6) / 2, a = Math.abs(dx * q.dx + dz * q.dz), b = -dx * q.dz + dz * q.dx, wide = s * L + c * (m.hw || 0.9) + 0.45;
      if (a < c * L + s * 0.9 + 1.4 + Math.abs(m.v || 0) * 0.9) gaps.push([b - wide, b + wide]);
    }
    const open = smooth(o.go - 5000, o.go - 1500, ms) * (1 - smooth(o.done, o.done + 2500, ms)), [v, w] = squeeze(this.half + 1.1, gaps), step = dt * (gaps.length ? 5 : 1.6);
    r.v += Math.min(step, Math.max(-step, v - r.v)), (r.w += Math.min(step * 2, Math.max(-step * 2, w - r.w)));
    if (open < 0.03) { if (r.it) cl.things.drop(r.it), (r.it = null); return; }
    const x = q.x - q.dz * r.v, z = q.z + q.dx * r.v, at = { x, z, y: cl.city.H(x, z), h: Math.atan2(q.dz, q.dx), s: [1, 1, Math.max(0.05, (r.w / WIDE) * open)] };
    if (!r.it) r.it = cl.things.put(r.name, x, at.y, z, at.h, { far: 170, ...at });
    else Object.assign(r.it, at), cl.things.set(r.it);
  }
  /** At both ends one of the traffic police waves the cars on, beside the barriers. */
  police(dt, ms) {
    const { cl, o } = this;
    this.officers ??= this.gaps?.map((g, i) => ({ g, seed: i, look: this.uniform(o.id * 17 + i, TRAFFIC), phase: 0, stride: 0, wave: 0, thing: 'cap', h: g.h }));
    const on = ms > o.set - 8000 && ms < o.open - 3000;
    for (const p of this.officers ?? []) {
      if (on !== !!p.on && !cl.seen(p.g.x, p.g.z, 60)) p.on = on;
      if (ms > o.set && ms < o.done) p.on = true;
      if (!p.on || ms > o.clean) { if (p.it) cl.things.drop(p.it), (p.it = null); continue; }
      const f = (ms / 1000 + p.seed * 3) % 9;
      (p.wave = on ? smooth(0, 0.4, f) * (1 - smooth(4.6, 5, f)) : 0), (p.up = 0);
      cl.person(p, p.g.x, p.g.z, p.g.h + (f > 5 ? 0.5 * Math.sin((f - 5) * 1.57) : 0), dt, o, 0);
      cl.draw(p), this.hold(p, p.x, p.z, p.h, 0, 80);
      const turn = Math.floor((ms / 1000 + p.seed * 3) / 9);
      if (on && f < 0.5 && p.blown !== turn && (p.blown = turn) % 2) cl.st.sounds.whistle(p.x, p.z);
    }
  }
  noise(dt, ms, head, going) {
    const { cl, o } = this, { car } = cl.g, { sounds } = cl.st;
    if (ms < o.go - 6000 || ms > o.done + 4000) return;
    // it is loudest where one is nearest to it
    let d = 1e9, x = 0, z = 0;
    for (const b of [2, 20, 40, 58]) { const q = o.at(head - b, (this.q ??= {})), e = Math.hypot(q.x - car.x, q.z - car.z); if (e < d) (d = e), (x = q.x), (z = q.z); }
    sounds.keep('march', x, z, going ? 0.17 : 0.08, 26), sounds.keep('crowd', x, z, 0.07, 16);
    // one line from the loudhailer in every few bars, and now and then a whistle
    const n = Math.floor(ms / 5280), { lead } = this;
    if (n === this.said) return;
    this.said = n;
    if (n % 3 === 0) sounds.whistle(x, z);
    else if (o.cause === 0 && n % 7 === 1 && Math.hypot(lead.x - car.x, lead.z - car.z) < 40) cl.st.shout('march', 1 - 0.6 * Math.min(1, d / 45)); // «Πέντε λεπτά ακόμα!» suits those against Mondays as well
    else if (lead.x) sounds.hail(lead.x, lead.z, n % 4);
  }
}
