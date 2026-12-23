// What makes one house differ from the next: what people keep on their balconies, the forest of aerials on the roofs, painted and
// scarred side walls, arcades and open ground floors, scaffolding, houses left to fall down.
// Everything follows from the house's own number and place, so that everybody sees the same. Called by chunk.worker.js; the pictures are in pictures.js.
import { rnd } from '../../tools/geo.mjs';

export const PICTURES = { aerial: 15, cloth: 16, things: 17, crest: 18, mural: 19, advert: 20, glazing: 21, mural2: 22, ghost: 23, scaffold: 24 };
const X = PICTURES;
const PLANT = 7, PLAIN = 0, CLOTHS = [0x2f6b4a, 0xc9782f, 0xd8cbb0, 0x2f5c86, 0xb9b39f, 0xd9b25c, 0xe6e0d0, 0x7d8f86];

/** Inside a ring, or on its edge. */
export function within(p, ring) {
  let odd = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < 0.05) return true;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

/** Old houses nobody lives in: windows bricked up, bushes on the cornice. Whole numbers, because the wall shader does the same sum (materials.js). */
export const forsaken = (b) => b.style === 1 && ((b.seed & 255) * 37 + 11) % 100 < 9;
/** Houses behind scaffolding. */
export const works = (b) => b.style < 2 && b.levels > 1 && b.levels < 9 && (b.seed * 53 + b.area * 7) % 89 === 0;

/** Which bays of a balcony belong to one flat. */
export function flats(b, i, w) {
  const out = [];
  for (let k = w.b0; k < w.b1; ) {
    const left = w.b1 - k;
    let n = left < 4 ? left : 2 + Math.floor(rnd(b.seed + i, k, 91) * 2);
    if (left - n === 1) n++;
    out.push([k, k + n]), (k += n);
  }
  return out;
}

/** One floor's balcony, flat by flat. S: the wall, see facadeProps. */
export function lived(P, S, f, y, homes) {
  const { b, i, bay, at, N3, R3, D, awnings, awnLayer, awnCol, fine } = S, yr = y + 0.17, top = y + b.fh - 0.06;
  for (const [k0, k1] of homes) {
    const u0 = Math.max(k0 * bay, S.u0) + 0.02, u1 = Math.min(k1 * bay, S.u1) - 0.02, l = u1 - u0, h = (q) => rnd(b.seed + i * 131, f * 64 + k0, 400 + q);
    /** Something flat and upright: its middle, how far out, how high, and which part of its picture. */
    const put = (u, o, v, wide, high, layer, cell, col = 0xffffff) => {
      const m = Math.min(Math.max(u, u0 + wide / 2), u1 - wide / 2);
      P.quad(at(m - wide / 2, o, v), at(m + wide / 2, o, v), at(m + wide / 2, o, v + high), at(m - wide / 2, o, v + high), N3, layer, col).part((cell % 2) / 2, (cell >> 1) / 2, 0.5, 0.5);
    };
    if (k1 < S.last) P.quad(at(u1, D - 0.04, yr), at(u1, 0, yr), at(u1, 0, yr + 1.02 + 0.75 * (rnd(b.seed, 92) < 0.5)), at(u1, D - 0.04, yr + 1.02), R3, PLAIN, b.seed % 3 ? 0xd9d5cb : b.tint);
    if (fine && l > 2 && h(0) < 0.07) {
      // glazed in, for one more room
      const e = D - 0.07, low = yr + 0.95;
      P.quad(at(u0, e, low), at(u1, e, low), at(u1, e, top), at(u0, e, top), N3, X.glazing, 0xffffff, Math.max(1, Math.round(l / 2.2)), 1);
      P.quad(at(u1, e, low), at(u1, 0, low), at(u1, 0, top), at(u1, e, top), R3, X.glazing, 0xffffff, 0.5, 1);
      P.quad(at(u0, 0, low), at(u0, e, low), at(u0, e, top), at(u0, 0, top), [-R3[0], 0, -R3[2]], X.glazing, 0xffffff, 0.5, 1);
      continue;
    }
    if (awnings) {
      // rolled up, half out, all the way, or let down to the rail against the low sun
      const a = h(1), col = h(2) < 0.8 ? awnCol : CLOTHS[Math.floor(h(3) * CLOTHS.length)], r = l / 2.4, full = a < 0.3, half = a < 0.44, down = a < 0.62;
      if (full || half) {
        const out = (full ? D + 0.12 : D * 0.6) + 0.2 * h(4), drop = (full ? 0.6 : 0.3) + 0.5 * h(5), s = Math.hypot(out, drop), an = [(N3[0] * drop) / s, out / s, (N3[2] * drop) / s];
        P.quad(at(u0, out, top - drop), at(u1, out, top - drop), at(u1, 0.02, top), at(u0, 0.02, top), an, awnLayer, col, r, 1);
        P.quad(at(u0, out, top - drop - 0.2), at(u1, out, top - drop - 0.2), at(u1, out, top - drop), at(u0, out, top - drop), N3, awnLayer, col, r, 0.2);
      } else if (down) P.quad(at(u0, D + 0.03, yr + 0.55 + 0.7 * h(4)), at(u1, D + 0.03, yr + 0.55 + 0.7 * h(4)), at(u1, D * 0.86, top), at(u0, D * 0.86, top), N3, awnLayer, col, r, 1);
      else if (a < 0.86) P.quad(at(u0, 0.16, top - 0.16), at(u1, 0.16, top - 0.16), at(u1, 0.16, top), at(u0, 0.16, top), N3, awnLayer, col, r, 0.15);
    }
    // washing on a rack, or carpets and quilts over the rail
    const c = h(6);
    if (c < 0.1) put(u0 + l * h(7), D - 0.32, yr, 1.5, 1.5, X.cloth, c < 0.05 ? 0 : 1);
    else if (c < 0.17) put(u0 + l * h(7), D + 0.02, yr + 0.18, 1.7, 0.92, X.cloth, c < 0.135 ? 2 : 3);
    // table and chairs, a cupboard with the broom, a bicycle; a dish on the rail
    const t = h(8);
    if (t < 0.34) put(u0 + l * h(9), t < 0.13 ? D * 0.55 : 0.34, yr, 1.7, 1.7, X.things, t < 0.13 ? 0 : t < 0.26 ? 1 : 2);
    if (h(10) < 0.09) put(h(11) < 0.5 ? u0 : u1, D + 0.06, yr + 0.72, 0.95, 0.95, X.things, 3);
    // pots, and boxes of flowers along the rail
    const g = h(12);
    if (g < 0.16) {
      const a = u0 + 0.25 + h(13) * l * 0.3, m = Math.min(l - 0.5, 1.4 + 2 * h(14)), z = Math.min(u1 - 0.1, a + m), o = D + 0.02;
      for (let k = 0, n = Math.max(1, Math.round((z - a) / 1.1)); k < n; k++) P.quad(at(a + ((z - a) * k) / n, o, yr + 0.66), at(a + ((z - a) * (k + 1)) / n, o, yr + 0.66), at(a + ((z - a) * (k + 1)) / n, o, yr + 1.24), at(a + ((z - a) * k) / n, o, yr + 1.24), N3, PLANT, k % 2 ? 0xffffff : 0xdfe6cf).part(k % 2 ? 0.2 : 0.16, 0.3, 0.64, 0.6);
    }
    for (let k = k0; k < k1; k++) {
      const q = rnd(b.seed + k * 7, i, f + 20);
      if (q > 0.3) continue;
      const u = Math.min(u1 - 0.4, Math.max(u0 + 0.4, (k + 0.3 + q) * bay)), s = 0.36 + q * 0.9, o = D - 0.3;
      P.quad(at(u - s, o, yr + 0.22), at(u + s, o, yr + 0.22), at(u + s, o, yr + 0.22 + s * 2), at(u - s, o, yr + 0.22 + s * 2), N3, PLANT, q < 0.1 ? 0xd6dcc4 : 0xffffff);
      P.quad(at(u - 0.2, o + 0.12, yr), at(u + 0.2, o + 0.12, yr), at(u + 0.2, o + 0.12, yr + 0.32), at(u - 0.2, o + 0.12, yr + 0.32), N3, PLAIN, q < 0.2 ? 0xb4653f : 0xcfc9bc);
    }
  }
}

/** Aerials on the roof and on the stair house (c its middle; r, n along and across), a tank, a railing: what Athens has instead of a skyline. */
export function rooftop(P, b, c, r, n, ring) {
  const h = (q) => rnd(b.seed, q, 430), count = 2 + Math.floor(h(1) * 3 + Math.min(3, b.area / 160));
  for (let k = 0; k < count; k++) {
    const u = k ? (h(10 + k) - 0.5) * 11 : 0.9, v = k ? (h(20 + k) - 0.5) * 7 : 0, x = c[0] + r[0] * u + n[0] * v, z = c[1] + r[1] * u + n[1] * v;
    if (k && !within([x, z], ring)) continue;
    const y = b.top + (Math.abs(u) < 1.6 && Math.abs(v) < 1.3 ? 2.5 : 0), a = h(30 + k) * 3.1, dx = Math.cos(a) * 0.95, dz = Math.sin(a) * 0.95, high = 2.9 + 1.5 * h(40 + k);
    P.quad([x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + high, z + dz], [x - dx, y + high, z - dz], [Math.sin(a), 0, -Math.cos(a)], X.aerial, 0xffffff).part(Math.floor(h(50 + k) * 2) / 2, 0, 0.5, 1);
  }
  if (h(2) < 0.3) {
    const x = c[0] - r[0] * 2.6 - n[0] * 0.4, z = c[1] - r[1] * 2.6 - n[1] * 0.4;
    if (within([x, z], ring)) P.box([x, b.top + 0.5, z], r, n, 0.75, 0.5, 1.05, PLAIN, h(3) < 0.5 ? 0xe4e2da : 0x5b7fa0);
  }
}

/** What there is to see on a wall without windows, where it stands higher than the house next door: a painting, an advert from fifty years ago,
    or the rooms of the house that stood there. */
export function sideWalls(P, b, all, fine) {
  if (b.style > 2 || b.levels < 5) return;
  const ring = b.rings[0];
  ring.forEach((A, i) => {
    if (A[2]) return;
    const B = ring[(i + 1) % ring.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]), q = rnd(b.seed, i, 230);
    if (len < 7.5 || q > 0.6) return;
    const r = [(A[0] - B[0]) / len, (A[1] - B[1]) / len], n = [-r[1], r[0]];
    let low = -1e9;
    for (const s of [0.12, 0.5, 0.88]) {
      const p = [B[0] + r[0] * len * s + n[0] * 0.8, B[1] + r[1] * len * s + n[1] * 0.8], next = all.find((o) => o !== b && Math.abs(o.rings[0][0][0] - p[0]) < 90 && Math.abs(o.rings[0][0][1] - p[1]) < 90 && within(p, o.rings[0]));
      if (!next?.up) return; // next door is in another piece
      low = Math.max(low, next.top + (next.style === 1 ? 1.6 : next.parapet));
    }
    const y0 = low + 0.3, room = b.eave - 0.3 - y0;
    if (room < 4.5) return;
    const picture = (w, h, y, layer, part, o = 0.05) => {
      const u = (len - w) / 2, at = (a, v) => [B[0] + r[0] * a + n[0] * o, v, B[1] + r[1] * a + n[1] * o];
      P.quad(at(u, y), at(u + w, y), at(u + w, y + h), at(u, y + h), [n[0], 0, n[1]], layer, 0xffffff).part(...part);
    };
    const k = rnd(b.seed, i, 231);
    if (q < 0.24 && room > 8 && len > 8) {
      const h = Math.min(room, (len - 0.8) * 1.9, 21), w = Math.min(len - 0.8, h * 0.62), pick = Math.floor(k * (fine ? 4 : 2));
      picture(w, h, y0 + (room - h) * 0.6, pick < 2 ? X.mural : X.mural2, [(pick % 2) / 2, 0, 0.5, 1]);
    } else if (q < 0.36) {
      const s = Math.min(room, len - 1, 9), pick = Math.floor(k * 4);
      picture(s, s, y0 + (room - s) * 0.8, X.advert, [(pick % 2) / 2, (pick >> 1) / 2, 0.5, 0.5]);
    } else if (fine) {
      const w = Math.min(len - 0.6, 9.5), h = Math.min(room, w * 1.5);
      picture(w, h, y0 - 0.2, X.ghost, [k < 0.5 ? 0 : 0.5, 0, 0.5, h / (w * 1.5)]);
    }
  });
}

/** Tubes, planks and a net before a wall. */
export function scaffold(P, at, len, foot, top, N3, R3, net) {
  const O = 1.45, y = foot + 2.3, rows = Math.max(1, Math.round((top - y) / 2)), high = rows * 2;
  P.quad(at(-0.2, O, y), at(len + 0.2, O, y), at(len + 0.2, O, y + high), at(-0.2, O, y + high), N3, X.scaffold, net, Math.max(1, Math.round(len / 2.5)), rows);
  for (const [u, s] of [[-0.2, -1], [len + 0.2, 1]]) P.quad(at(u, 0.4, y), at(u, O, y), at(u, O, y + high), at(u, 0.4, y + high), [R3[0] * s, 0, R3[2] * s], X.scaffold, net, 0.4, rows);
  for (let k = 0; k <= rows; k++) P.quad(at(-0.2, 0.35, y + k * 2), at(len + 0.2, 0.35, y + k * 2), at(len + 0.2, O, y + k * 2), at(-0.2, O, y + k * 2), [0, -1, 0], 13, 0xc9b08a, len / 2, 1);
  for (let u = 0; u <= len + 0.01; u += len / Math.max(1, Math.round(len / 2.5))) for (const o of [0.45, O]) P.thin(at(u, o, foot), at(u, o, y + (o < 1 ? high : 0)), 0.03, N3, R3, 0x9aa0a2);
}

const DEEP = { stoa: 2.9, open: 4.6 };
/** An arcade before the shops of a big street, or a house on columns in a quiet one: which bays of wall i are open, and how deep. Only on flat ground, only where the house is deep enough.
    The wall that stops a car stays where it was. */
export function recess(b, i, w, len, H, ox, oz) {
  if (b.levels < 4 || b.rings.length > 1 || w.flag !== 1 || len < 7.5 || (b.style !== 0 && b.style !== 2)) return null;
  const ring = b.rings[0], A = ring[i], B = ring[(i + 1) % ring.length], busy = A[3], q = rnd(b.seed, 240);
  const kind = busy >= 2 && b.levels >= 6 && q < 0.26 ? 'stoa' : busy === 0 && b.style === 0 && b.levels < 9 && q > 0.72 ? 'open' : null;
  if (!kind) return null;
  // the longest front only: two of them would meet at the corner
  for (let k = 0; k < ring.length; k++) if (k !== i && ring[k][2] === 1) { const C = ring[(k + 1) % ring.length], l = Math.hypot(C[0] - ring[k][0], C[1] - ring[k][1]); if (l > len || (l === len && k < i)) return null; }
  const r = [(A[0] - B[0]) / len, (A[1] - B[1]) / len], n = [-r[1], r[0]], deep = DEEP[kind], bay = len / w.n;
  // open to the side where the next house begins, closed at a corner
  const next = ring[(i + 1) % ring.length][2], prev = ring[(i + ring.length - 1) % ring.length][2], k0 = next && w.n > 3 ? 1 : 0, k1 = w.n - (prev && w.n > 3 ? 1 : 0);
  for (const u of [k0 * bay + 0.1, len / 2, k1 * bay - 0.1]) {
    const at = (o) => [B[0] + r[0] * u + n[0] * o, B[1] + r[1] * u + n[1] * o], p = at(0.4);
    if (Math.abs(H(ox + p[0], oz + p[1]) + 0.14 - b.y) > 0.3 || !within(at(-deep - 1.5), ring) || !within(at(-deep / 2), ring)) return null;
  }
  return { kind, k0, k1, deep, high: kind === 'stoa' ? 3.05 : 2.75 };
}
