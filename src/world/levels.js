// Streets that go under or over others. The city stands on one ground, H(x, z): a way is a stretch of street that leaves it, dy metres
// below or above, down a ramp, under a roof (or over a bridge) and up again. On its ramps the ground itself is gone, so whoever is there is on
// the way. Between them there are two floors, one above the other, and what counts is on which of them one was a moment ago.
// The pages, those who build the pieces of the city, and the city server all go by this. Which ways there are: tools/levels.mjs
import { SITES } from './levels.data.js';

export const KNOT = 5; // metres from one place where its shape is worked out to the next
export const SLAB = 0.9; // metres from the street above to the ceiling below
const WALL = 0.3, SOFT = 0.25; // how thick its walls are, and how much of a ramp the bend at either end takes
const APART = 2.2; // metres: whoever is further above or below is out of the way
const CELL = 8; // metres
const hyp = Math.hypot;

/** How far down a ramp is at t of its length, 0 to 1: it bends, falls evenly, and bends back. */
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < SOFT ? (t * t) / (2 * SOFT * (1 - SOFT)) : t > 1 - SOFT ? 1 - ((1 - t) * (1 - t)) / (2 * SOFT * (1 - SOFT)) : (t - SOFT / 2) / (1 - SOFT));
/** And how steep, as a share of its height over its length. */
export const STEEP = 1 / (1 - SOFT);

export class Way {
  constructor({ pts, at, deep, l, r, lanes }, site) {
    Object.assign(this, { at, deep, l, r, lanes, site, mate: null, knots: null });
    this.pts = [];
    this.cum = [0];
    for (let k = 0; k < pts.length; k += 2) {
      this.pts.push([pts[k] / 10, pts[k + 1] / 10]);
      const n = this.pts.length;
      if (n > 1) this.cum.push(this.cum[n - 2] + hyp(this.pts[n - 1][0] - this.pts[n - 2][0], this.pts[n - 1][1] - this.pts[n - 2][1]));
    }
    this.len = this.cum.at(-1);
    this.box = [1e9, 1e9, -1e9, -1e9];
    const M = Math.max(l, r) + 5, R = Math.ceil(M / CELL) + 1;
    for (const [x, z] of this.pts) this.box = [Math.min(this.box[0], x - M), Math.min(this.box[1], z - M), Math.max(this.box[2], x + M), Math.max(this.box[3], z + M)];
    // most who ask are in its box and yet nowhere near it: the squares of the map that it comes close to
    this.wide = Math.ceil((this.box[2] - this.box[0]) / CELL);
    this.close = new Uint8Array(this.wide * Math.ceil((this.box[3] - this.box[1]) / CELL));
    for (let s = 0; s < this.len + 2; s += 2) {
      const [x, z] = this.point(Math.min(s, this.len)), i = Math.floor((x - this.box[0]) / CELL), j = Math.floor((z - this.box[1]) / CELL);
      for (let q = Math.max(0, j - R); q <= j + R; q++) for (let p = Math.max(0, i - R); p <= Math.min(this.wide - 1, i + R); p++) if (hyp(p - i, q - j) <= R) this.close[q * this.wide + p] = 1;
    }
  }
  /** Metres above the street, s metres from where it begins. */
  dy(s) {
    const [a, b, c, d] = this.at;
    return this.deep * (s < b ? ease((s - a) / (b - a)) : s > c ? ease((d - s) / (d - c)) : 1);
  }
  /** Has it a roof there, or is it a bridge: is there another floor at the same place? */
  double(s) { return s > this.at[1] && s < this.at[2]; }
  /** The place on its middle line nearest to (x, z): [metres along, metres to the right], or null if it is not near. far: from however far away. */
  near(x, z, out = [], far = false) {
    const [x0, z0, x1, z1] = this.box;
    if (!far && (x < x0 || z < z0 || x >= x1 || z >= z1 || !this.close[Math.floor((z - z0) / CELL) * this.wide + Math.floor((x - x0) / CELL)])) return null;
    let best = 1e9;
    for (let k = 1; k < this.pts.length; k++) {
      const [ax, az] = this.pts[k - 1], dx = this.pts[k][0] - ax, dz = this.pts[k][1] - az, l = this.cum[k] - this.cum[k - 1], t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (l * l), 0), 1);
      const ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez;
      if (d < best) (best = d), (out[0] = this.cum[k - 1] + l * t), (out[1] = Math.sqrt(d) * (ez * dx - ex * dz < 0 ? -1 : 1));
    }
    return out;
  }
  /** Is (x, z) on it, or no more than m metres beside it? Then how far along. */
  on(x, z, m = 0) {
    const p = this.near(x, z, _p);
    return p && p[0] > this.at[0] && p[0] < this.at[3] && p[1] > -this.l - m && p[1] < this.r + m ? p[0] : null;
  }
  height(x, z) {
    return this.dy(this.near(x, z, _p, true)[0]);
  }
  /** Does it run along this whole street of the map? */
  holds(e) {
    return e.pts.every(([x, z]) => { const p = this.near(x, z, _p); return p && Math.abs(p[1]) < 0.15; });
  }
  /** A point of the map s metres along and o to the right, and the way it goes there. */
  point(s, o = 0) {
    let k = 1;
    while (k < this.pts.length - 1 && this.cum[k] < s) k++;
    const [ax, az] = this.pts[k - 1], [bx, bz] = this.pts[k], l = this.cum[k] - this.cum[k - 1], t = (s - this.cum[k - 1]) / l, dx = (bx - ax) / l, dz = (bz - az) / l;
    return [ax + (bx - ax) * t - dz * o, az + (bz - az) * t + dx * o, dx, dz];
  }
  /** Its shape, knot by knot: { s, x, z, nx, nz: to the right, dy, l, r: how far its edges are from the middle }. Two that run side by side share the space between them. */
  shape() {
    if (this.knots) return this.knots;
    const [a, b, c, d] = this.at, S = [];
    for (const [p, q] of [[a, b], [b, c], [c, d]]) for (let n = Math.max(1, Math.round((q - p) / KNOT)), k = S.length ? 1 : 0; k <= n; k++) S.push(p + ((q - p) * k) / n);
    return (this.knots = S.map((s) => {
      // the middle of a bend: the mean of the way before it and after it
      const [x, z] = this.point(s), [, , ux, uz] = this.point(Math.max(0, s - 1.5)), [, , vx, vz] = this.point(Math.min(this.len, s + 1.5)), n = hyp(ux + vx, uz + vz) || 1;
      const nx = -(uz + vz) / n, nz = (ux + vx) / n, m = this.mate?.near(x, z, [], true);
      return { s, x, z, nx, nz, dy: this.dy(s), l: m ? Math.min(this.l + 1, Math.abs(m[1]) / 2) : this.l, r: this.r };
    }));
  }
}
const _p = [];

export const WAYS = SITES.flatMap((site) => {
  const ways = site.ways.map((w) => new Way(w, site));
  if (site.pair) (ways[0].mate = ways[1]), (ways[1].mate = ways[0]);
  return (site.all = ways);
});

/** On which way somebody at (x, z) is: null on the ground. was: where they were a moment ago, or true if we only know that they are not on the ground. */
export function floor(x, z, was = null) {
  for (const w of WAYS) {
    const s = w.on(x, z, was === w ? 1.5 : 0);
    if (s !== null && (was === w || was === true || !w.double(s))) return w;
  }
  return null;
}
/** Notes on which floor somebody is, and how far from the ground that is. low: they have told us themselves whether they are not on it. */
export function stand(o) {
  const w = (o.deck = floor(o.x, o.z, o.low === undefined ? o.deck : o.low || null));
  o.lev = w ? w.height(o.x, o.z) : 0;
}
/** The ground as it is for them: H, or the way they are on. */
export const under = (o, H) => (o.deck ? (x, z) => H(x, z) + o.deck.height(x, z) : H);
/** Does one of them pass over the other? */
export const apart = (a, b) => Math.abs((a.lev || 0) - (b.lev || 0)) > APART;
/** Is this place of the street e on the same floor as somebody? Without anybody: on the ground. */
export function level(e, x, z, who) {
  if (!e.deck && !who?.deck) return true;
  const to = e.deck ? e.deck.height(x, z) : 0, at = who?.deck ? who.lev : 0;
  return Math.abs(to) < 1 ? Math.abs(at) < 1 || who.deck === e.deck : who?.deck === e.deck;
}

/** Is there a pavement or a lawn here since the street went below? */
export function laid(x, z) {
  const u = x * 10, v = z * 10;
  for (const t of new Set(WAYS.map((w) => w.site))) if (t.all.some((w) => x > w.box[0] - 5 && z > w.box[1] - 5 && x < w.box[2] + 5 && z < w.box[3] + 5)) for (const l of Object.values(t.lay)) for (const p of l) if (within(p, u, v)) return true;
  return false;
}
const within = (p, x, z) => {
  let side = 0;
  for (let i = 0; i < p.length; i += 2) { const a = (i + 2) % p.length, s = (p[a] - p[i]) * (z - p[i + 1]) - (p[a + 1] - p[i + 1]) * (x - p[i]); if (s * side < 0) return false; side ||= s; }
  return true;
};

/** What stops a cab: [ax, az, bx, bz, top, way, open]. Those on the way only mind its own walls. The others mind them where it is open to the sky, and what stands across it where the roof ends. */
export function walls(H) {
  const out = [];
  for (const w of WAYS) {
    const K = w.shape(), at = (k, o) => [k.x + k.nx * o, k.z + k.nz * o];
    const add = (a, b, open) => out.push([...a, ...b, H(...a) + 1, w, open]);
    for (let i = 1; i < K.length; i++) {
      const a = K[i - 1], b = K[i], open = !w.double((a.s + b.s) / 2);
      add(at(a, a.r), at(b, b.r), open), add(at(a, -a.l), at(b, -b.l), open);
    }
    if (w.deep < 0) for (const s of [w.at[1], w.at[2]]) { const k = K.find((q) => Math.abs(q.s - s) < 1e-6); out.push([...at(k, -k.l), ...at(k, k.r), H(k.x, k.z) + 1, null, true]); }
  }
  return out;
}
export { WALL };
