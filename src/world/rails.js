// The tracks of the railway, on their ballast, as they lie beside the station and at Rouf.
import { liftAt, ROOM } from '../game/decks.js';
import { SMALL } from '../level.js';
import { GRANITE, PLAIN, STEEL } from './build.js';

const GAUGE = 0.7175, STONES = 0.17, HEAD = 0.31, ROAD = 0.018, CELL = 220, UP = [0, 1, 0]; // heights above the ground: ballast, rails, rails in a street

/** Metres inside a carriageway, or less than nothing. (tx, tz): which way the track goes; loose: how far a lane that runs along with it may reach under it. */
export function inRoad(nav, x, z, tx, tz, loose = 0) {
  let best = -9;
  for (const { e, k } of nav.hash.query(x - 12, z - 12, x + 12, z + 12)) {
    if (e.cls > 4) continue;
    const a = e.pts[k - 1], b = e.pts[k], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), m = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
    if (e.up && Math.abs(liftAt(e, e.cum[k - 1] + t * Math.sqrt(l2))) > ROOM) continue; // it goes under the tracks, or over them
    best = Math.max(best, e.hw - m - (loose && m > e.hw * 0.6 && Math.abs((dx * tx + dz * tz) / Math.sqrt(l2)) > 0.85 ? loose : 0));
  }
  return best;
}

/** tracks: from rail.json, in dm, every point from the one before it. */
export function layRailway(works, nav, H, tracks) {
  const cells = new Map();
  for (const flat of tracks) {
    const pts = [];
    for (let k = 0, x = 0, z = 0; k < flat.length; k += 2) (x += flat[k]), (z += flat[k + 1]), pts.push([x / 10, z / 10]);
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k - 1], pts[k]], key = Math.floor((a[0] + b[0]) / 2 / CELL) + ',' + Math.floor((a[1] + b[1]) / 2 / CELL), way = (i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ a, b, u: way(k - 1), w: way(k) });
    }
  }
  for (const list of cells.values()) {
    const [ox, oz] = list[list.length >> 1].a;
    works.add(ox, oz, (B) => {
      for (const { a, b, u, w } of list) {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = 2;
        let last = null;
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, tx = u[0] + (w[0] - u[0]) * t, tz = u[1] + (w[1] - u[1]) * t, low = Math.min(1, Math.max(0, inRoad(nav, x, z, tx, tz) + 0.6)); // 1 in a street
          const at = (v, y) => [x - tz * v - ox, H(x - tz * v, z + tx * v) + y, z + tx * v - oz], now = { at, low, s: long * t, n: [-tz, 0, tx] };
          if (last) {
            const strip = (v0, v1, y0, y1, nor, col, kind) => B.quad(last.at(v0, y0(last)), now.at(v0, y0(now)), now.at(v1, y1(now)), last.at(v1, y1(last)), nor, col, kind, [[last.s, v0], [now.s, v0], [now.s, v1], [last.s, v1]]);
            const bed = (o) => STONES * (1 - o.low) - 0.06 * o.low, foot = () => -0.02, top = (o) => HEAD + (ROAD - HEAD) * o.low;
            if (last.low < 1 || now.low < 1) strip(-1.35, 1.35, bed, bed, UP, 0x5d544a, GRANITE), strip(-1.75, -1.35, foot, bed, UP, 0x5d544a, GRANITE), strip(1.35, 1.75, bed, foot, UP, 0x5d544a, GRANITE);
            for (const v of [-GAUGE, GAUGE]) {
              strip(v - 0.036, v + 0.036, top, top, UP, 0xa7a199, STEEL);
              if (last.low < 1 || now.low < 1) for (const d of [-1, 1]) strip(v + d * 0.036, v + d * 0.05, top, bed, now.n.map((q) => q * d), 0x6a4a35, PLAIN);
            }
            if (!SMALL && last.low === 0 && now.low === 0) for (let s = 0.33; s < now.s - last.s; s += 0.66) {
              const f = s / (now.s - last.s), e = 0.12 / (now.s - last.s), P = (g, v) => { const p = last.at(v, STONES + 0.03), q = now.at(v, STONES + 0.03); return p.map((c, i) => c + (q[i] - c) * g); };
              B.quad(P(f - e, -1.25), P(f + e, -1.25), P(f + e, 1.25), P(f - e, 1.25), UP, 0x7d766b, PLAIN);
            }
          }
          last = now;
        }
      }
    }, SMALL ? 170 : 340, 0, list.map((o) => o.a));
  }
}
