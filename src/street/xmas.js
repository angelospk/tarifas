// Christmas in the streets, from 24 December to 6 January: the tree of Syntagma and those of the southern suburbs, lights across
// the streets that have them, figures on the lamps of the wide ones, small trees on squares and bulbs on balconies. Everything stands
// where walls, lamps and trees leave room for it, so everybody sees the same.
// Nothing of it is on the map: when `christmas` in season.js says no, `clear` takes all of it down, also in pages that are open.
import * as THREE from 'three';
import { christmas } from '../game/season.js';
import { casts } from '../world/rings.js';
import { LIGHT } from '../level.js';
import { ornaments } from './fir.js';
import { Things } from './kit.js';

// The large trees: x, z, how large (1 is eighteen metres). The first is that of Syntagma, on the axis of the fountain, in the ring of garlands.
// In the south: the one before the theatre of Piraeus, which is fifteen metres high there too, and those on the main square of Nea Smyrni and on Esperidon in Glyfada
export const TREES = [[46, -6, 1], [-7713, 3576, 0.85], [-1777, 3017, 0.7], [1751, 12649, 0.72]];
const KNOWN = 1; // so many of them stand on the map that everybody has
export const BOAT = [-7497, 4030, -0.8, 2.1]; // Piraeus lights up a sailing boat by the water of Pasalimani: x, z, heading, how large
const LOW = 7.7, FREE = 5.6; // nothing hangs lower than this where trolleys have their wires, at 6.6 m, and elsewhere: buses are 3.3 m
// [name, x, z, how far around there it is this street, figure, metres from one to the next]
const STREETS = [
  ['Σταδίου', -300, -480, 700, 'star', 38], ['Πανεπιστημίου', -230, -560, 800, 'ship', 42], ['Μητροπόλεως', -330, 20, 420, 'bell', 34], ['Βουκουρεστίου', 230, -300, 420, 'star', 30],
  ['Καραγιώργη Σερβίας', -150, -80, 300, 'flake', 34], ['Σκουφά', 420, -560, 500, 'flake', 34], ['Τσακάλωφ', 560, -430, 400, 'star', 32], ['Πατριάρχου Ιωακείμ', 900, -330, 600, 'bell', 34], ['Κανάρη', 370, -330, 300, 'star', 34], ['Σόλωνος', 300, -560, 400, 'star', 40],
  ['Ακαδημίας', 0, -650, 900, 'flake', 46], ['Αιόλου', -600, -300, 900, 'star', 30], ['Αθηνάς', -760, -450, 700, 'star', 40], ['Πατησίων', -420, -1700, 2200, 'ship', 60],
  ['Φωκίωνος Νέγρη', 98, -2814, 500, 'star', 36], ['Κυψέλης', 250, -2500, 900, 'bell', 50], ['Αγίου Μελετίου', -900, -2500, 1300, 'flake', 60], ['Υμηττού', 1500, 900, 1300, 'star', 50], ['Ευφρονίου', 1500, 0, 700, 'bell', 50], ['Πανόρμου', 2400, -1700, 900, 'star', 50], ['Βεΐκου', -300, 1500, 900, 'bell', 50],
];
// the same in the southern suburbs, on the map that has them: Piraeus, Nea Smyrni, Kallithea, Palaio Faliro, Alimos, Glyfada
const SOUTHERN = [
  ['Ηρώων Πολυτεχνείου', -7860, 3820, 700, 'ship', 50], ["Βασιλέως Γεωργίου Α'", -7650, 3640, 500, 'star', 44], ['Δευτέρας Μεραρχίας', -7930, 3910, 400, 'bell', 44], ['Χαριλάου Τρικούπη', -7850, 4080, 600, 'flake', 48], ['Γρηγορίου Λαμπράκη', -7200, 3470, 900, 'star', 50], ['Σωτήρος Διός', -7500, 3910, 500, 'bell', 30],
  ['Αγίας Φωτεινής', -1600, 3180, 300, 'star', 32], ['Δαβάκη', -2460, 3820, 300, 'bell', 40], ['Αγίου Αλεξάνδρου', -3600, 5200, 800, 'star', 48], ['Καλαμακίου', -1570, 6600, 900, 'flake', 60],
  ['Λαζαράκη', 1270, 12730, 900, 'bell', 48], ['Κύπρου', 1500, 12550, 800, 'ship', 55], ['Ζησιμοπούλου', 1680, 12700, 400, 'flake', 40], ['Γρηγορίου Λαμπράκη', 1700, 12600, 700, 'star', 55],
];
const ERMOU = [[-84, -20], [-625, -112]]; // for walkers, so it is not among the roads
const WIDE = { 'Βασιλίσσης Αμαλίας': 'star', 'Βασιλίσσης Σοφίας': 'flake', 'Πανεπιστημίου': 'star', 'Σταδίου': 'bell', "Βασιλέως Γεωργίου Α'": 'star', 'Όθωνος': 'star', 'Ανδρέα Συγγρού': 'star' }; // on their lamps
const COAST = { 'Ποσειδώνος': 'star', 'Ακτή Μιαούλη': 'ship', 'Ακτή Ποσειδώνος': 'ship', 'Ακτή Τζελέπη': 'ship', 'Ακτή Κονδύλη': 'star', 'Ακτή Μουτσοπούλου': 'ship', 'Ακτή Αλέξανδρου Κουμουνδούρου': 'ship', 'Ελευθερίου Βενιζέλου': 'flake', 'Δημάρχου Άγγελου Μεταξά': 'star', 'Ηρώων Πολυτεχνείου': 'ship', 'Γρηγορίου Λαμπράκη': 'bell' }; // and in the south
const WOUND = ['Δημάρχου Άγγελου Μεταξά', 'Λαζαράκη', 'Κύπρου', 'Ζησιμοπούλου', 'Πλατεία Εσπερίδων', 'Πλατεία Νυμφών', 'Ακτή Αλέξανδρου Κουμουνδούρου', 'Ακτή Μουτσοπούλου', 'Αγίας Φωτεινής']; // round the trunks of their trees, in the south
const TRUNKS = { 0: 0.1, 1: 0.17, 4: 0.3, 5: 0.24, 8: 0.38 }; // how thick those are that one can wind something round, by their kind: treeKinds in props.js
const SQUARES = [[568, -335], [-1191, -208], [-795, -139], [720, 1109], [1885, -799], [-338, -466], [-398, -1950], [-136, -2950], [280, -2806], [-610, -984], [-676, -548]];
const PLAZAS = [[-7500, 3925], [-7455, 4035], [-1483, 3136], [-1805, 3034], [-2198, 2941], [1876, 4832], [399, 5962], [2247, 9188], [1724, 12651], [1861, 12821], [1775, 12356]];
export const ALL = [...STREETS, ...SOUTHERN], LAMPS = { ...WIDE, ...COAST };
/** What hangs over a street, or nothing. Other towns have streets of the same name. */
const over = (nav, e) => e.main && !e.up && e.len >= 22 && (nav.towns ? ALL : STREETS).find((s) => s[0] === nav.names[e.name]?.[0] && Math.hypot(e.pts[0][0] - s[1], e.pts[0][1] - s[2]) <= s[3]);
/** The streets with such things over them. */
export const dressed = (nav) => nav.edges.filter((e) => e && over(nav, e));

export class Xmas {
  constructor(street) {
    const { g } = street, k = LIGHT ? 0.25 : street.k, few = k < 0.5;
    Object.assign(this, { st: street, ...g, k, few, reach: 150 + 170 * k, sites: null, bags: new Map(), trees: [], jobs: [], stood: [], crowns: new WeakMap() });
    this.things = new Things(g.scene, street.things.mesh.material, ornaments(few), Math.round(110 + 410 * k), g.vehicles.blobMat, g.city);
    casts(this.things.mesh, 0); // threads and bulbs: their shadow would be nothing, and cost as much as they do
    this.at = 0;
  }
  put(bag, ...a) {
    const t = this.things.put(...a);
    if (t) bag.push(t);
    return t;
  }

  update(frame, playing) {
    if (frame % 15 === 7) this.things.cull(this.car.x, this.car.z, 1);
    const on = christmas(this.clock.now);
    if (on !== this.on && !TREES.some(([x, z]) => this.close(x, z, 12))) this.on = on, on || this.clear();
    if (!this.on) return;
    this.raise(frame), this.shine();
    for (let n = playing ? 1 : 12; n--; ) this.hang();
    if (this.version !== this.city.version) this.version = this.city.version, this.follow();
    for (const until = performance.now() + (playing ? 0.3 : 3); this.jobs.length && performance.now() < until; ) if (this.jobs[0].next().done) this.jobs.shift();
  }
  /** Is everything there that is going to be there? */
  built(x, z, r) {
    for (const u of [-r, r]) for (const v of [-r, r]) if (this.city.chunks.get(Math.floor((x + u + 4500) / 250) + '_' + Math.floor((z + v + 6750) / 250))?.base !== 'on') return false;
    return true;
  }
  within(c, x, z) { return c.i === Math.floor((x + 4500) / 250) && c.j === Math.floor((z + 6750) / 250); }
  close(x, z, r) { return Math.hypot(this.car.x - x, this.car.z - z) < r; }
  /** Down with what hangs. The caps of the children in kalanta.js are among the things too, and stay: they may be at somebody's window. */
  clear() {
    const sites = this.sites || [];
    for (const bag of [...this.bags.values(), ...sites.map((s) => s.bag || [])]) for (const t of bag) this.things.drop(t);
    this.trees.forEach((t) => this.fell(t)), this.trees = [];
    for (const s of sites) this.light(s.glow, false), (s.bag = s.glow = null);
    for (const [d, x, z] of this.stood) for (let S = d.spots, k = 0; k < S.length; k += 3) if (Math.hypot(S[k] - x, S[k + 1] - z) < 0.01) S[k] = 1e6;
    Object.assign(this, { version: -1, jobs: [], stood: [] }), this.bags.clear();
  }
  /** Light on the ground and on the walls around: a piece of the list that lamplight.js reads. */
  light(glow, on) {
    const G = this.city.dressing.glows, seen = this.version === this.city.version;
    if (!glow) return;
    if (on) G.push(...glow);
    else for (let k = 0; k < G.length; k += 7) if (G[k] === glow[0] && G[k + 2] === glow[2]) { G.splice(k, 7); break; }
    this.city.version++;
    if (seen) this.version = this.city.version; // else pieces came in the meantime that `follow` has not looked at
  }

  // ---------------------------------------------------------------- the large trees, and the boat
  /** Puts up what the cab comes near, one look at a time. That of Syntagma is there from the first picture on. */
  raise(frame = 0) {
    const n = frame % (TREES.length + 1), [x, z, s, big] = TREES[n] || [BOAT[0], BOAT[1], 0, BOAT[3]], old = this.trees[n], d = Math.hypot(this.car.x - x, this.car.z - z);
    if (old ? d < 1900 : d > 1600 || (n >= KNOWN && !(this.nav.towns && this.built(x, z, 1)))) return;
    this.trees[n] = null;
    if (old) return this.fell(old);
    const y = this.city.H(x, z) + 0.1, T = this.things, o = { far: 1500 * (s || 1), s };
    this.trees[n] = big ? { fir: this.st.things.put('boat', x, y, z, BOAT[2], { far: 700, blob: [4.8 * big, 2.7 * big], s: big }), glow: [x, y + 3.4, z, 9, 6, 4, 2] }
      : { x, z, fir: this.st.things.put('fir', x, y, z, 0, { far: 700, blob: [9.4 * s, 9.4 * s], s }), glow: [x, y + 3.2 * s, z, 9 * s, 7 * s, 5 * s, 2.6 * s], near: [T.put('sparks0', x, y, z, 0, o), T.put('sparks1', x, y, z, 0, o)], away: [T.put('glow0', x, y, z, 0, o), T.put('glow1', x, y, z, 0, o)] };
    this.light(this.trees[n].glow, true);
  }
  fell(t) {
    if (!t) return;
    for (const i of [...(t.near || []), ...(t.away || [])]) this.things.drop(i);
    this.st.things.drop(t.fir), this.light(t.glow, false);
  }
  /** Their two halves take turns, and from afar the bulbs are fewer and thicker. */
  shine() {
    const t = this.clock.now / 1000, now = Math.floor(t * 8), beat = now !== this.beat;
    this.beat = now;
    for (const tree of this.trees) if (tree?.near) {
      const near = this.close(tree.x, tree.z, this.few ? 90 : 160);
      if (near !== tree.is) tree.is = near, tree.near.forEach((i) => i && (i.on = near)), tree.away.forEach((i) => i && (i.on = !near)), this.things.cull(this.car.x, this.car.z, 1);
      if (beat) [tree.near, tree.away].forEach((l) => l.forEach((i, k) => i && ((i.lit = 0.72 + 0.4 * Math.sin(t * 1.7 + k * Math.PI)), i.on && this.things.paint(i))));
    }
  }
  /** People walk round them and a cab bumps into them. */
  guard(c) {
    for (const [x, z, s] of TREES) if (this.within(c, x, z)) this.block(c, x, z, 3.7 * s);
    const [x, z, h, big] = BOAT;
    if (this.within(c, x, z)) for (const u of [-1.3, 1.3]) this.block(c, x + Math.cos(h) * u * big, z + Math.sin(h) * u * big, 1.6 * big);
  }
  block(c, x, z, r) { c.d && (this.st.places.spot(c, x, z, r), this.stood.push([c.d, x, z])); }

  // ---------------------------------------------------------------- across the street
  /** Every place where something could hang. Whether there is room is seen when its houses are there. */
  plan() {
    const { nav } = this, S = (this.sites = []);
    const add = (x, z, dx, dz, fig, gap) => { if (!S.some((o) => Math.hypot(o.x - x, o.z - z) < gap * 0.7)) S.push({ x, z, dx, dz, fig, n: S.length, bag: null }); };
    for (const e of dressed(nav)) {
      const s = over(nav, e);
      const n = Math.max(1, Math.round((e.len - 14) / s[5]));
      for (let i = 0; i < n; i++) add(...nav.at(e, 7 + ((i + 0.5) / n) * (e.len - 14)), s[4], s[5]);
    }
    const [[ax, az], [bx, bz]] = ERMOU, l = Math.hypot(bx - ax, bz - az);
    for (let d = 6; d < l; d += 27) add(ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l, (bx - ax) / l, (bz - az) / l, ['star', 'bell', 'star', 'ship'][Math.floor(d / 27) % 4], 27);
  }
  /** Looks at one place: comes into reach, or falls out of it. */
  hang() {
    if (!this.sites) this.plan();
    let s, d;
    // what is far and has nothing up costs next to nothing, so a slow machine is round as soon as a fast one
    for (let n = 24; n--; ) {
      (s = this.sites[(this.at = (this.at + 1) % this.sites.length)]), (d = Math.hypot(this.car.x - s.x, this.car.z - s.z));
      if (d < this.reach ? !s.bag : s.bag && d > this.reach + 120) break;
    }
    if (s.bag && d > this.reach + 120) s.bag.forEach((t) => this.things.drop(t)), this.light(s.glow, false), (s.bag = s.glow = null);
    if (s.bag || d > this.reach) return;
    if (!this.built(s.x, s.z, 40)) return;
    // a little further along there may be room
    const q = [0, 5, -5, 10, -10][(s.tries = (s.tries ?? -1) + 1)], o = { ...s, x: s.x + s.dx * q, z: s.z + s.dz * q }, room = this.room(o);
    if (!room && s.tries < 4) return void this.at--;
    (s.bag = []), (s.tries = -1);
    if (!room) return;
    const { a, b, y, k, sides } = room, len = a + b, off = (a - b) / 2, x = o.x - s.dz * off, z = o.z + s.dx * off, h = Math.atan2(s.dz, s.dx), wide = len > 16, far = this.reach + 40;
    if (!this.put(s.bag, wide ? 'wide' : 'short', x, y, z, h, { s: [1, 1, len / (wide ? 23 : 11)], far })) return;
    this.put(s.bag, s.fig, x, y - len * 0.035 - 1.35 * k, z, h, { s: k, far: far + 60 });
    if (sides) for (const v of [-0.27, 0.27]) this.put(s.bag, 'flake', x - s.dz * len * v, y - len * 0.025 - 0.9, z + s.dx * len * v, h, { s: 0.62, far });
    if (this.k > 0.4) this.light((s.glow = [x, y - 1.5, z, 7, 2.3, 1.6, 0.8]), true);
  }
  /** From which wall to which, and how high: { a, b (metres right and left), y, k (how big the figure may be), sides (room for two more) }, or null. */
  room({ x, z, dx, dz }) {
    const wire = this.nav.nearest(x, z, 18, (e) => e.wire);
    let a = 99, b = 99, ta = 0, tb = 0;
    this.st.places.stage.walls(x, z, -dz, dx, 26, (t, top) => { if (t < a) (a = t), (ta = top); });
    this.st.places.stage.walls(x, z, dz, -dx, 26, (t, top) => { if (t < b) (b = t), (tb = top); });
    const len = a + b, k = len > 16 ? 1.45 : len < 9 ? 0.75 : 1, sag = len * 0.035, g = Math.max(this.city.H(x, z), this.city.H(x - dz * a, z + dx * a), this.city.H(x + dz * b, z - dx * b)), low = g + (wire ? LOW : FREE) + 2.4 * k + sag, y = Math.min(ta - 0.7, tb - 0.7, low + 0.8); // as low as it may: from a cab one sees little of the sky
    if (len > 36 || len < 6 || y < low) return null;
    let sides = len > 14;
    // the crowns of trees
    for (const c of this.city.around(x, z, 24)) for (const [tx, tz, top, r] of this.crown(c)) {
      const u = (tx - x) * dx + (tz - z) * dz, v = -(tx - x) * dz + (tz - z) * dx;
      if (Math.abs(u) > r + 0.4 || v > a || v < -b) continue;
      const mid = Math.abs(v - (a - b) / 2);
      if (top > y - sag - (mid < r + 1.4 * k ? 2.4 * k : 1.1)) return null;
      if (top > y - sag - 1.7 && Math.abs(mid - len * 0.27) < r + 0.8) sides = false;
    }
    return { a, b, y, k, sides };
  }
  /** Where the trees of a chunk are, how high and how wide; then their kind, the height of the ground and how large they are. */
  crown(c) {
    let l = this.crowns.get(c);
    if (l) return l;
    this.crowns.set(c, (l = []));
    for (const m of c.group.children) {
      const kind = m.isInstancedMesh ? this.city.trees.findIndex((k) => k.far === m.geometry) : -1, t = this.city.trees[kind];
      if (!t) continue;
      if (!t.far.boundingBox) t.far.computeBoundingBox();
      // near the cab a better model takes a tree's place, and its size here is 0: lod.js keeps where they all are
      const M = [...this.city.treeLods[kind].groups].find((g) => g.mesh === m)?.src ?? m.instanceMatrix.array, { min, max } = t.far.boundingBox;
      for (let k = 0; k < M.length; k += 16) {
        const w = Math.hypot(M[k], M[k + 2]), hi = Math.hypot(M[k + 4], M[k + 5], M[k + 6]);
        l.push([M[k + 12] + c.group.position.x, M[k + 14] + c.group.position.z, M[k + 13] + max.y * hi, Math.max(max.x, -min.x, max.z, -min.z) * w * 0.85, kind, M[k + 13], w]);
      }
    }
    return l;
  }

  // ---------------------------------------------------------------- what comes and goes with the details of a chunk
  follow() {
    const now = new Set();
    for (const c of this.city.chunks.values()) if (c.detail === 'on') {
      now.add(c.d);
      if (this.bags.has(c.d)) continue;
      const bag = [];
      this.bags.set(c.d, bag), this.guard(c), this.jobs.push(this.dress(c, c.d, bag));
    }
    for (const [d, bag] of this.bags) if (!now.has(d)) bag.gone = true, bag.forEach((t) => this.things.drop(t)), this.bags.delete(d);
  }
  *dress(c, d, bag) {
    yield* this.lamps(c, d, bag);
    if (this.nav.towns) yield* this.wind(c, bag);
    for (const [x, z] of this.nav.towns ? [...SQUARES, ...PLAZAS] : SQUARES) if (this.within(c, x, z)) yield* this.square(c, bag, x, z);
  }
  /** Figures on the poles of the avenues that are too wide for a rope, behind the lamp so that no bus can reach them. */
  *lamps(c, d, bag) {
    const { nav, city } = this, o = c.group.position;
    for (const m of d.group.children) {
      if (!m.isInstancedMesh || m.geometry !== city.lamp.metal) continue;
      const M = m.instanceMatrix.array;
      for (let k = 0, n = 0; k < M.length; k += 16) {
        yield;
        if (bag.gone) return;
        const x = M[k + 12] + o.x, z = M[k + 14] + o.z, l = Math.hypot(M[k], M[k + 2]), ax = M[k] / l, az = M[k + 2] / l;
        const e = nav.nearest(x, z, 16, (e) => e.main)?.e, name = e && nav.names[e.name]?.[0], fig = WIDE[name] || (nav.towns && COAST[name]);
        if (!fig || (this.few && n++ % 2)) continue;
        const px = x - ax * 0.95, pz = z - az * 0.95, y = M[k + 13] + 5.1;
        if (city.around(px, pz, 8).some((c) => this.crown(c).some(([tx, tz, top, r]) => top > y && Math.hypot(tx - px, tz - pz) < Math.min(r, 2.2)))) continue;
        this.put(bag, fig, px, y, pz, Math.atan2(az, ax) + Math.PI / 2, { s: 0.56, far: 230 });
      }
    }
  }
  /** Bulbs round the trunks of the streets that have them. */
  *wind(c, bag) {
    let n = 0;
    for (const [x, z, , , kind, y, w] of this.crown(c)) {
      yield;
      if (bag.gone) return;
      if (!TRUNKS[kind] || !WOUND.includes(this.nav.names[this.nav.nearest(x, z, 14, (e) => e.main)?.e.name]?.[0]) || (this.few && n++ % 2)) continue;
      this.put(bag, 'coil', x, y, z, (x * 7) % 6, { s: (TRUNKS[kind] * w) / 0.2, far: this.few ? 80 : 150 });
    }
  }
  /** One tree as tall as somebody, on the open part of a square. */
  *square(c, bag, ax, az) {
    const P = this.st.places;
    for (let r = 2; r < 40; r += 3) for (let a = 0; a < 6.28; a += 3 / r) {
      const x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r;
      yield;
      if (bag.gone) return;
      if (!this.nav.offRoad(x, z) || this.close(x, z, 9) || !P.clear(x, z, 1.5, 2.2) || !P.paved(x, z) || !P.seen(x, z)) continue;
      this.put(bag, 'small', x, P.y(x, z), z, a, { s: 1.15, far: 170, blob: [2.3, 2.3] });
      this.block(c, x, z, 0.9);
      return;
    }
  }
  /** places.js reads the balconies of a chunk anyway and offers some of them. */
  rail(d, x, y, z, h, len) {
    const bag = this.on && this.bags.get(d);
    if (bag && len < 6) this.put(bag, 'rail', x, y, z, h, { s: [1, 1, len], far: 100 });
  }
}
