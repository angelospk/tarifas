// A doily as a grandmother makes it, stitch by stitch: a flower in the middle, two rings of pineapples, and picots all round. Drawn once, by who has bought it (dress.js).
// All measures in millimetres from the middle, angles in turns of the thread round it: x runs along a round, r outwards.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const REPEATS = 10, REACH = 222; // how often the pattern comes, and from the middle to the last picot

/** g: a canvas, size x size, clear. Yields now and then. */
export function* crochet(g, size) {
  const k = size / 2 / REACH, THREAD = 1.35, step = TAU / REPEATS;
  const rows = []; // everything that belongs to one repeat, in the order in which it is made
  const P = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  const path = (pts, w, chain) => rows.push({ pts, w, chain });
  const line = (a0, r0, a1, r1, bend = 0, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t; return P(a, r + bend * 4 * t * (1 - t)); });
  /** A treble: a pillar with the thread wound round its waist. */
  const bar = (a0, r0, a1, r1, w = THREAD * 1.15) => { path(line(a0, r0, a1, r1, 0, 3), w); const a = a0 + (a1 - a0) * 0.55, r = r0 + (r1 - r0) * 0.55, d = 0.85 / r; path([P(a - d, r - 0.55), P(a + d, r + 0.55)], THREAD * 0.8); };
  /** Chain stitches from one point to the next, in an arch if they have room. */
  const chain = (a0, r0, a1, r1, bend = 0, w = THREAD) => path(line(a0, r0, a1, r1, bend, 16), w, true);
  const picot = (a, r) => path(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * TAU; return P(a + (Math.sin(t) * 1.9) / r, r + 2 - Math.cos(t) * 2); }), THREAD * 0.9);
  const ring = (r, w, solid) => path(Array.from({ length: 41 }, (_, i) => P(-step / 2 + (i / 40) * step, r)), w, !solid);
  /** n trebles out of one stitch, spread over so many millimetres. */
  const shell = (a, r, n, wide, h, hole = 0) => { for (let i = 0; i < n; i++) { const t = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, s = hole ? Math.sign(t) * (Math.abs(t) * (wide - hole) + hole) / 2 : (t * wide) / 2; bar(a + (t * wide * 0.12) / r, r, a + s / (r + h), r + h - Math.abs(t) * 0.6); } if (hole) chain(a - hole / 2 / (r + h), r + h, a + hole / 2 / (r + h), r + h, 1.2); };
  /** A pineapple: a fan of n trebles, and on it a net that gets narrower with every round until one arch is left. Beside it a column of shells on either side. */
  const pine = (a, r, n, H, pitch, base) => {
    const w0 = n * pitch, fan = n + 4, WAIST = 0.31;
    for (let i = 0; i < fan; i++) { const t = (i / (fan - 1)) * 2 - 1; bar(a + (t * base) / 2 / r, r, a + (t * w0 * WAIST) / (r + H), r + H); bar(a + (t * w0 * WAIST) / (r + H), r + H, a + (t * w0) / 2 / (r + 2 * H), r + 2 * H - 0.5); }
    chain(a - (w0 * WAIST) / (r + H), r + H, a + (w0 * WAIST) / (r + H), r + H), chain(a - w0 / 2 / (r + 2 * H), r + 2 * H, a + w0 / 2 / (r + 2 * H), r + 2 * H);
    const sides = [];
    for (let j = 0; j < n; j++) {
      const m = n - j, r0 = r + (2 + j) * H, x = (i) => (i - m / 2) * pitch;
      for (let i = 0; i < m; i++) chain(a + x(i) / r0, r0 + (j ? 0 : 0), a + x(i + 1) / r0, r0, H * 1.02);
      sides.push([r0, (m / 2) * pitch]);
    }
    return { sides, tip: r + (2 + n) * H };
  };
  const H = 9.4;
  // the flower
  ring(6.5, THREAD * 1.6, true);
  for (let i = 0; i < 3; i++) { const a = ((i + 0.5) / 3 - 0.5) * step; bar(a, 6.5, a, 18, THREAD * 1.4); }
  ring(18, THREAD * 1.3);
  for (let i = 0; i < 7; i++) { const t = (i / 6) * 2 - 1, r = 18, top = 41; path(Array.from({ length: 12 }, (_, q) => { const s = q / 11, belly = Math.sin(Math.min(1, s * 1.02) * Math.PI) ** 0.8; return P((t * 7.4 * belly) / (r + (top - r) * s), r + (top - r) * s); }), THREAD * 1.2); }
  chain(-step / 2, 38, 0, 41, 2.5), chain(0, 41, step / 2, 38, 2.5);
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6 - 0.5) * step; bar(a, 41.5, a, 50); }
  ring(41.8, THREAD), ring(50, THREAD);
  for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14 - 0.5) * step; bar(a, 50, a, 59.5, THREAD * 1.35); }
  ring(59.5, THREAD * 1.2);
  yield;
  // the first ring of pineapples, and the columns of shells beside them
  const one = pine(0, 60.5, 4, H, 8.8, 14), column = (a, side, sides, off, small = 1) => {
    for (const [r, half] of sides) {
      const b = a + (side * (half + off)) / r;
      shell(b, r, 4, 10.5 * small, H * 0.95, 3.6 * small);
      chain(b - (side * 4.2) / (r + H * 0.5), r + H * 0.55, a + (side * half) / r, r, 0.5, THREAD * 0.9); // to the net
    }
  };
  for (const s of [-1, 1]) shell((s * 13) / 60.5, 60.5, 3, 7, H, 2.6), shell((s * 18.4) / 70, 70, 4, 9, H, 3), column(0, s, one.sides, 7.2, 0.95);
  shell(0, one.tip + 1, 6, 15, H, 4);
  yield;
  // the second, between them, and larger. Around it more and more arches, until the round is closed
  let two;
  for (const m of [-0.5, 0.5]) {
    const a = m * step;
    two = pine(a, 104, 6, H * 1.04, 10, 15);
    for (const s of [-1, 1]) column(a, s, two.sides, 7.8);
    shell(a, two.tip + 1, 6, 16, H, 4);
  }
  let knots = []; // where the arches of the round before have their tops: there the next ones begin
  for (const [r, half] of two.sides) {
    const edge = step / 2 - (half + 12.2) / r, from = r + H * 0.6, ends = [-edge, ...knots, edge];
    knots = [];
    for (let i = 1; i < ends.length; i++) chain(ends[i - 1], from + (i > 1 ? 0 : 1.5), ends[i], from + (i < ends.length - 1 ? 0 : 1.5), H), knots.push((ends[i - 1] + ends[i]) / 2);
  }
  yield;
  // the border: a round of trebles between two of chains, then scallops with picots
  const rim = two.tip + H + 2.5, bows = 4, last = two.sides.at(-1)[0];
  for (const a of knots) for (const e of [-1, 1]) bar(a, last + H * 1.6, a + (e * 3.1) / rim, rim);
  for (const e of [-1, 1]) for (const [x, more] of [[10.5, 9], [15, 13.5]]) bar(e * (step / 2 - x / last), last + H * 0.95, e * (step / 2 - more / rim), rim);
  ring(rim, THREAD);
  for (let i = 0; i < 26; i++) { const a = ((i + 0.5) / 26 - 0.5) * step; bar(a, rim, a, rim + 7.5); }
  ring(rim + 7.5, THREAD * 1.1);
  for (let i = 0; i < bows; i++) {
    const a = ((i + 0.5) / bows - 0.5) * step, r = rim + 7.5, wide = (step / bows) * r, tip = (t, more = 0) => P(a + (Math.sin(t * 1.5) * (wide * 0.47 + more)) / (r + 9), r + 3 + Math.cos(t * 1.5) * (13 + more));
    for (let q = 0; q < 11; q++) { const t = (q / 10) * 2 - 1; path([P(a + (t * wide * 0.08) / r, r), tip(t)], THREAD * 1.15); }
    path(Array.from({ length: 25 }, (_, q) => tip((q / 24) * 2 - 1, 0.4)), THREAD, true);
    for (const t of [-0.66, 0, 0.66]) { const [x, y] = tip(t, 2.2); path(Array.from({ length: 11 }, (_, q) => [x + Math.cos((q / 10) * TAU) * 1.8, y + Math.sin((q / 10) * TAU) * 1.8]), THREAD * 0.85); }
    path([P(a - wide / 2 / r, r), tip(-1)], THREAD), path([P(a + wide / 2 / r, r), tip(1)], THREAD);
  }
  yield;
  // one thread over the other: its rim, its body, the light along its back, and the links of what is chained
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < REPEATS; i++) {
    g.setTransform(Math.cos(i * step), Math.sin(i * step), -Math.sin(i * step), Math.cos(i * step), size / 2, size / 2);
    for (const [n, { pts, w, chain: links }] of rows.entries()) {
      if (n % 100 === 99) yield;
      g.beginPath();
      for (const [x, y] of pts) g.lineTo(x * k, y * k);
      for (const [colour, wide] of [['rgb(134,116,88)', w + 0.62], ['rgb(231,220,197)', w], ['rgb(253,247,234)', w * 0.52]]) (g.strokeStyle = colour), (g.lineWidth = wide * k), g.stroke();
      if (links) (g.lineCap = 'butt'), g.setLineDash([0.55 * k, 1.75 * k]), (g.strokeStyle = 'rgba(134,114,82,.5)'), (g.lineWidth = w * 0.9 * k), g.stroke(), g.setLineDash([]), (g.lineCap = 'round');
    }
    yield;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
