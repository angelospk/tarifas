// What stands behind the shop windows: for every trade the back of the shop, and what is put in the window. Painted at start-up like all the others
// (textures.js), and nothing in them is a real brand. The wall shader looks into them as into a room (`shopRoom` in materials.js), and rooms.js says which shop is which.
import { ROOM } from './rooms.js';

/** Layers in the picture of the house fronts, four rooms to each: first the backs of the shops, then what stands in their windows. */
export const LAYERS = 8;
const N = 320, TAU = Math.PI * 2; // a room is painted on a square of 320, about a centimetre each, from the ceiling down

const rect = (g, x, y, w, h, col) => ((g.fillStyle = col), g.fillRect(x, y, w, h));
const oval = (g, x, y, a, b, col, t = 0) => ((g.fillStyle = col), g.beginPath(), g.ellipse(x, y, a, b, t, 0, TAU), g.fill());
const shape = (g, col, ...pts) => ((g.fillStyle = col), g.beginPath(), pts.forEach(([x, y]) => g.lineTo(x, y)), g.closePath(), g.fill());
const line = (g, col, wide, ...pts) => ((g.strokeStyle = col), (g.lineWidth = wide), (g.lineCap = g.lineJoin = 'round'), g.beginPath(), pts.forEach(([x, y]) => g.lineTo(x, y)), g.stroke());
const pick = (a, r) => a[Math.floor(r() * a.length)];
/** Light or shade over a rectangle, from one colour to the other. */
function wash(g, x, y, w, h, from, to, across = false) {
  const s = across ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  s.addColorStop(0, from), s.addColorStop(1, to), (g.fillStyle = s), g.fillRect(x, y, w, h);
}
/** A round thing: light from above on the left, dark below. */
function ball(g, x, y, a, b, col, t = 0) {
  oval(g, x, y, a, b, col, t);
  oval(g, x + a * 0.14, y + b * 0.3, a * 0.8, b * 0.66, 'rgba(0,0,0,.17)', t), oval(g, x, y - b * 0.12, a * 0.8, b * 0.72, col, t), oval(g, x - a * 0.3, y - b * 0.4, a * 0.34, b * 0.26, 'rgba(255,255,255,.34)', t);
}
/** A standing thing with a front and a lit edge: a box, a tin, a cupboard. */
function box(g, x, y, w, h, col) {
  rect(g, x, y, w, h, col), wash(g, x, y, w, h, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.22)'), rect(g, x, y, w, 1.4, 'rgba(255,255,255,.35)'), rect(g, x + w - 1.6, y, 1.6, h, 'rgba(0,0,0,.24)');
}
/** A board on the wall, and its shadow on what is under it. */
const board = (g, x, y, w, col = '#d9d4c8') => (rect(g, x, y, w, 5, col), rect(g, x, y, w, 1.4, 'rgba(255,255,255,.5)'), wash(g, x, y + 5, w, 15, 'rgba(0,0,0,.42)', 'rgba(0,0,0,0)'));
/** Things side by side from x on, as wide as they come: draw(x, foot, r) says how much room it took. */
function row(g, r, x, w, foot, draw) {
  for (const end = x + w; x < end - 3; ) x += draw(x, foot, r);
}
/** A lamp in the ceiling and what it does to the wall under it. */
function spots(g, xs, tone = '255,236,200', a = 0.5) {
  for (const x of xs) { const s = g.createRadialGradient(x, 30, 4, x, 70, 120); s.addColorStop(0, `rgba(${tone},${a})`), s.addColorStop(1, `rgba(${tone},0)`), (g.fillStyle = s), g.fillRect(x - 120, 0, 240, 200); }
}
/** The corners of every room are darker than its middle, and the floor is darker than the ceiling. */
function close(g) {
  wash(g, 0, 0, 26, N, 'rgba(0,0,0,.34)', 'rgba(0,0,0,0)', true), wash(g, N - 26, 0, 26, N, 'rgba(0,0,0,0)', 'rgba(0,0,0,.34)', true), wash(g, 0, 190, N, 130, 'rgba(0,0,0,0)', 'rgba(0,0,0,.36)');
}
const tiles = (g, x, y, w, h, s, col, joint) => { rect(g, x, y, w, h, col); for (let k = 0; k <= w; k += s) rect(g, x + k, y, 1.2, h, joint); for (let k = 0; k <= h; k += s) rect(g, x, y + k, w, 1.2, joint); };
const bottle = (cols) => (x, y, r, g) => { const h = 24 + r() * 9, c = pick(cols, r); rect(g, x, y - h * 0.66, 7.4, h * 0.66, c), rect(g, x + 2.2, y - h, 3, h * 0.4, c), rect(g, x + 1, y - h * 0.62, 1.5, h * 0.55, 'rgba(255,255,255,.42)'), rect(g, x + 0.4, y - h * 0.45, 6.6, h * 0.22, 'rgba(244,238,220,.8)'); return 8.6; };
const pack = (cols, high = 26) => (x, y, r, g) => { const w = 9 + r() * 13, h = high * (0.6 + 0.4 * r()), c = pick(cols, r), n = 1 + Math.floor(r() * 2.6); for (let k = 0; k < n; k++) box(g, x + k * w, y - h, w - 0.8, h, c), rect(g, x + k * w + 1.5, y - h * 0.68, w - 4, h * 0.2, 'rgba(255,255,255,.62)'); return n * w + (r() < 0.12 ? 8 : 0.6); };
const book = (x, y, r, g) => { const w = 3.4 + r() * 5, h = 25 + r() * 10; if (r() < 0.05) return w * 1.4; rect(g, x, y - h, w, h, pick(['#7b2a26', '#274468', '#2f5a45', '#c9b88f', '#8a6a3b', '#3a3a40', '#b9502f', '#d8d0bd', '#5d3f5f', '#e3dcc8', '#1f3b3f'], r)), rect(g, x, y - h * 0.82, w, 2.4, 'rgba(240,220,170,.6)'), rect(g, x + w - 0.9, y - h, 0.9, h, 'rgba(0,0,0,.4)'); return w; };
/** A piece of clothing on its hanger, seen from the side or from the front. */
function garment(g, x, y, w, h, col) {
  line(g, '#8d9093', 1.5, [x, y - 7], [x, y]);
  shape(g, col, [x - w * 0.16, y], [x + w * 0.16, y], [x + w * 0.5, y + h * 0.13], [x + w * 0.42, y + h * 0.55], [x + w * 0.46, y + h], [x - w * 0.46, y + h], [x - w * 0.42, y + h * 0.55], [x - w * 0.5, y + h * 0.13]);
  for (const k of [-0.2, 0.08, 0.3]) line(g, 'rgba(0,0,0,.2)', w * 0.06, [x + w * k, y + h * 0.24], [x + w * k * 1.15, y + h * 0.97]);
  line(g, 'rgba(255,255,255,.2)', w * 0.06, [x - w * 0.34, y + h * 0.2], [x - w * 0.36, y + h * 0.95]);
}
/** Someone of plaster, dressed for the season before the next. foot: where they stand; k: their size. */
function dummy(g, x, foot, k, skin, coat, legs, skirt) {
  const y = (v) => foot - v * k, X = (v) => x + v * k;
  rect(g, X(-15), y(3), 30 * k, 3 * k, '#c9c6be');
  if (skirt) for (const s of [-1, 1]) rect(g, X(s * 7 - 4), y(62), 8 * k, 60 * k, skin);
  else shape(g, legs, [X(-15), y(100)], [X(15), y(100)], [X(13), y(4)], [X(3), y(4)], [X(0), y(80)], [X(-3), y(4)], [X(-13), y(4)]);
  shape(g, coat, [X(-10), y(151)], [X(10), y(151)], [X(22), y(144)], [X(25), y(92)], [X(17), y(92)], [X(skirt ? 25 : 18), y(skirt ? 52 : 84)], [X(skirt ? -25 : -18), y(skirt ? 52 : 84)], [X(-17), y(92)], [X(-25), y(92)], [X(-22), y(144)]);
  shape(g, 'rgba(0,0,0,.22)', [X(4), y(150)], [X(10), y(151)], [X(22), y(144)], [X(25), y(92)], [X(17), y(92)], [X(18), y(70)], [X(6), y(70)]);
  line(g, 'rgba(255,255,255,.25)', 2 * k, [X(-15), y(140)], [X(-16), y(98)]), line(g, 'rgba(0,0,0,.3)', 1.3 * k, [X(0), y(148)], [X(0), y(86)]);
  rect(g, X(-3.4), y(159), 6.8 * k, 10 * k, skin), ball(g, x, y(169), 8.4 * k, 11.4 * k, skin);
}
const chair = (g, x, foot, col, k = 1) => { for (const u of [0, 24]) line(g, col, 3 * k, [x + u * k, foot], [x + u * k, foot - (u ? 40 : 82) * k]); for (const v of [80, 66, 54]) line(g, col, 3 * k, [x, foot - v * k], [x + 3 * k, foot - v * k]); shape(g, col, [x - 2 * k, foot - 42 * k], [x + 27 * k, foot - 42 * k], [x + 27 * k, foot - 36 * k], [x - 2 * k, foot - 36 * k]); };
/** A small table with a cloth on it. */
function table(g, x, foot, w, cloth, check) {
  line(g, '#4a3a2b', 4, [x + 9, foot], [x + 9, foot - 60]), line(g, '#4a3a2b', 4, [x + w - 9, foot], [x + w - 9, foot - 60]);
  rect(g, x, foot - 74, w, 32, cloth);
  if (check) for (let k = 0; k < w; k += 12) rect(g, x + k, foot - 74, 6, 32, check), k % 24 || rect(g, x, foot - 74 + k / 2.4, w, 5, check);
  rect(g, x, foot - 74, w, 3, 'rgba(255,255,255,.5)'), wash(g, x, foot - 58, w, 16, 'rgba(0,0,0,0)', 'rgba(0,0,0,.3)');
}
const lampShade = (g, x, y, col, k = 1) => { line(g, '#22252a', 1.6, [x, 0], [x, y]); shape(g, col, [x - 5 * k, y], [x + 5 * k, y], [x + 17 * k, y + 17 * k], [x - 17 * k, y + 17 * k]); oval(g, x, y + 18 * k, 13 * k, 4.6 * k, '#fff2cf'); };
const LOAF = ['#b9762f', '#c98a3f', '#a8652a', '#d39a4c', '#8f5522'], PASTEL = ['#f4f3ef', '#e8f0ee', '#cfe0ea', '#f1d9dc', '#dcead3', '#f3e7c4', '#9cc4d6', '#ffffff', '#c7d3ea'], LOUD = ['#c0392b', '#e0a526', '#2c6e9f', '#3d8a52', '#e9e4d6', '#d8702a', '#7a3b78', '#f2efe6', '#1f4f7a'], WEAR = ['#23262d', '#e7e1d4', '#8c3a37', '#3c506b', '#b99b73', '#5d6b58', '#d6c3b0', '#6f5a70', '#c8cbcf', '#33302e', '#b25b3a'];
const GREENS = ['#2f5a2a', '#3f7433', '#51873b', '#274d26', '#6b9440'];
/** Leaves in a heap round x, y. */
const leaves = (g, r, x, y, a, b, n) => { for (let k = 0; k < n; k++) { const t = r() * TAU, d = Math.sqrt(r()); oval(g, x + Math.cos(t) * a * d, y + Math.sin(t) * b * d, 5 + r() * 4, 2.4 + r() * 2, pick(GREENS, r), r() * TAU); } };
/** Fruit in a tilted crate. */
function crate(g, r, x, y, w, h, col, size) {
  rect(g, x, y, w, h, '#33291c');
  for (let v = y + size * 0.7; v < y + h - 2; v += size * 1.35) for (let u = x + size + ((v * 7) % size); u < x + w - size * 0.5; u += size * 1.75) ball(g, u, v + r() * 1.6, size, size * 0.94, pick(col, r));
  rect(g, x - 1, y + h - 6, w + 2, 8, '#b08a58'), rect(g, x - 1, y + h - 6, w + 2, 1.5, 'rgba(255,255,255,.4)'), rect(g, x + w / 2 - 11, y + h - 13, 22, 11, '#f4f0df'), rect(g, x + w / 2 - 7, y + h - 9, 14, 3, '#b3202a');
}

/** The back of each shop, up to a ceiling 3.3 metres high. r: random numbers. */
const BACKS = {
  empty(g, r) {
    rect(g, 0, 0, N, N, '#a8a194'), wash(g, 0, 0, N, N, 'rgba(255,255,255,.14)', 'rgba(40,34,26,.3)');
    for (let k = 0; k < 9; k++) oval(g, r() * N, r() * 230, 20 + r() * 40, 12 + r() * 26, `rgba(${r() < 0.5 ? '120,104,84' : '214,206,190'},.3)`);
    for (const [x, y, w, h] of [[30, 70, 96, 60], [186, 60, 70, 86]]) rect(g, x, y, w, h, 'rgba(232,226,212,.55)'), g.strokeStyle = 'rgba(90,80,66,.5)', (g.lineWidth = 2), g.strokeRect(x, y, w, h); // where pictures and shelves have been
    line(g, '#3a3530', 2, [150, 0], [152, 34], [160, 52]), line(g, '#6d5f4c', 5, [236, 300], [262, 120]), line(g, '#6d5f4c', 5, [290, 300], [270, 120]);
    for (let k = 0; k < 6; k++) line(g, '#7d6d57', 4, [239 + k * 4, 276 - k * 28], [287 - k * 3, 276 - k * 28]);
    box(g, 34, 248, 58, 46, '#a4824f'), box(g, 50, 212, 44, 36, '#b18d58'), box(g, 100, 262, 42, 32, '#97764a'), rect(g, 60, 212, 6, 36, 'rgba(230,220,190,.6)');
  },
  pharmacy(g, r) {
    rect(g, 0, 0, N, N, '#eef1ee'), rect(g, 0, 0, N, 30, '#1f8a55');
    for (const x of [8, 112, 216]) { rect(g, x, 38, 96, 176, '#dfe5e2'); for (let k = 0; k < 5; k++) row(g, r, x + 4, 88, 70 + k * 34, (a, b, q) => pack(PASTEL, 25)(a, b, q, g)), board(g, x, 70 + k * 34, 96, '#fbfcfb'); }
    for (const [w, h] of [[34, 12], [12, 34]]) rect(g, 160 - w / 2, 15 - h / 2.6, w, h / 1.3, '#eafff2');
    box(g, 26, 214, 268, 84, '#f7f8f6'), rect(g, 26, 236, 268, 12, '#2a9a62'), rect(g, 22, 208, 276, 8, '#cfd6d2'), box(g, 206, 180, 34, 28, '#2b3036'), rect(g, 209, 183, 28, 20, '#8fc4dd'), row(g, r, 50, 90, 208, (a, b, q) => pack(PASTEL, 20)(a, b, q, g));
    spots(g, [60, 160, 260], '235,246,255', 0.42);
  },
  bakery(g, r) {
    rect(g, 0, 0, N, N, '#6d4a2f');
    for (let k = 0; k < N; k += 20) rect(g, k, 0, 1.6, N, 'rgba(30,16,8,.45)');
    for (let k = 0; k < 4; k++) {
      const y = 76 + k * 38;
      row(g, r, 16, 288, y, (x, b, q) => { const a = k === 1 ? 7 : 11 + q() * 6; k === 1 ? ball(g, x + a, b - 19, a * 0.8, 20, pick(LOAF, q), 0.12) : ball(g, x + a, b - 8.5, a, 9, pick(LOAF, q)); if (k !== 1) for (const u of [-0.4, 0, 0.4]) line(g, 'rgba(240,208,150,.75)', 1.8, [x + a + u * a, b - 5], [x + a + u * a + 3, b - 13]); return a * 1.9; });
      board(g, 10, y, 300, '#b98d58');
    }
    box(g, 14, 212, 292, 90, '#e8dcc6'), rect(g, 20, 218, 280, 48, '#4a3524');
    for (const [y, c] of [[238, ['#f3dfc0', '#d9a86a', '#6b3a22', '#f0c9cf', '#e7b04a']], [262, ['#c98a3f', '#b9762f', '#dba65a']]]) row(g, r, 26, 268, y, (x, b, q) => (ball(g, x + 8, b - 5, 8, 6, pick(c, q)), 18)), rect(g, 20, y, 280, 2.4, '#d8d2c4');
    rect(g, 20, 218, 280, 48, 'rgba(255,255,255,.1)'), rect(g, 10, 206, 300, 8, '#f3ece0');
    spots(g, [70, 160, 250], '255,206,130', 0.6);
  },
  cafe(g, r) {
    rect(g, 0, 0, N, N, '#2c3a38'), rect(g, 0, 208, N, 112, '#3a2a1e');
    for (let k = 0; k < 3; k++) row(g, r, 20, 170, 84 + k * 36, (a, b, q) => bottle(['#4b2f1b', '#2f5a3a', '#8a5a22', '#c9a24c', '#dfe6e4', '#7a2d22'])(a, b, q, g)), board(g, 14, 84 + k * 36, 182, '#8d6a43');
    rect(g, 214, 48, 90, 104, '#191c1b'), rect(g, 214, 48, 90, 104, 'rgba(255,255,255,.04)'), (g.strokeStyle = '#8d6a43'), (g.lineWidth = 5), g.strokeRect(214, 48, 90, 104);
    for (let k = 0; k < 7; k++) line(g, 'rgba(240,238,228,.8)', 2.4, [226, 68 + k * 12], [226 + 26 + r() * 22, 68 + k * 12]), line(g, 'rgba(240,206,120,.85)', 2.4, [282, 68 + k * 12], [294, 68 + k * 12]);
    // the machine, and cups on it
    box(g, 44, 166, 108, 46, '#b9bec0'), rect(g, 50, 172, 96, 12, '#5e6568'), rect(g, 44, 160, 108, 7, '#dfe3e4');
    for (let k = 0; k < 3; k++) rect(g, 62 + k * 30, 190, 12, 8, '#2a2d2f'), line(g, '#1c1e20', 3, [68 + k * 30, 198], [68 + k * 30, 206]);
    row(g, r, 50, 96, 160, (x, b) => (ball(g, x + 5, b - 5, 5, 5, '#f3f0e8'), 11));
    box(g, 6, 212, 308, 90, '#5b3f29'), rect(g, 0, 206, N, 9, '#c4a071');
    for (let k = 0; k < N; k += 26) rect(g, k, 216, 1.6, 86, 'rgba(20,10,4,.5)');
    ball(g, 196, 198, 13, 8, '#b9762f'), ball(g, 214, 198, 12, 8, '#c98a3f'), oval(g, 205, 206, 30, 3, '#e9e4d8');
    spots(g, [60, 160, 262], '255,204,128', 0.5);
  },
  taverna(g, r) {
    rect(g, 0, 0, N, N, '#e6d8b8'), rect(g, 0, 178, N, 142, '#5c4028');
    for (let k = 0; k < N; k += 16) rect(g, k, 180, 1.6, 140, 'rgba(24,12,4,.5)');
    rect(g, 0, 174, N, 6, '#7d5a3a');
    // three uncles, a ship and the football team of 1962
    for (const [x, y, w, h, c] of [[24, 96, 40, 50, '#b8a98a'], [78, 88, 60, 42, '#8fa9b0'], [152, 100, 34, 44, '#c2b496'], [202, 86, 46, 58, '#a89878'], [264, 98, 38, 46, '#b0a284']]) rect(g, x - 4, y - 4, w + 8, h + 8, '#4a3220'), rect(g, x, y, w, h, c), oval(g, x + w / 2, y + h * 0.42, w * 0.16, h * 0.18, 'rgba(60,46,34,.65)'), shape(g, 'rgba(50,40,32,.65)', [x + w * 0.24, y + h], [x + w * 0.34, y + h * 0.62], [x + w * 0.66, y + h * 0.62], [x + w * 0.76, y + h]);
    row(g, r, 14, 292, 74, (a, b, q) => bottle(['#4b2f1b', '#6e1f24', '#2f5a3a', '#d8dfd8', '#a87a2c'])(a, b, q, g) + (q() < 0.2 ? 14 : 1)), board(g, 8, 74, 304, '#7d5a3a');
    for (const x of [16, 122, 228]) table(g, x, 304, 74, '#f2efe6', pick(['#3f6fa8', '#b0383a', '#3f6fa8'], r)), chair(g, x + 76, 306, '#8a6238', 0.92), oval(g, x + 36, 230, 13, 2.6, '#ffffff'), rect(g, x + 50, 214, 6, 15, 'rgba(180,60,50,.9)');
    spots(g, [54, 160, 266], '255,214,140', 0.5);
  },
  grill(g, r) {
    tiles(g, 0, 0, N, N, 16, '#f0ece2', 'rgba(120,112,100,.35)');
    for (let k = 0; k < 4; k++) {
      // the bill of fare, lit from behind, with pictures of what it never looks like
      rect(g, 8 + k * 77, 20, 72, 62, k % 2 ? '#b3202a' : '#e0a526'), ball(g, 28 + k * 77, 50, 15, 11, '#c98a3f'), oval(g, 28 + k * 77, 47, 10, 5, '#7a3b22');
      for (let q = 0; q < 4; q++) rect(g, 48 + k * 77, 30 + q * 12, 16 + r() * 10, 4, k % 2 ? '#fff6dc' : '#3a1a12');
    }
    box(g, 14, 96, 176, 26, '#aeb4b6'), rect(g, 14, 118, 176, 5, '#7d8486');
    for (const x of [58, 134]) {
      // it turns all day
      wash(g, x - 34, 124, 68, 84, 'rgba(255,120,30,.5)', 'rgba(255,90,20,.12)');
      line(g, '#8a8f90', 3, [x, 122], [x, 210]), shape(g, '#8a4c26', [x - 24, 134], [x + 24, 134], [x + 13, 200], [x - 13, 200]), shape(g, 'rgba(230,150,80,.5)', [x - 20, 136], [x - 4, 136], [x - 5, 198], [x - 11, 198]);
      for (let k = 0; k < 9; k++) line(g, 'rgba(70,30,12,.55)', 2.2, [x - 22 + k * 1.1, 140 + k * 7], [x + 22 - k * 1.1, 142 + k * 7]);
    }
    box(g, 212, 100, 96, 200, '#c9cfd2'), rect(g, 219, 108, 82, 150, '#17324a');
    for (let k = 0; k < 4; k++) row(g, r, 222, 76, 142 + k * 36, (x, b, q) => (rect(g, x, b - 24, 8, 24, pick(['#c0392b', '#e8842c', '#2f8a4a', '#d9c23a', '#1f4f7a'], q)), rect(g, x + 1, b - 22, 1.6, 20, 'rgba(255,255,255,.5)'), 9.6)), rect(g, 219, 142 + k * 36, 82, 2, '#dfe6e8');
    box(g, 6, 214, 200, 88, '#b7bdbf'), rect(g, 2, 208, 208, 8, '#e3e7e8');
    for (let k = 0; k < 5; k++) rect(g, 18 + k * 36, 222, 30, 14, pick(['#b83a2c', '#7fa644', '#e9dfc6', '#d8b04a', '#8a4c26'], r));
    spots(g, [60, 160, 260], '255,240,210', 0.32);
  },
  butcher(g, r) {
    tiles(g, 0, 0, N, N, 20, '#f3f3ef', 'rgba(130,136,138,.4)'), rect(g, 0, 150, N, 12, '#b3202a');
    line(g, '#8f9698', 5, [6, 46], [314, 46]);
    for (let k = 0; k < 7; k++) {
      const x = 30 + k * 43, h = 74 + r() * 26, c = pick(['#a8403a', '#b9564a', '#c27a6a', '#96332f'], r);
      line(g, '#8f9698', 2.4, [x, 46], [x, 60]), oval(g, x, 60 + h / 2, 13 + r() * 5, h / 2, c), oval(g, x - 4, 56 + h / 2, 5, h * 0.4, 'rgba(244,226,208,.7)'), line(g, 'rgba(110,30,26,.7)', 2, [x + 6, 76], [x + 7, 44 + h]);
    }
    box(g, 10, 196, 300, 106, '#e9ecec'), rect(g, 16, 202, 288, 58, '#f6f8f8');
    for (let k = 0; k < 8; k++) { const x = 20 + k * 36; rect(g, x, 214, 32, 40, '#dfe4e4'); for (let q = 0; q < 6; q++) ball(g, x + 7 + (q % 3) * 9, 226 + Math.floor(q / 3) * 15, 6, 5.4, pick(['#b8463e', '#c96a5c', '#9c2f2c', '#d9968a'], r)); leaves(g, r, x + 16, 253, 15, 2, 7); }
    rect(g, 6, 190, 308, 8, '#c8cdce'), box(g, 236, 164, 34, 26, '#c9ced0'), rect(g, 240, 168, 26, 9, '#23302c');
    spots(g, [60, 160, 260], '255,238,232', 0.34);
  },
  fruit(g, r) {
    rect(g, 0, 0, N, N, '#3f5a3c'), rect(g, 0, 0, N, 44, '#2f4a30');
    for (let k = 0; k < 6; k++) { const x = 34 + k * 50; line(g, '#5a4a2c', 2, [x, 40], [x, 62]); for (let q = 0; q < 6; q++) oval(g, x - 11 + q * 4.4, 76 + Math.abs(q - 2.5) * 2, 3.6, 15, k % 3 ? '#e3b92f' : '#d9d2b8', (q - 2.5) * 0.16); }
    const heap = [['#e07a1f', '#e88a2a'], ['#c8322a', '#b5281f', '#d8483a'], ['#e6c52f', '#f0d548'], ['#7fae3a', '#93bf4c'], ['#8c2f4a', '#6d2238'], ['#f0e2b8', '#e4d29a'], ['#3f7a34', '#4f8c3f'], ['#d85a2a', '#e8903a'], ['#b8d06a', '#a3c04f'], ['#c8322a', '#e07a1f'], ['#5a3560', '#6f4676'], ['#e8d9a0', '#d8c17a']];
    for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) crate(g, r, 8 + k * 77, 104 + j * 62, 72, 52, heap[j * 4 + k], j === 1 ? 6.4 : 8);
    spots(g, [60, 160, 260], '255,244,206', 0.4);
  },
  clothes(g, r) {
    rect(g, 0, 0, N, N, '#dcd5c8');
    row(g, r, 20, 280, 64, (x, b, q) => { const w = 24 + q() * 14, n = 2 + Math.floor(q() * 3); for (let k = 0; k < n; k++) box(g, x, b - 8 - k * 8, w, 7, pick(WEAR, q)); return w + 9; }), board(g, 12, 64, 296, '#f2eee6');
    for (const [x, w] of [[14, 128], [178, 128]]) { line(g, '#4a4d50', 4, [x, 92], [x + w, 92]); for (let k = 0; k < w - 10; k += 11.5) garment(g, x + 9 + k, 99, 19, 78 + r() * 22, pick(WEAR, r)); line(g, '#4a4d50', 4, [x + 4, 92], [x + 4, 298]), line(g, '#4a4d50', 4, [x + w - 4, 92], [x + w - 4, 298]); }
    box(g, 30, 232, 98, 66, '#efe9dd'), row(g, r, 36, 88, 232, (x, b, q) => (box(g, x, b - 9, 24, 9, pick(WEAR, q)), 28)), row(g, r, 186, 112, 298, (x, b, q) => (oval(g, x + 9, b - 4, 9, 4.4, pick(WEAR, q)), rect(g, x + 12, b - 11, 6, 9, 'rgba(40,30,26,.8)'), 24));
    spots(g, [60, 160, 260], '255,244,226', 0.55);
  },
  books(g, r) {
    rect(g, 0, 0, N, N, '#5a402a');
    for (const x of [6, 110, 214]) { rect(g, x, 26, 100, 272, '#38271a'); for (let k = 0; k < 6; k++) row(g, r, x + 4, 91, 68 + k * 45, (a, b, q) => book(a, b, q, g)), board(g, x, 68 + k * 45, 100, '#8a6440'); rect(g, x - 3, 22, 6, 278, '#7a5636'); }
    rect(g, 311, 22, 6, 278, '#7a5636');
    spots(g, [56, 160, 264], '255,220,160', 0.42);
  },
  hair(g, r) {
    rect(g, 0, 0, N, N, '#d8cfc6'), rect(g, 0, 196, N, 124, '#c2b6aa');
    for (const x of [18, 172]) {
      rect(g, x, 52, 130, 132, '#8a7a6a'), rect(g, x + 7, 59, 116, 118, '#aebcc2'), shape(g, 'rgba(255,255,255,.4)', [x + 20, 177], [x + 60, 59], [x + 84, 59], [x + 44, 177]);
      for (let k = 0; k < 5; k++) for (const v of [48, 188]) oval(g, x + 10 + k * 27.5, v, 6, 6, v < 100 ? '#fff4d6' : '#ffe9b8');
      box(g, x - 4, 200, 138, 12, '#f1ede6'), row(g, r, x + 4, 120, 200, (a, b, q) => bottle(['#7a3b78', '#e9e4d6', '#2b2d33', '#c98a9a', '#4f8fa0'])(a, b, q, g) + 7);
      // the chair, and the cape over it
      line(g, '#9aa0a3', 7, [x + 65, 300], [x + 65, 268]), oval(g, x + 65, 301, 26, 5, '#7d8486'), shape(g, '#7a1f2c', [x + 34, 214], [x + 96, 214], [x + 100, 270], [x + 30, 270]), shape(g, 'rgba(255,255,255,.14)', [x + 38, 217], [x + 60, 217], [x + 58, 266], [x + 35, 266]), box(g, x + 22, 244, 11, 26, '#2a2c2f'), box(g, x + 97, 244, 11, 26, '#2a2c2f');
    }
    spots(g, [82, 236], '255,246,232', 0.4);
  },
  small(g, r) {
    // glasses, watches and rings: much light on little
    rect(g, 0, 0, N, N, '#3a3d44');
    for (const x of [12, 116, 220]) {
      rect(g, x, 34, 88, 180, '#f3efe4'), wash(g, x, 34, 88, 180, 'rgba(255,246,220,.9)', 'rgba(200,196,186,.5)');
      for (let k = 0; k < 6; k++) { const y = 60 + k * 29; row(g, r, x + 6, 78, y, (a, b, q) => { const c = pick(['#23262c', '#8a5a2c', '#7a1f2c', '#b08a3c', '#2c4a6b'], q); (g.strokeStyle = c), (g.lineWidth = 2.2), g.beginPath(), g.ellipse(a + 5, b - 6, 4.6, 4, 0, 0, TAU), g.ellipse(a + 16, b - 6, 4.6, 4, 0, 0, TAU), g.stroke(), line(g, c, 2, [a + 9, b - 7], [a + 12, b - 7]); return 26; }), rect(g, x, y, 88, 2.6, 'rgba(120,140,146,.8)'); }
    }
    box(g, 20, 232, 280, 68, '#e6dfd0'), rect(g, 26, 238, 268, 26, '#2a2430');
    row(g, r, 32, 256, 260, (x, b, q) => (oval(g, x + 8, b - 5, 8, 5, '#5b1f2e'), oval(g, x + 8, b - 9, 2.4, 2.4, pick(['#f0cf6a', '#eef2f4'], q)), 21)), rect(g, 14, 226, 292, 7, '#f7f3ea');
    spots(g, [56, 160, 264], '255,250,236', 0.5);
  },
  tools(g, r) {
    rect(g, 0, 0, N, N, '#c0a578');
    for (let y = 14; y < 190; y += 9) for (let x = 8; x < N; x += 9) rect(g, x, y, 1.6, 1.6, 'rgba(70,50,26,.6)');
    for (let k = 0; k < 24; k++) {
      const x = 22 + (k % 8) * 39, y = 34 + Math.floor(k / 8) * 52, c = pick(['#b3202a', '#e0a526', '#2c5a8a', '#2f3336'], r), t = Math.floor(r() * 4);
      if (t === 0) line(g, c, 6, [x, y + 14], [x, y + 40]), line(g, '#8d9396', 4, [x, y - 8], [x, y + 14]);
      else if (t === 1) line(g, '#8a6238', 5, [x, y], [x, y + 40]), rect(g, x - 12, y - 6, 24, 11, '#5e6568');
      else if (t === 2) line(g, '#8d9396', 4, [x - 6, y - 8], [x, y + 8], [x + 6, y - 8]), line(g, c, 5, [x, y + 8], [x - 7, y + 38]), line(g, c, 5, [x, y + 8], [x + 7, y + 38]);
      else (g.strokeStyle = c), (g.lineWidth = 6), g.beginPath(), g.arc(x, y + 14, 14, 0, TAU), g.stroke();
    }
    for (let k = 0; k < 2; k++) row(g, r, 10, 300, 238 + k * 46, (x, b, q) => { const c = pick(LOUD, q), n = q() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) box(g, x, b - 17 - i * 18, 20, 17, i || q() < 0.6 ? '#e4e6e4' : c), rect(g, x, b - 12 - i * 18, 20, 8, c); return 22; }), board(g, 6, 238 + k * 46, 308, '#7d8486');
    spots(g, [60, 160, 260], '255,250,236', 0.3);
  },
  flowers(g, r) {
    rect(g, 0, 0, N, N, '#2f3d30');
    for (let k = 0; k < 5; k++) leaves(g, r, 30 + k * 66, 40 + r() * 20, 40, 34, 90);
    for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) {
      const x = 32 + k * 52 + (j % 2) * 10, y = 152 + j * 62, c = pick([['#d8405a', '#b82a44'], ['#f4f0e6', '#e6dcc8'], ['#e8b52f', '#d99a1f'], ['#b86ab0', '#94488c'], ['#e88a9a', '#d86a7e'], ['#e0662f', '#c84f1f']], r);
      leaves(g, r, x, y - 26, 21, 18, 34);
      for (let q = 0; q < 17; q++) { const t = r() * TAU, d = Math.sqrt(r()); ball(g, x + Math.cos(t) * 20 * d, y - 34 + Math.sin(t) * 16 * d, 4.6, 4.4, pick(c, r)); }
      shape(g, '#8f979a', [x - 14, y - 12], [x + 14, y - 12], [x + 10, y + 18], [x - 10, y + 18]), rect(g, x - 14, y - 12, 28, 3, '#c3c9cb');
    }
    spots(g, [60, 160, 260], '240,250,226', 0.34);
  },
  market(g, r) {
    rect(g, 0, 0, N, N, '#e4e0d4');
    // fridges on one side, everything else on the other
    box(g, 6, 34, 128, 266, '#d3d8da'), rect(g, 13, 40, 114, 18, '#b3202a');
    for (const x of [13, 72]) { rect(g, x, 62, 55, 206, '#dbe9ef'); for (let k = 0; k < 5; k++) row(g, r, x + 3, 50, 100 + k * 40, (a, b, q) => { const h = 27 + q() * 6, c = pick(['#7fb8d8', '#c0392b', '#2f8a4a', '#e8842c', '#f2efe6', '#3a2a22', '#d9c23a'], q); rect(g, a, b - h * 0.76, 7.4, h * 0.76, c), rect(g, a + 2, b - h, 3.4, h * 0.3, c), rect(g, a + 1, b - h * 0.7, 1.5, h * 0.62, 'rgba(255,255,255,.55)'); return 8.8; }), rect(g, x, 100 + k * 40, 55, 2.4, '#9aa6ab'); rect(g, x, 62, 3, 206, '#aab2b5'); }
    for (let k = 0; k < 6; k++) row(g, r, 146, 166, 66 + k * 45, (a, b, q) => pack(LOUD, 33)(a, b, q, g)), board(g, 142, 66 + k * 45, 174, '#c3c7c8'), rect(g, 142, 67 + k * 45, 174, 4, '#e0a526');
    spots(g, [60, 160, 260], '240,248,255', 0.4);
  },
  office(g, r) {
    rect(g, 0, 0, N, N, '#cfd2cc'), rect(g, 0, 196, N, 124, '#b3b6ae');
    rect(g, 26, 50, 150, 92, '#8fb4c4');
    for (const [x, y, a, b] of [[62, 78, 24, 15], [74, 112, 12, 20], [112, 76, 20, 12], [114, 104, 14, 20], [146, 80, 22, 16], [156, 118, 9, 7]]) oval(g, x, y, a, b, '#d8c892', r());
    (g.strokeStyle = '#5a4630'), (g.lineWidth = 4), g.strokeRect(26, 50, 150, 92);
    rect(g, 200, 40, 104, 170, '#8a8f8c');
    for (let k = 0; k < 4; k++) row(g, r, 204, 96, 78 + k * 42, (x, b, q) => (box(g, x, b - 31, 9.4, 31, pick(['#2c5a8a', '#23262c', '#7a1f2c', '#e4e2da', '#2f6b4a'], q)), rect(g, x + 2, b - 24, 5.4, 9, '#f4f2ea'), 10.4)), board(g, 200, 78 + k * 42, 104, '#c9ccc8');
    box(g, 34, 226, 170, 12, '#8d6a43'), box(g, 40, 238, 40, 62, '#7a5a38'), rect(g, 158, 238, 40, 62, 'rgba(60,46,30,.8)'), box(g, 92, 182, 56, 38, '#2b2f33'), rect(g, 96, 186, 48, 29, '#a9cfe0'), rect(g, 114, 220, 12, 6, '#2b2f33');
    for (let k = 0; k < 4; k++) rect(g, 160, 222 - k * 3, 30, 2.4, '#f4f2ea');
    line(g, '#22252a', 3, [52, 226], [50, 196], [66, 184]), shape(g, '#2f6b4a', [58, 176], [80, 184], [74, 196], [56, 190]), chair(g, 216, 300, '#3a3d40', 1.05);
    spots(g, [90, 230], '240,246,255', 0.42);
  },
};

/** What is in the window, on glass: the rest of it is clear. */
const FRONTS = {
  empty(g, r) {
    // whitewash, rubbed on with a cloth, and the newspapers of the day they closed
    (g.lineCap = 'round');
    for (let k = 0; k < 95; k++) { const x = r() * N, y = 70 + r() * 200, a = 14 + r() * 26; (g.strokeStyle = `rgba(236,234,226,${0.16 + 0.2 * r()})`), (g.lineWidth = 9 + r() * 12), g.beginPath(), g.arc(x, y, a, r() * TAU, r() * TAU + 3.4), g.stroke(); }
    for (let k = 0; k < 7; k++) {
      g.save(), g.translate(40 + (k % 4) * 78 + r() * 10, k < 4 ? 226 : 150), g.rotate((r() - 0.5) * 0.12), rect(g, -30, -38, 60, 78, '#cfc6ae'), rect(g, -25, -33, 50, 8, 'rgba(40,36,30,.75)');
      for (let q = 0; q < 9; q++) for (const x of [-25, 2]) rect(g, x, -20 + q * 6, 22, 2.6, 'rgba(60,54,46,.5)');
      rect(g, -25, -6, 22, 20, 'rgba(70,64,56,.55)'), g.restore();
    }
    for (let k = 0; k < 9; k++) { g.save(), g.translate(r() * N, 306 + r() * 8), g.rotate((r() - 0.5) * 0.8), rect(g, -9, -2, 18, 4, pick(['#e9e4d6', '#d8b04a', '#b8c8d0'], r)), g.restore(); }
  },
  pharmacy(g, r) {
    for (const [x, y, w, c] of [[24, 306, 66, '#5fa8b8'], [122, 306, 76, '#e6a8b0'], [232, 306, 66, '#8fbf7a']]) {
      const top = y - 118;
      box(g, x, top, w, 96, c), rect(g, x + 6, top + 8, w - 12, 12, 'rgba(255,255,255,.9)'), oval(g, x + w / 2, top + 54, w * 0.24, 26, 'rgba(255,255,255,.55)'), rect(g, x + 6, top + 82, w - 12, 5, 'rgba(255,255,255,.7)'), rect(g, x + w / 2 - 3, y - 22, 6, 22, '#9aa0a3');
    }
    row(g, r, 8, 304, 314, (a, b, q) => pack(PASTEL, 24)(a, b, q, g) + 8);
  },
  bakery(g, r) {
    for (const x of [30, 208]) {
      shape(g, '#8a6238', [x, 262], [x + 84, 262], [x + 74, 312], [x + 10, 312]);
      for (let k = 0; k < 6; k++) line(g, 'rgba(60,36,14,.5)', 2, [x + 5 + k * 0.8, 270 + k * 7], [x + 79 - k * 0.8, 270 + k * 7]);
      for (let k = 0; k < 9; k++) { const u = x + 12 + k * 7.4; line(g, pick(LOAF, r), 9, [u, 262], [u + (k - 4) * 3.4, 204 + Math.abs(k - 4) * 4]); }
    }
    for (let k = 0; k < 3; k++) { const y = 306 - k * 28, w = 34 - k * 9; oval(g, 160, y + 9, w + 6, 4, '#e9e4d8'); ball(g, 160, y - 5, w, 13, ['#f4ead8', '#7a4426', '#f0c9cf'][k]); for (let q = -2; q < 3; q++) ball(g, 160 + q * w * 0.36, y - 17, 3.6, 3.6, '#b3202a'); }
  },
  cafe(g, r) {
    for (const x of [58, 160, 262]) lampShade(g, x, 60 + ((x * 7) % 18), '#1f2a28', 1.15);
    for (const x of [24, 194]) {
      const f = 314;
      line(g, '#2a2d2f', 5, [x + 50, f], [x + 50, f - 72]), oval(g, x + 50, f, 18, 3.6, '#2a2d2f'), oval(g, x + 50, f - 74, 34, 5, '#c4a071'), oval(g, x + 50, f - 72, 34, 4, 'rgba(60,40,20,.5)');
      ball(g, x + 40, f - 81, 5.4, 5.4, '#f4f1ea'), oval(g, x + 40, f - 76, 9, 2, '#f4f1ea'), rect(g, x + 60, f - 92, 6, 16, 'rgba(210,226,230,.8)');
      chair(g, x - 6, f, '#8a5a34', 1.02), g.save(), g.translate(x + 106, 0), g.scale(-1, 1), chair(g, 0, f, '#8a5a34', 1.02), g.restore();
    }
    leaves(g, r, 160, 250, 17, 34, 70), shape(g, '#b4653f', [146, 280], [174, 280], [170, 314], [150, 314]);
  },
  taverna(g, r) {
    // a lace curtain over the lower half, as high as somebody who eats
    line(g, '#b08a3c', 4, [4, 158], [316, 158]);
    for (let k = 0; k < N; k += 15) wash(g, k, 160, 15, 78, 'rgba(250,247,238,.86)', 'rgba(238,232,218,.8)'), rect(g, k + 11, 160, 3, 78, 'rgba(120,110,94,.28)'), oval(g, k + 7.5, 238, 7.5, 6, 'rgba(244,240,230,.84)'), oval(g, k + 7.5, 222, 2.6, 2.6, 'rgba(90,80,66,.4)'), oval(g, k + 7.5, 180, 2, 2, 'rgba(90,80,66,.3)');
    for (const x of [36, 132, 228]) shape(g, '#b4653f', [x, 290], [x + 34, 290], [x + 29, 316], [x + 5, 316]), leaves(g, r, x + 17, 278, 21, 13, 44), [0, 1, 2, 3].forEach((k) => ball(g, x + 4 + k * 9, 268 + ((k * 7) % 9), 4.4, 4.4, '#c8322a'));
  },
  grill(g, r) {
    rect(g, 0, 236, N, 9, '#c8cdce'), rect(g, 0, 236, N, 2, '#ffffff'), box(g, 0, 245, N, 71, '#a9b0b2');
    for (let k = 0; k < 6; k++) rect(g, 12 + k * 52, 222, 44, 14, 'rgba(210,226,230,.4)'), row(g, r, 14 + k * 52, 38, 235, (x, b, q) => (ball(g, x + 4, b - 4, 4.6, 4.2, pick(k % 2 ? ['#b83a2c', '#c8463a'] : ['#e9dfc6', '#7fa644', '#d8b04a'], q)), 8.6));
    for (const x of [92, 226]) line(g, '#3a3d40', 1.6, [x, 0], [x, 46]), oval(g, x, 58, 12, 12, '#fff0c8'), oval(g, x, 50, 13, 6, '#3a3d40');
  },
  butcher(g, r) {
    for (const [x, c] of [[26, '#f0c419'], [128, '#f4f2ea'], [232, '#f0c419']]) rect(g, x, 92 + (x % 13), 62, 40, c), rect(g, x + 8, 102 + (x % 13), 46, 7, '#b3202a'), rect(g, x + 14, 114 + (x % 13), 34, 10, '#23262c'), line(g, 'rgba(60,60,60,.7)', 1.2, [x + 31, 0], [x + 31, 92 + (x % 13)]);
    leaves(g, r, 160, 306, 154, 7, 130);
  },
  fruit(g, r) {
    const heap = [['#e07a1f', '#e88a2a'], ['#c8322a', '#b5281f'], ['#7fae3a', '#93bf4c'], ['#e6c52f', '#f0d548']];
    for (let k = 0; k < 4; k++) crate(g, r, 6 + k * 78, 258, 73, 54, heap[k], 8.4);
    leaves(g, r, 40, 250, 26, 10, 40), leaves(g, r, 276, 250, 28, 11, 44);
  },
  clothes(g, r) {
    rect(g, 0, 302, N, 14, '#efe9dd'), rect(g, 0, 302, N, 2, '#ffffff');
    dummy(g, 78, 303, 1.12, '#e9e2d6', pick(['#8c3a37', '#b99b73', '#3c506b'], r), '#23262d', true), dummy(g, 162, 303, 1.18, '#e9e2d6', pick(['#23262d', '#5d6b58'], r), '#b99b73', false), dummy(g, 246, 303, 1.1, '#e9e2d6', pick(['#e7e1d4', '#b25b3a', '#c98a9a'], r), '#33302e', true);
    box(g, 18, 282, 26, 20, '#7a4a2a'), line(g, '#7a4a2a', 3, [24, 282], [26, 270], [36, 270], [38, 282]), oval(g, 292, 297, 11, 5, '#7a1f2c');
  },
  books(g, r) {
    box(g, 0, 270, N, 46, '#7a5636'), rect(g, 0, 266, N, 6, '#a07a4c');
    for (let k = 0; k < 8; k++) { const x = 8 + k * 39, h = 44 + r() * 12, c = pick(['#7b2a26', '#274468', '#e3dcc8', '#2f5a45', '#c9862f', '#23262d', '#d8d0bd'], r), dark = !/^#[de]/.test(c); shape(g, c, [x, 266], [x + 31, 266], [x + 29, 266 - h], [x + 2, 266 - h]), rect(g, x + 7, 274 - h, 18, 4, dark ? '#efe6cc' : '#7b2a26'), rect(g, x + 9, 282 - h, 14, 2.4, dark ? 'rgba(239,230,204,.8)' : 'rgba(60,40,30,.7)'), oval(g, x + 15.5, 250, 7, 7, dark ? 'rgba(239,230,204,.55)' : 'rgba(123,42,38,.55)'); }
    for (const x of [34, 250]) for (let k = 0; k < 5; k++) box(g, x + (k % 2) * 3, 304 - k * 7, 36, 6.4, pick(['#7b2a26', '#274468', '#e3dcc8', '#2f5a45'], r));
  },
  hair(g, r) {
    // prices that were right in 2009, and a plant that likes the damp
    rect(g, 214, 128, 74, 100, 'rgba(246,242,234,.93)'), rect(g, 222, 138, 58, 9, '#7a1f2c');
    for (let k = 0; k < 7; k++) rect(g, 222, 156 + k * 9.4, 24 + r() * 14, 3, 'rgba(40,36,34,.7)'), rect(g, 268, 156 + k * 9.4, 12, 3, 'rgba(40,36,34,.7)');
    shape(g, '#e9e4da', [34, 272], [84, 272], [76, 316], [42, 316]);
    for (let k = 0; k < 15; k++) { const t = -1.57 + (k - 7) * 0.19, l = 66 + r() * 34; line(g, pick(GREENS, r), 6.4, [59, 274], [59 + Math.cos(t) * l * 0.6, 274 + Math.sin(t) * l * 0.72], [59 + Math.cos(t) * l, 274 + Math.sin(t) * l * 0.86]); }
  },
  small(g, r) {
    box(g, 0, 286, N, 30, '#efe9dd');
    for (let k = 0; k < 4; k++) { const x = 40 + k * 80; box(g, x - 30, 262 - (k % 2) * 16, 60, 24 + (k % 2) * 16, '#2a2430'); const y = 262 - (k % 2) * 16; shape(g, '#d8cfbd', [x - 13, y], [x + 13, y], [x + 16, y - 22], [x + 6, y - 34], [x + 5, y - 48], [x - 5, y - 48], [x - 6, y - 34], [x - 16, y - 22]), (g.strokeStyle = k % 2 ? '#e6bf55' : '#eef2f4'), (g.lineWidth = 2.6), g.beginPath(), g.arc(x, y - 36, 13, 0.4, 2.74), g.stroke(), oval(g, x, y - 21, 3.4, 3.4, k % 2 ? '#e6bf55' : '#5fa8d8'); }
  },
  tools(g, r) {
    for (let k = 0; k < 5; k++) { const x = 8 + k * 62; for (let q = 0; q < 2 + (k % 2); q++) { const c = pick(LOUD, r), y = 314 - q * 34; rect(g, x, y - 32, 44, 32, '#e6e8e6'), wash(g, x, y - 32, 44, 32, 'rgba(255,255,255,.3)', 'rgba(0,0,0,.3)', true), rect(g, x, y - 25, 44, 17, c), oval(g, x + 22, y - 32, 22, 3.4, '#b9bec0'); } }
    for (const [x, c] of [[286, '#2f6b4a'], [300, '#b3202a'], [312, '#2c5a8a']]) line(g, '#a07a4c', 4, [x, 300], [x - 6, 150]), shape(g, c, [x - 9, 290], [x + 9, 290], [x + 12, 316], [x - 12, 316]);
    for (const x of [70, 160, 250]) line(g, '#22252a', 1.4, [x, 0], [x, 54]), ball(g, x, 66, 14, 14, '#fff0cf');
  },
  flowers(g, r) {
    for (let k = 0; k < 5; k++) {
      const x = 34 + k * 63, y = 300, c = [['#d8405a', '#b82a44'], ['#e8b52f', '#d99a1f'], ['#f4f0e6', '#e6dcc8'], ['#b86ab0', '#94488c'], ['#e0662f', '#c84f1f']][k], high = 46 + (k % 2) * 22;
      leaves(g, r, x, y - high, 27, 30, 60);
      for (let q = 0; q < 26; q++) { const t = r() * TAU, d = Math.sqrt(r()); ball(g, x + Math.cos(t) * 27 * d, y - high - 14 + Math.sin(t) * 22 * d, 5.6, 5.2, pick(c, r)); }
      shape(g, '#7d8689', [x - 17, y - 24], [x + 17, y - 24], [x + 12, y + 16], [x - 12, y + 16]), rect(g, x - 17, y - 24, 34, 3, '#c3c9cb');
    }
  },
  market(g, r) {
    for (let k = 0; k < 4; k++) { const x = 6 + k * 80, c = pick(['#5fa8d8', '#c0392b', '#2f8a4a', '#d8b04a'], r); for (let q = 0; q < 2 + (k % 2); q++) { const y = 316 - q * 40; rect(g, x, y - 38, 66, 38, 'rgba(214,232,240,.88)'); for (let i = 0; i < 6; i++) rect(g, x + 1 + i * 11, y - 29, 9.4, 28, c), rect(g, x + 4 + i * 11, y - 36, 3.6, 8, '#f4f2ea'), rect(g, x + 2.4 + i * 11, y - 27, 1.8, 24, 'rgba(255,255,255,.55)'); } }
    for (const [x, y, c] of [[30, 90, '#e0a526'], [136, 84, '#b3202a'], [240, 92, '#e0a526']]) rect(g, x, y, 56, 40, c), rect(g, x + 7, y + 7, 42, 8, '#fdf8e6'), rect(g, x + 14, y + 20, 28, 13, '#fdf8e6');
  },
  office(g, r) {
    // photographs of flats with a sea view, on wires
    for (let k = 0; k < 4; k++) {
      const x = 14 + k * 77;
      for (const u of [8, 54]) line(g, 'rgba(120,126,130,.9)', 1.2, [x + u, 0], [x + u, 250]);
      for (let q = 0; q < 3; q++) { const y = 92 + q * 56; rect(g, x, y, 62, 46, '#f6f4ee'), rect(g, x + 4, y + 4, 34, 28, pick(['#7fb0c8', '#c9b88f', '#8fa87a', '#d8c4a8'], r)), rect(g, x + 8, y + 16, 22, 16, pick(['#e9e2d2', '#b98d68', '#d8d4cc'], r)); for (let i = 0; i < 4; i++) rect(g, x + 41, y + 7 + i * 6, 16, 2.4, 'rgba(50,50,54,.7)'); rect(g, x + 4, y + 36, 40, 5, '#b3202a'); }
    }
  },
};

/** Paints one of the layers, `size` pixels across: its rooms in the order of ROOM, from the bottom left. random(seed): a source of numbers of its own for each, so that a change to one leaves the others alone. */
export function paintShops(g, layer, size, random) {
  const half = Math.floor(layer / 4), all = half ? FRONTS : BACKS, cell = size / 2;
  for (const [name, k] of Object.entries(ROOM)) {
    if (k >> 2 !== layer % 4) continue;
    g.save(), g.translate((k & 1) * cell, k & 2 ? 0 : cell), g.beginPath(), g.rect(0, 0, cell, cell), g.clip(), g.scale(cell / N, cell / N);
    all[name](g, random(k * 2 + half + 5));
    if (!half) close(g);
    g.restore();
  }
}
