// The tram on the map: two tracks from the southern edge to Syntagma, their stops, and which traffic lights have to let it pass.
// The map draws the tracks beside or between the lanes; our streets are often a little wider than the real ones, so the tracks move over
// until they are clear of the kerb, and only cross a street where they really do.
import * as G from './geo.mjs';
import { atOnce } from '../src/breathe.js';
import { liftAt, ROOM } from '../src/game/decks.js';
import { EVERY, LONG, Rail, Trams } from '../src/game/tram.js';

const P = (p) => [G.toX(p.lon), G.toZ(p.lat)];
const STEP = 4, HALF = 1.45; // metres: from one point to the next; from the middle of a track to a lane
const PASS = 2.8, APART = 3.1, EDGE = 1.32; // and from there to the edge of a platform
// between the middles of the two tracks
const TO = { Σύνταγμα: ['ΣΥΝΤΑΓΜΑ', 'SYNTAGMA'], Πικροδάφνη: ['ΠΙΚΡΟΔΑΦΝΗ', 'PIKRODAFNI'] };
const LATIN = { Φίξ: 'Fix', Φιξ: 'Fix', Σύνταγμα: 'Syntagma', Ζάππειο: 'Zappeio', Βουλιαγμένης: 'Leof. Vouliagmenis', Κασομούλη: 'Kasomouli', 'Νέος Κόσμος': 'Neos Kosmos', Μπακνανά: 'Baknana', Αιγαίου: 'Aigaiou' };

const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const even = (pts) => { const R = new Rail(pts), n = Math.round(R.len / STEP); return Array.from({ length: n + 1 }, (_, k) => R.at((R.len * k) / n).slice(0, 2)); };

/** near(x, z, R): the pieces { e, k } of streets round a place. inB(x, z): is there a house. nodes: of the street network, with their lights. */
export function tram(els, around) {
  const way = new Map(els.filter((e) => e.type === 'way' && e.geometry).map((e) => [e.id, e])), node = new Map(els.filter((e) => e.type === 'node').map((e) => [e.id, e]));
  const routes = els.filter((e) => e.type === 'relation' && e.tags?.route === 'tram' && e.members), up = routes.find((r) => r.tags.to === 'Σύνταγμα'), down = routes.find((r) => r.tags.from === 'Σύνταγμα' && r.tags.to === up?.tags.from);
  if (!up || !down) return null;
  const line = (r) => {
    const pts = [];
    for (const m of r.members) {
      const w = m.type === 'way' && way.get(m.ref);
      if (w?.tags?.railway === 'tram') for (const p of w.geometry.map(P)) if (!pts.length || Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) > 0.05) pts.push(p);
    }
    return pts;
  };
  const inside = (p) => p[1] < G.Z0 + G.NCZ * G.CHUNK - 8 && p[0] > G.X0 + 8;
  let a = line(up), b = line(down);
  a = a.slice(a.findLastIndex((p) => !inside(p)) + 1);
  const cut = b.findIndex((p) => !inside(p));
  if (cut > 0) b = b.slice(0, cut);
  // it leaves from where it has arrived, and goes over to the other track by the points just after the stop
  const points = els.filter((e) => e.type === 'way' && e.tags?.service === 'crossover').map((e) => e.geometry.map(P)), end = a.at(-1);
  let best = null;
  for (const g of points) for (const c of [g, g.slice().reverse()]) {
    const i = a.findLastIndex((p) => d(p, c[0]) < 0.5), j = b.findIndex((p) => d(p, c.at(-1)) < 0.5);
    if (i > 0 && j > 0 && d(a[i], end) < 150 && (!best || i > best.i)) best = { i, j, c };
  }
  if (best) b = [...a.slice(best.i).reverse(), ...best.c.slice(1), ...b.slice(best.j + 1)];
  const lines = [a, b].map(even), { moved } = settle(lines, best ? new Rail(a.slice(best.i)).len : 0, around), rails = lines.map((L) => new Rail(L));
  const stops = [up, down].map((r, l) => r.members.flatMap((m) => {
    const n = m.type === 'node' && /^stop/.test(m.role) && node.get(m.ref);
    return n?.tags?.name && inside(P(n)) ? [{ at: P(n), name: n.tags.name.replace('Φίξ', 'Φιξ'), latin: LATIN[n.tags.name] || n.tags['name:en'] || '', end: d(P(n), l ? lines[1][0] : lines[0].at(-1)) < 40 && (l ? 'first' : 'last') }] : [];
  }));
  return finish(els, around, lines, rails, stops, [up, down].map((r) => ({ to: TO[r.tags.to]?.[0] || '', latin: TO[r.tags.to]?.[1] || '' })), moved);
}

/** Off the lanes, off the walls, apart from each other. What is evened out is how far every point has moved, so that bends stay as they are. shared: so many metres at the start of
    the second line are the same rails as the end of the first one, and last: the other way about. pins: points [x, z] that have their place already. more: so many more turns that only see to it that two trams can pass each other. */
function settle(lines, shared, { near, inB }, last = 0, pins = [[], []], more = 0) {
  const first = lines.map((L) => L.map((p) => p.slice())), shift = lines.map((L, l) => L.map((p, k) => (pins[l][k] ? [pins[l][k][0] - p[0], pins[l][k][1] - p[1]] : [0, 0]))), around = [[], []], others = [[], []];
  const move = (l) => (lines[l] = first[l].map((p, k) => [p[0] + shift[l][k][0], p[1] + shift[l][k][1]]));
  if (pins.some((l) => l.length)) move(0), move(1);
  for (let turn = 0; turn < 260 + more; turn++) lines.forEach((L, l) => {
    const only = turn >= 260, apart = only ? PASS : APART, cells = new Map(), key = (x, z) => Math.floor(x / 14) * 100003 + Math.floor(z / 14); // the other line, in squares
    if (turn % 6 === 0) lines[1 - l].forEach(([x, z], i) => { const k = key(x, z); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); });
    const D = shift[l], n = L.length - 1, free = n * STEP - shared, now = L.map((p, k) => {
      const o = L[Math.max(0, k - 1)], q = L[Math.min(n, k + 1)], t = d(o, q) || 1, tx = (q[0] - o[0]) / t, tz = (q[1] - o[1]) / t, ending = l ? k * STEP < shared + 25 || k * STEP > n * STEP - last - (last && 25) : k * STEP > free - 25 || k * STEP < last + (last && 25);
      let v = 0; // sideways: that is the only way it can move
      const push = (x, z, by) => (v += (-x * tz + z * tx) * by);
      if (turn % 6 === 0) around[l][k] = [...near(p[0], p[1], 16)].filter(({ e }) => e.cls < 5);
      if (!only) for (const { e, k: i } of around[l][k]) {
        const A = e.pts[i - 1], B = e.pts[i], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, u = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dz) / l2;
        if (u < 0 || u > 1 || Math.abs((dx * tx + dz * tz) / Math.sqrt(l2)) < 0.85) continue;
        const ex = p[0] - A[0] - dx * u, ez = p[1] - A[1] - dz * u, m = Math.hypot(ex, ez), want = e.hw + HALF;
        if (m < want && m > 0.3) push(ex / m, ez / m, (want - m) * 0.3);
      }
      for (let r = 0.6; r < 2.3; r += 0.8) for (const s of [-1, 1]) if (!only && inB(p[0] - tz * s * r, p[1] + tx * s * r)) push(tz * s, -tx * s, 0.4);
      let nb = apart, at = null;
      if (turn % 6 === 0) {
        const list = (others[l][k] = []);
        for (const x of [-14, 0, 14]) for (const z of [-14, 0, 14]) for (const i of cells.get(key(p[0] + x, p[1] + z)) || []) { const c = lines[1 - l][i]; if (Math.abs(c[0] - p[0]) < 14 && Math.abs(c[1] - p[1]) < 14) list.push(i); }
        list.sort((a, b) => a - b);
      }
      if (!ending) for (const i of others[l][k]) { const c = lines[1 - l][i], m = d(p, c); if (m < nb && m > 0.05) (nb = m), (at = c); }
      if (at) push((p[0] - at[0]) / nb, (p[1] - at[1]) / nb, (apart - nb) * 0.8);
      v = Math.max(-0.6, Math.min(0.6, v));
      return [D[k][0] - tz * v, D[k][1] + tx * v];
    });
    shift[l] = now.map((p, k) => { const o = now[Math.max(0, k - 1)], q = now[Math.min(n, k + 1)]; return [p[0] * 0.5 + (o[0] + q[0]) * 0.25, p[1] * 0.5 + (o[1] + q[1]) * 0.25]; });
    pins[l].forEach((p, k) => (shift[l][k] = [p[0] - first[l][k][0], p[1] - first[l][k][1]]));
    if (l) for (let k = 0; k * STEP < shared; k++) shift[1][k] = shift[0][lines[0].length - 1 - k].slice(); // the same rails
    if (l && last) { for (let k = 0; k * STEP < last; k++) shift[0][k] = shift[1][lines[1].length - 1 - k].slice(); move(0); }
    move(l);
  });
  return { moved: Math.max(...lines.flatMap((L, l) => L.map((p, k) => d(p, first[l][k])))), first };
}

/** halts: for every line its stops { at, name, latin, end: is it at the 'first' or 'last' end of the line }; bare: for every line where it has no rails of its own, [from, to] in metres. */
function finish(els, { near, inB, nodes, raise }, lines, rails, halts, signs, moved, bare = []) {
  const other = (l) => l ^ 1, own = (l, s) => !bare[l]?.some(([a, b]) => s >= a && s <= b);
  // ---- stops, and on which side their platform lies
  const nearest = (R, x, z) => { let m = 1e9, at = 0; for (let s = 0; s <= R.len; s += 1) { const p = R.at(s), q = Math.hypot(p[0] - x, p[1] - z); if (q < m) (m = q), (at = s); } return [at, m]; };
  const areas = els.filter((e) => e.type !== 'node' && e.tags?.railway === 'platform' && (e.tags.tram === 'yes' || !/subway|train/.test(JSON.stringify(e.tags)))).map((e) => (e.geometry || e.members?.flatMap((m) => m.geometry || []) || []).map(P)).filter((r) => r.length > 1);
  const stops = halts.map((list, l) => list.map(({ at: [x, z], name, latin, end }) => {
    const R = rails[l], [s] = end ? [end === 'first' ? LONG / 2 : R.len - LONG / 2] : nearest(R, x, z), [px, pz, tx, tz] = R.at(s);
    let side = 1, m2 = 30;
    for (const ring of areas) for (const q of ring) { const v = -(q[0] - px) * tz + (q[1] - pz) * tx, w = Math.hypot(q[0] - px, q[1] - pz); if (w < m2) (m2 = w), (side = Math.sign(v) || 1); }
    return [Math.round(s * 10), name, latin, side];
  }).sort((p, q) => p[0] - q[0]));

  // a platform by every stop, as long and as deep as there is room between the houses, the lanes and the other track
  const room = (R, l, s, side, long, deep, bold = 0) => {
    for (let u = -long / 2; u <= long / 2; u += 3) {
      if (s + u < 0 || s + u > R.len) continue;
      const [x, z, tx, tz] = R.at(s + u);
      for (const v of [EDGE + deep / 2, EDGE + deep]) {
        const px = x - tz * side * v, pz = z + tx * side * v;
        if (inB(px, pz)) return false;
        for (const { e, k } of near(px, pz, 12)) {
          const A = e.pts[k - 1], B = e.pts[k], dx = B[0] - A[0], dz = B[1] - A[1], w = Math.min(1, Math.max(0, ((px - A[0]) * dx + (pz - A[1]) * dz) / (dx * dx + dz * dz || 1)));
          if (e.cls < 5 && Math.hypot(A[0] + dx * w - px, A[1] + dz * w - pz) < e.hw + 0.2 - bold) return false;
        }
        for (const p of lines[other(l)]) if (d(p, [px, pz]) < EDGE + 0.1 && d(p, [x, z]) > 1) return false;
      }
    }
    return true;
  };
  stops.forEach((list, l) => list.forEach((o) => {
    if (!own(l, o[0] / 10)) return void o.splice(4, 0, 0, 0); // the platform is that of the line whose rails it is on
    let fit = null;
    for (const deep of [3, 2.6, 2.2, 1.9]) for (const long of [36, 33, 30, 26]) for (const side of [o[3], -o[3]]) if (!fit && room(rails[l], l, o[0] / 10, side, long, deep)) fit = [side, long * 10, deep * 10];
    if (!fit) for (const [long, bold] of [[22, 0], [30, 0.9], [20, 0.9], [14, 0.9]]) for (const side of [o[3], -o[3]]) if (!fit && room(rails[l], l, o[0] / 10, side, long, 1.5, bold)) fit = [side, long * 10, 15]; // a little of the lane has to go
    o.splice(3, 1, ...(fit || [o[3], 0, 0]));
  }));
  /** What has to be free of everything else, in pieces. */
  const strips = rails.flatMap((R, l) => {
    const out = [], strip = (s0, s1, v0, v1) => {
      const ring = [];
      for (const [a, b, v] of [[s0, s1, v0], [s1, s0, v1]]) for (let k = 0; k <= 3; k++) { const [x, z, tx, tz] = R.at(Math.min(R.len, Math.max(0, a + ((b - a) * k) / 3))); ring.push([x - tz * v, z + tx * v]); }
      out.push(ring);
    };
    for (let s = 0; s < R.len; s += 12) if (own(l, s + 6)) strip(s, Math.min(R.len, s + 12), -1.75, 1.75);
    for (const [s, , , side, long, deep] of stops[l]) for (let u = -long / 20; u < long / 20 - 1; u += 12) strip(s / 10 + u, s / 10 + Math.min(long / 20, u + 12), side * 1.75, side * (EDGE + deep / 10 + 0.2));
    return out;
  });

  // ---- which lights: every junction whose lanes the track touches, from the first metre to the last. And every street it runs over
  raise?.(lines); // from here on the streets are as high as they will be
  const gates = [], over = [];
  rails.forEach((R, l) => {
    const seen = new Map(), note = (list, key, s, at = 0) => {
      const o = seen.get(key);
      if (o && s - o.s1 < 45) (o.s1 = s), o.at.push(at);
      else seen.set(key, { s0: s, s1: s, at: [at] }), list.push([key, l, seen.get(key)]);
    };
    for (let s = 0; s <= R.len; s += 1) {
      const [x, z, tx, tz] = R.at(s);
      for (const { e, k } of near(x, z, 12)) {
        if (e.cls > 4) continue;
        const A = e.pts[k - 1], B = e.pts[k], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, u = Math.min(1, Math.max(0, ((x - A[0]) * dx + (z - A[1]) * dz) / l2)), m = Math.hypot(A[0] + dx * u - x, A[1] + dz * u - z);
        if (m > e.hw + 1.2 || (Math.abs((dx * tx + dz * tz) / Math.sqrt(l2)) > 0.85 && m > e.hw * 0.6)) continue;
        const at = e.cum[k - 1] + Math.sqrt(l2) * u;
        if (Math.abs(liftAt(e, at)) > ROOM) continue; // the street runs over the tracks on a bridge, or under them
        note(over, e.i, s, at);
        for (const [n, far] of [[e.a, at], [e.b, e.len - at]]) if (nodes[n].cl && far < 34) note(gates, nodes[n].cl, s);
      }
    }
  });
  const flat = (list) => list.map(([key, l, o]) => [key, l, Math.round(o.s0 * 10), Math.round(o.s1 * 10)]);
  const pack = (L) => { let x = 0, z = 0; return L.flatMap((p) => { const q = p.map((v) => Math.round(v * 100)), o = [q[0] - x, q[1] - z]; [x, z] = q; return o; }); };
  return {
    data: { lines: lines.map((L, l) => ({ pts: pack(L), ...signs[l], ...(bare[l]?.length && { bare: bare[l].map((o) => o.map((v) => Math.round(v * 10))) }), stops: stops[l] })), gates: flat(gates), over: flat(over).map((g, i) => [...g, ...[Math.min(...over[i][2].at), Math.max(...over[i][2].at)].map((v) => Math.round(v * 10))]) },
    strips, moved,
  };
}

/** The same for the southern suburbs, where line 6 goes on to Pikrodafni and line 7 runs from Piraeus to Voula. centre: what the centre has, and it stays that way: its last metres are the first ones here. */
export function southern(els, around, centre) {
  const way = new Map(els.filter((e) => e.type === 'way' && e.geometry).map((e) => [e.id, e])), node = new Map(els.filter((e) => e.type === 'node').map((e) => [e.id, e]));
  const routes = els.filter((e) => e.type === 'relation' && e.tags?.route === 'tram' && e.members), to = (from, to) => routes.find((r) => r.tags.from === from && r.tags.to === to);
  const [up, down, out, back] = [to('Πικροδάφνη', 'Σύνταγμα'), to('Σύνταγμα', 'Πικροδάφνη'), to('Ακτή Ποσειδώνος', 'Ασκληπιείο Βούλας'), to('Ασκληπιείο Βούλας', 'Ακτή Ποσειδώνος')];
  /** Each piece the way it is driven, whichever way round it was drawn. */
  const line = (r) => {
    const all = r.members.flatMap((m) => { const w = m.type === 'way' && way.get(m.ref); return w?.tags?.railway === 'tram' ? [w.geometry.map(P)] : []; }), pts = [];
    all.forEach((g, i) => {
      const next = all[i + 1], touch = (p, q) => d(p, q) < 0.5;
      if (pts.length ? !touch(g[0], pts.at(-1)) && touch(g.at(-1), pts.at(-1)) : next && !touch(g.at(-1), next[0]) && !touch(g.at(-1), next.at(-1))) g = g.slice().reverse();
      if (pts.length && !touch(g[0], pts.at(-1))) throw new Error(`a gap of ${d(g[0], pts.at(-1)).toFixed()} m in ${r.tags.name}`);
      for (const p of g) if (!pts.length || d(p, pts.at(-1)) > 0.05) pts.push(p);
    });
    return pts;
  };
  const points = els.filter((e) => e.type === 'way' && e.tags?.service === 'crossover').map((e) => e.geometry.map(P));
  /** a arrives and b leaves again. Over the points it gets to the other track, before the stop or after it. [a, b, how many metres they share] */
  const turned = (a, b) => {
    let best = null;
    for (const g of points) for (const c of [g, g.slice().reverse()]) {
      const i = a.findLastIndex((p) => d(p, c[0]) < 0.5), j = b.findIndex((p) => d(p, c.at(-1)) < 0.5);
      if (i > 0 && j > 0 && d(a[i], a.at(-1)) < 150 && (!best || i > best.i)) best = { i, j, c, on: (c.at(-1)[0] - c[0][0]) * (a[i][0] - a[i - 1][0]) + (c.at(-1)[1] - c[0][1]) * (a[i][1] - a[i - 1][1]) > 0 };
    }
    if (best?.on) return [[...a.slice(0, best.i), ...best.c, ...b.slice(0, best.j).reverse()], b, new Rail(b.slice(0, best.j + 1)).len];
    if (best) return [a, [...a.slice(best.i).reverse(), ...best.c.slice(1), ...b.slice(best.j + 1)], new Rail(a.slice(best.i)).len];
    const A = new Rail(a.slice().reverse()), B = new Rail(b);
    let s = 0;
    while (s < 200 && d(A.at(s), B.at(s)) < 0.5) s++;
    if (s < LONG) throw new Error('it cannot turn round at ' + a.at(-1));
    return [a, b, s];
  };
  // line 7, which has rails of its own all the way
  let [a7, b7, voula] = turned(line(out), line(back)), piraeus;
  [b7, a7, piraeus] = turned(b7, a7);
  const seven = [a7, b7].map(even), set = settle(seven, voula, around, piraeus, undefined, 60);
  // line 6: from where the front of a tram leaves the centre, with the rails that its tail is still on
  const [a, b] = centre.lines.map(({ pts }) => { const l = []; let x = 0, z = 0; for (let k = 0; k < pts.length; k += 2) l.push([(x += pts[k]) / 100, (z += pts[k + 1]) / 100]); return new Rail(l); });
  const inside = (p) => p[1] < G.Z0 + G.NCZ * G.CHUNK - 8 && p[0] > G.X0 + 8, long = (pts) => new Rail(pts).len, from = (pts, s) => { const R = new Rail(pts), k = R.find(s); return [R.at(s).slice(0, 2), ...pts.slice(d(R.at(s), pts[k]) < 0.05 ? k + 1 : k)]; };
  let c6 = line(down), d6 = line(up).reverse();
  c6 = from(c6, long(c6.slice(0, c6.findIndex((p, i) => i > 9 && !inside(p)))) - LONG);
  d6 = from(d6, long(d6.slice(0, d6.findIndex((p, i) => i > 9 && !inside(p)))) - LONG).reverse();
  let end;
  [c6, d6, end] = turned(c6, d6);
  const six = [c6, d6].map(even), n = six[1].length - 1, gap = six.map((L) => new Rail(L).len / (L.length - 1)), pins = [[], []], bare = [[[0, LONG]], []], shared = [new Set(), new Set()];
  for (let k = 0; k * gap[0] <= LONG + 0.1; k++) pins[0][k] = b.at(Math.min(b.len, b.len - LONG + k * gap[0]));
  for (let k = 0; k * gap[1] <= LONG + 0.1; k++) pins[1][n - k] = a.at(Math.max(0, LONG - k * gap[1]));
  // where it runs on the rails of line 7
  six.forEach((L, l) => L.forEach((p, k) => set.first.forEach((F, m) => F.forEach((q, i) => {
    if (!i || pins[l][k] || Math.abs(q[0] - p[0]) > 5 || Math.abs(q[1] - p[1]) > 5) return;
    const o = F[i - 1], dx = q[0] - o[0], dz = q[1] - o[1], u = Math.min(1, Math.max(0, ((p[0] - o[0]) * dx + (p[1] - o[1]) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(o[0] + dx * u - p[0], o[1] + dz * u - p[1]) < 0.12) (pins[l][k] = seven[m][i - 1].map((v, w) => v + (seven[m][i][w] - v) * u)), shared[l].add(k);
  }))));
  const { moved } = settle(six, end, around, 0, pins, 60), lines = [...six, ...seven], rails = lines.map((L) => new Rail(L));
  bare[1].push([rails[1].len - LONG, rails[1].len]);
  shared.forEach((on, l) => { for (const k of on) { const s = rails[l].cum[k], o = bare[l].at(-1); if (on.has(k - 1)) o[1] = s; else bare[l].push([s, s]); } bare[l] = bare[l].filter((o) => o[1] - o[0] > 8); });
  const name = (n) => n.tags.int_name || LATIN[n.tags.name] || n.tags['name:en'] || '';
  const halts = [down, up, out, back].map((r, l) => r.members.flatMap((m) => {
    const n = m.type === 'node' && /^stop/.test(m.role) && node.get(m.ref);
    if (!n?.tags?.name || (l < 2 && inside(P(n)))) return [];
    const at = P(n), begins = l !== 0 && d(at, lines[l][0]) < 40, ends = l !== 1 && d(at, lines[l].at(-1)) < 40; // line 6 goes on into the centre
    return [{ at, name: n.tags.name.replace('-Πλατεία', ''), latin: name(n).replace('-Platia', ''), end: begins ? 'first' : ends && 'last' }];
  }));
  const made = finish(els, around, lines, rails, halts, [{ to: 'ΠΙΚΡΟΔΑΦΝΗ', latin: 'PIKRODAFNI' }, { to: 'ΣΥΝΤΑΓΜΑ', latin: 'SYNTAGMA' }, { no: 7, to: 'ΑΣΚΛΗΠΙΕΙΟ ΒΟΥΛΑΣ', latin: 'ASKLIPIIO VOULAS' }, { no: 7, to: 'ΑΚΤΗ ΠΟΣΕΙΔΩΝΟΣ', latin: 'AKTI POSEIDONOS' }], Math.max(moved, set.moved), bare);
  return { ...made, data: { ...made.data, at: apart(centre, made.data) } };
}

/** When the first tram of line 7 leaves, so that those of the two lines are never near each other where they share the rails or cross. */
function apart(centre, data) {
  const T = new Trams(centre), meet = [];
  atOnce(T.add(data));
  for (const l of [2, 3]) for (let s = 0; s <= T.lines[l].rail.len; s += 4) {
    const [x, z] = T.lines[l].rail.at(s);
    for (const m of [4, 5]) {
      let m2 = 3, at = 0;
      for (const [q, k] of T.near(x, z)) if (q === m) { const [far, u] = T.apart(T.lines[m].rail, k, x, z); if (far < m2) (m2 = far), (at = u); }
      if (m2 < 3) meet.push([[l, s], [m, at]].map(([q, u]) => { const { run, from, rail } = T.lines[q]; return [from + run.when(Math.max(LONG, u)), from + run.when(Math.min(rail.len, u + LONG))]; }));
    }
  }
  let best = [0, -1e9];
  for (let at = 0; at < EVERY; at++) {
    let least = 1e9;
    for (const [[a0, a1], [b0, b1]] of meet) { const u = (((b0 + at - a1) % EVERY) + EVERY) % EVERY, free = EVERY - (a1 - a0) - (b1 - b0); least = Math.min(least, u > free ? Math.max(free - u, -99) : u, free - u); }
    if (least > best[1]) best = [at, least];
  }
  console.log(`tram: line 7 leaves ${best[0]} s after line 6, at least ${best[1].toFixed()} s between them; round trips of ${T.routes.map((r) => r.ring + ' x ' + EVERY + ' s').join(' and ')}`);
  return best[0];
}
