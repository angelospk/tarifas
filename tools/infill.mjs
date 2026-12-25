// The houses that nobody has. Between Νίκαια and Δραπετσώνα every third plot behind a pavement is empty on the map: neither OpenStreetMap nor Microsoft (unmapped.mjs) saw the low houses
// of the refugees of 1922, one or two floors under a tiled roof with a yard and a stair outside, or what their grandchildren built on top. So these are made up.
// They stand in the first row behind the pavement of a street with a name, among houses that the map knows, where the satellite sees a town and not trees or grass. The streets stay as they are.
// By chunk-worker.mjs each says with its front wall that it is one of them, and how deep its yard is: src/world/lowly.js builds the rest.
import fs from 'node:fs';
import pngjs from 'pngjs';
import * as G from './geo.mjs';

const TOWN = 50, SEA = 80, STEP = 10; // the satellite's word for built or paved ground and for water, and how many metres a pixel is
const CLEARING = 6; // pixels: a smaller patch of green is the trees of a street
const ROUND = 80, SOME = 5, HOUSE = 500; // houses of the map that a plot needs near it: within how many metres, how many, and no larger than that
const ALONE = [[5, 200, 45], [3, 600, 12], [4, 0, 9], [6, 0, 30], [2, 1500, 12]]; // what has ground of its own about it: style (build-map.mjs), from how many square metres, how many metres
const YARD = 5, PLOT = 8.5; // metres: a house of the map that stands so close behind has this plot as its garden, and a gap between two of them that is narrower is where they park
const MISSING = [60, 8, 0.4]; // a few single gaps are real ones. Within how many metres, how many have to be made up, and what share of all that stand there: as in unmapped.mjs
const TRY = 0.25, LET = 0.3; // metres from one try to the next, and how much a plot may lie over the house next door
const hyp = Math.hypot, boxOf = (r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
const far = ([x, z], [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return hyp(ax + dx * t - x, az + dz * t - z); };
/** Does the line from a to b touch the box? */
function crosses([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    const a = (lo - p) / d, b = (hi - p) / d;
    (t0 = Math.max(t0, Math.min(a, b))), (t1 = Math.min(t1, Math.max(a, b)));
  }
  return t0 <= t1;
}
/** ring, the box round it, and those of its sides that are of any interest. */
const over = ([ring, bb, sides], box) => bb[0] < box[2] && bb[2] > box[0] && bb[1] < box[3] && bb[3] > box[1] && (sides.some(([a, b]) => crosses(a, b, box)) || G.pointInRing(box[0], box[1], ring));
/** How far the line from a to b stays from the box. */
const apart = (a, b, [x0, y0, x1, y1]) => (crosses(a, b, [x0, y0, x1, y1]) ? 0 : Math.min(...[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => far(p, a, b)), ...[a, b].map(([x, y]) => hyp(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)))));

/** What the satellite saw (ESA WorldCover 2021): a grey picture whose first pixel is the square at x0, z0. Gives the places where something grows, those that are more than a tree or two. */
export function greenery(file, [x0, z0] = [-9500, -7000]) {
  const { width, height, data } = pngjs.PNG.sync.read(fs.readFileSync(file)), wild = new Uint8Array(width * height);
  for (let k = 0; k < wild.length; k++) wild[k] = data[k * 4] === TOWN || data[k * 4] === SEA || !data[k * 4] ? 0 : 1;
  const seen = new Uint8Array(wild.length);
  for (let k = 0; k < wild.length; k++) {
    if (!wild[k] || seen[k]) continue;
    const all = [k];
    seen[k] = 1;
    for (let n = 0; n < all.length; n++) for (const [d, there] of [[-1, all[n] % width > 0], [1, all[n] % width < width - 1], [-width, true], [width, true]]) { const q = all[n] + d; if (there && wild[q] && !seen[q]) (seen[q] = 1), all.push(q); }
    if (all.length < CLEARING) for (const q of all) wild[q] = 0;
  }
  return (x, z) => { const i = Math.floor((x - x0) / STEP), j = Math.floor((z - z0) / STEP); return i >= 0 && j >= 0 && i < width && j < height && !!wild[j * width + i]; };
}

/** edges: the streets, with their final width. houses: a Hash with all houses so far. streets, ways, grounds, ours: as for unmapped.mjs. green: is a place one where something grows?
    kind: what is built at a place, or nothing: see REFUGEES. Gives houses as build-map.mjs has them, each with own: { wall: which side is the front, back: how deep the yard before it is }. */
export function infill({ edges, houses, streets, ways, grounds, green, kind, ours }) {
  const lines = new G.Hash(40), shut = new G.Hash(40), taken = new G.Hash(40), seeds = new G.Hash(400), towns = new Map(), out = [], count = { green: 0, islands: 0, 'left empty': 0 };
  for (const [pts, r] of ways) for (let k = 1; k < pts.length; k++) { const bb = boxOf([pts[k - 1], pts[k]]); lines.insert(bb[0] - r, bb[1] - r, bb[2] + r, bb[3] + r, [pts[k - 1], pts[k], r]); }
  for (const r of grounds) shut.insert(...boxOf(r), r);
  for (const b of new Set([...houses.m.values()].flat())) seeds.insert(b.cx, b.cz, b.cx, b.cz, b);
  const near = (h, [x0, z0, x1, z1], m = 0) => [...h.query(x0 - m, z0 - m, x1 + m, z1 + m)];
  /** Is there a town here, and nothing that keeps its distance? Asked once for every few metres. */
  const lived = ([x, z]) => {
    const key = Math.round(x / 4) * 1e5 + Math.round(z / 4);
    if (!towns.has(key)) {
      const round = near(houses, [x, z, x, z], ROUND);
      towns.set(key, round.filter((b) => b.area < HOUSE && b.style < 2 && hyp(b.cx - x, b.cz - z) < ROUND).length >= SOME
        && !round.some((b) => ALONE.some(([style, area, m]) => b.style === style && b.area > area && b.rings[0].some((a, i) => far([x, z], a, b.rings[0][(i + 1) % b.rings[0].length]) < m))));
    }
    return towns.get(key);
  };
  let id = 0;
  // the wide streets first, whose houses are the ones at the corners
  for (const e of edges.filter((e) => e.main && e.cls <= 5 && e.name && !e.up).sort((a, b) => (b.lanes || 0) - (a.lanes || 0) || a.cls - b.cls || a.i - b.i)) for (let k = 1; k < e.pts.length; k++) {
    const [a, b] = [e.pts[k - 1], e.pts[k]], l = hyp(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], F = e.hw + e.walk + 0.05;
    if (l < 8 || ![a, b].some((p) => ours(...p))) continue;
    for (const side of [1, -1]) {
      // u along the street and o away from it: seen like that every plot is an upright box
      const n = [-d[1] * side, d[0] * side], at = (u, o) => [a[0] + d[0] * u + n[0] * o, a[1] + d[1] * u + n[1] * o], to = ([x, z]) => [(x - a[0]) * d[0] + (z - a[1]) * d[1], (x - a[0]) * n[0] + (z - a[1]) * n[1]], strip = boxOf([at(0, F), at(l, F), at(l, F + 17), at(0, F + 17)]);
      const flat = (r) => { const ring = r.map(to), all = [-1, F - 1, l + 1, F + 24]; return [ring, boxOf(ring), ring.map((a, i) => [a, ring[(i + 1) % ring.length]]).filter(([a, b]) => crosses(a, b, all))]; }, [mapped, stand] = [near(houses, strip, YARD).map((b) => b.rings[0]), [...near(shut, strip), ...near(taken, strip).map((b) => b.plot)]].map((l) => l.map(flat));
      const line = (a, b, m, other) => { const p = to(a), q = to(b); return [p, q, m, other, Math.min(p[0], q[0]) - m, Math.max(p[0], q[0]) + m]; }; // the last two: where along the street it is in the way at all
      const by = near(streets, strip, 16).map(({ e: o, k }) => line(o.pts[k - 1], o.pts[k], o.hw + o.walk + 0.02, o !== e && o.cls <= 5)), all = [...by, ...near(lines, strip).map(([a, b, r]) => line(a, b, r))];
      /** Whether nothing is in the way on this stretch, so deep. */
      const free = (u0, u1, deep) => {
        const box = [u0 + LET, F + LET, u1 - LET, F + deep - LET], more = [box[0], box[1], box[2], F + deep + YARD];
        return !mapped.some((r) => over(r, more)) && !stand.some((r) => over(r, box)) && !all.some((o) => o[4] < box[2] && o[5] > box[0] && apart(o[0], o[1], box) < o[2]);
      };
      for (let u = 0.6, row = false; u < l - 5; ) {
        const s = (Math.imul(id, 7919) + Math.round(a[0] * 7 + a[1] * 13)) & 0x7fff, r = (q) => G.rnd(s, q), mid = at(u + 4, F + 5), K = ours(...mid) && kind(...mid);
        if (!K || !lived(mid)) { u += 4; continue; }
        const { wide: [w0, w1], deep: [d0, d1], gap, set, garden } = K, back = r(2) < set ? garden[0] + (garden[1] - garden[0]) * r(3) : 0, w = [w0 + (w1 - w0) * r(1), w0 + 0.5], D = [d0 + (d1 - d0) * r(4), 6.5];
        if (!row && !free(u, u + PLOT, D[1])) { u += TRY; continue; }
        let next = 0;
        for (const [W, T] of [[w[0], D[0]], [w[0], D[1]], [w[1], D[0]], [w[1], D[1]]]) {
          const z = back + T, box = [u, F, u + W + gap, F + z];
          if (u + W > l - 0.4 || !free(u, u + W + gap, z)) continue;
          id++, (next = W + gap + 0.02);
          // a corner with streets on all sides is a square, or the island in a junction
          if ([[u - 5, F, u, F + z], [u + W, F, u + W + 5, F + z], [u, F + z, u + W, F + z + 5]].every((side) => by.some(([p, q, m, other]) => other && apart(p, q, side) < m))) { count.islands++; break; }
          if ([[0.5, 0.5], [0.2, 0.8], [0.8, 0.8]].filter(([p, q]) => green(...at(u + W * p, F + z * q))).length > 1) { count.green++; break; }
          if (r(5) < 0.07) { count['left empty']++; break; } // the cousins in Melbourne have not signed
          const front = [at(u, F + back), at(u + W, F + back)], ring = [...front, at(u + W, F + z), at(u, F + z)], plot = [at(box[0], box[1]), at(box[2], box[1]), at(box[2], box[3]), at(box[0], box[3])], [cx, cz] = at(u + W / 2, F + back + T / 2);
          if (G.ringArea(ring) < 0) ring.splice(0, 4, ring[1], ring[0], ring[3], ring[2]);
          let seed = s % 32749;
          for (const known = new Set(near(seeds, [cx, cz, cx, cz], 300).map((h) => h.seed)); known.has(seed); ) seed = (seed + 1) % 32749; // houses are told apart by it
          const made = { id: `i${id}`, rings: [ring], cx, cz, area: W * T, seed, name: '', bb: boxOf(ring), plot, own: { wall: 0, back }, ...K.house({ r, busy: e.cls <= 2 ? 2 : e.cls === 3 || e.lanes > 1 ? 1 : 0, area: W * T, cx, cz }) };
          out.push(made), taken.insert(...boxOf(plot), made), seeds.insert(cx, cz, cx, cz, made), stand.push(flat(plot));
          break;
        }
        (row = next > 0), (u += next || TRY);
      }
    }
  }
  const [m, some, share] = MISSING, all = [houses, taken].map((h, k) => { const at = new G.Hash(m); for (const b of k ? out : new Set([...h.m.values()].flat())) if (k || b.area > 40) at.insert(b.cx, b.cz, b.cx, b.cz, b); return at; });
  const kept = out.filter(({ cx, cz }) => { const [old, made] = all.map((h) => near(h, [cx, cz, cx, cz], m).filter((b) => hyp(b.cx - cx, b.cz - cz) < m).length); return made >= some && made >= share * (made + old); });
  return { houses: kept, count: { ...count, scattered: out.length - kept.length } };
}

const low = (levels, r) => 3.4 + (levels > 1 ? 3 * (levels - 1) : 0.4 * r(12));
/** Two or three rooms side by side, wall to wall, and what was put on top of them later. */
const REFUGEES = { wide: [5.5, 9.5], deep: [7.5, 11], gap: 0, set: 0.3, garden: [1.9, 3.1], house({ r, busy }) {
  const t = r(10), levels = busy ? (t < 0.25 ? 1 : t < 0.65 ? 2 : t < 0.85 ? 3 : 4) : t < 0.36 ? 1 : t < 0.8 ? 2 : t < 0.94 ? 3 : 4;
  return { levels, style: levels < 3 && r(11) < 0.55 ? 1 : 0, height: low(levels, r) };
} };
const WEST = -4750; // the Kifisos. East of it the map has the houses, and a gap between two is a garden
/** What is built at a place. */
export const kindAt = (x) => (x < WEST ? REFUGEES : null);
