// The periptero: what it sells, painted at start-up like all other pictures (textures.js), and how it stands on the pavement (chunk.worker.js).
// No titles, brands or faces that exist. N is 512; g has the size of a whole picture.
const N = 512, TAU = Math.PI * 2, SANS = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const fill = (g, c, x, y, w, h) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
const disc = (g, c, x, y, r, s = r) => ((g.fillStyle = c), g.beginPath(), g.ellipse(x, y, r, s, 0, 0, TAU), g.fill());
const shape = (g, c, ...pts) => ((g.fillStyle = c), g.beginPath(), pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), g.closePath(), g.fill());
function text(g, s, x, y, size, col, wide, align = 'center', weight = 800) {
  (g.fillStyle = col), (g.textAlign = align), (g.font = `${weight} ${size}px ${SANS}`), g.fillText(s, x, y, wide);
}
/** Paints within a frame, from its top left corner. */
function within(g, x, y, w, h, draw) {
  g.save(), g.translate(x, y), g.beginPath(), g.rect(0, 0, w, h), g.clip(), draw(w, h), g.restore();
}

const FRILL = 40; // the strip with the writing on the edge of the awning, at the top of the first picture
/** Parts of the two pictures, as Props.part wants them: from the left, from below, width, height. */
const cut = (x, y, w, h) => [x / N, (N - y - h) / N, w / N, h / N];
const PAPERS = cut(0, FRILL, 256, N - FRILL), COVERS = cut(256, FRILL, 256, N - FRILL), BOTH = cut(0, FRILL, N, N - FRILL), EDGE = cut(0, 0, N, FRILL);
const FRIDGE = cut(0, 0, 256, N), HATCH = cut(256, 0, 256, 208), BAGS = cut(256, 208, 256, 176), ICES = cut(256, 384, 256, 128);

const NEWS = [ // name, its colours, the headline, what is under it
  ['ΤΑ ΧΘΕΣΙΝΑ', '#b3202a', '#fff', ['ΒΡΕΘΗΚΕ', 'ΠΑΡΚΙΝΓΚ'], 'Αναζητείται ο λόγος'],
  ['Η ΓΚΡΙΝΙΑ', '#f0ede2', '#15171a', ['ΠΑΛΙ', 'ΔΕΥΤΕΡΑ'], 'Τι λένε οι ειδικοί'],
  ['ΤΟ ΦΑΝΑΡΙ', '#1f6b43', '#fff', ['ΕΜΕΙΝΕ', 'ΠΡΑΣΙΝΟ'], 'Μαρτυρίες οδηγών'],
  ['Ο ΓΕΙΤΟΝΑΣ', '#1d4b86', '#fff', ['ΤΑ ΑΚΟΥΣΕ', 'ΟΛΑ'], 'Λεπτός ο τοίχος'],
  ['Η ΕΞΕΔΡΑ', '#e9862a', '#15171a', ['ΕΦΤΑΙΓΕ', 'Ο ΑΕΡΑΣ'], 'Δεν μπήκε ούτε ένα'],
  ['Ο ΚΑΦΕΣ', '#5a3a26', '#f3e6cf', ['ΔΥΟ ΩΡΕΣ', 'ΤΟ ΕΝΑ'], 'Αντέχει το φρέντο'],
];
function paper(g, [name, back, ink, head, below], w, h, r) {
  fill(g, '#e9e4d6', 0, 0, w, h);
  fill(g, back, 4, 4, w - 8, 25), text(g, name, w / 2, 25, 22, ink, w - 16);
  head.forEach((s, i) => text(g, s, w / 2, 57 + i * 27, 28, '#15171a', w - 12));
  // a photograph, and columns that nobody reads from a car
  const y = 91, pw = w * 0.52, tone = 60 + r() * 60;
  fill(g, `rgb(${tone + 40},${tone + 44},${tone + 50})`, 6, y, pw, 40), fill(g, `rgb(${tone - 20},${tone - 18},${tone - 16})`, 6, y + 26, pw, 14);
  disc(g, `rgb(${tone + 90},${tone + 66},${tone + 50})`, 6 + pw * (0.3 + 0.4 * r()), y + 17, 8, 10);
  for (let k = 0; k < 8; k++) fill(g, 'rgba(24,24,26,.5)', 12 + pw, y + k * 5, (w - pw - 18) * (k % 4 === 3 ? 0.6 : 1), 2);
  text(g, below, w / 2, y + 53, 12, '#8d1c22', w - 12);
}
const COVER = [ // name, ground, ink, what is on it
  ['ΜΟΔΑ', '#e9d3cc', '#a3203a', 'face'], ['ΤΑΞΙ', '#2d3a45', '#f4c430', 'car'], ['ΚΟΥΖΙΝΑ', '#f0e7d2', '#8f2a1e', 'dish'], ['ΣΤΑΡ', '#c9252f', '#fff', 'face'],
  ['ΣΤΑΥΡΟΛΕΞΑ', '#f2d24a', '#15171a', 'grid'], ['ΣΚΑΦΗ', '#5fa3c4', '#fff', 'boat'], ['ΣΠΙΤΙ', '#d9d6c8', '#3c4a3c', 'house'], ['ΥΓΕΙΑ', '#dfeadb', '#2a7a4a', 'face'],
  ['ΨΑΡΕΜΑ', '#2f6f86', '#f3ead6', 'fish'], ['ΖΩΔΙΑ', '#3b2a5c', '#f0c95a', 'moon'], ['ΜΩΡΟ', '#f4dfe0', '#4a7fae', 'face'], ['4×4', '#b8763a', '#15171a', 'car'],
  ['ΓΑΜΟΣ', '#f3efe8', '#b08d4a', 'face'], ['ΣΟΥΝΤΟΚΟΥ', '#dfe6ec', '#1d4b86', 'grid'], ['ΤΑΞΙΔΙΑ', '#f0a45c', '#1c3d52', 'house'], ['ΓΛΥΚΑ', '#5a3326', '#f7d9b0', 'dish'],
  ['ΡΟΚ', '#17181b', '#e6e3da', 'face'], ['ΚΗΠΟΣ', '#7fa65a', '#fff', 'house'], ['ΜΗΧΑΝΕΣ', '#d6402b', '#fff', 'car'], ['ΘΑΛΑΣΣΑ', '#9fcad6', '#14415c', 'boat'],
];
function cover(g, [name, back, ink, what], w, h, r) {
  fill(g, back, 0, 0, w, h);
  const x = w / 2, y = h * 0.62;
  if (what === 'face') {
    const skin = ['#e8bd9a', '#d9a27c', '#c58a62'][Math.floor(r() * 3)], hair = ['#2a1b14', '#6b3f22', '#d0a458', '#1a1a1d'][Math.floor(r() * 4)];
    disc(g, hair, x, y - 4, 16, 21), disc(g, ['#26374c', '#8c2f3a', '#e6e0d2', '#3d5a48'][Math.floor(r() * 4)], x, h + 6, 25, 22), fill(g, skin, x - 5, y + 8, 10, 14), disc(g, skin, x, y - 1, 11, 14), disc(g, hair, x - 3, y - 14, 12, 6);
    for (const s of [-1, 1]) fill(g, '#2a201c', x + s * 5 - 2, y - 3, 4, 2);
    fill(g, '#a8323a', x - 4, y + 6, 8, 2);
  } else if (what === 'car') {
    shape(g, ink, [6, y + 8], [10, y - 2], [18, y - 4], [24, y - 14], [42, y - 14], [48, y - 3], [w - 4, y], [w - 4, y + 8]);
    fill(g, 'rgba(30,44,54,.8)', 26, y - 11, 15, 7), disc(g, '#101113', 18, y + 8, 6), disc(g, '#101113', w - 16, y + 8, 6);
  } else if (what === 'dish') disc(g, '#f7f4ec', x, y, 23, 18), disc(g, '#c0562c', x, y, 15, 11), disc(g, '#e9b04a', x - 5, y - 2, 6, 4), disc(g, '#5f8a3a', x + 6, y + 3, 5, 3);
  else if (what === 'grid') {
    fill(g, '#fff', x - 21, y - 20, 42, 42);
    for (let k = 0; k < 49; k++) if (r() < 0.32) fill(g, '#15171a', x - 21 + (k % 7) * 6, y - 20 + Math.floor(k / 7) * 6, 6, 6);
  } else if (what === 'boat') fill(g, 'rgba(16,70,100,.75)', 0, y + 8, w, h), shape(g, '#fff', [x - 18, y + 4], [x + 20, y + 4], [x + 12, y + 13], [x - 12, y + 13]), shape(g, '#f7f4ec', [x, y + 1], [x, y - 26], [x + 17, y + 1]), shape(g, '#d6402b', [x - 2, y + 1], [x - 2, y - 20], [x - 13, y + 1]);
  else if (what === 'house') fill(g, 'rgba(70,96,60,.8)', 0, y + 12, w, h), fill(g, '#f7f2e6', x - 17, y - 8, 34, 24), shape(g, '#b4543a', [x - 21, y - 7], [x, y - 22], [x + 21, y - 7]), fill(g, '#2f5f86', x - 5, y + 2, 9, 14);
  else if (what === 'fish') disc(g, '#e9d9b0', x - 3, y, 18, 8), shape(g, '#e9d9b0', [x + 12, y], [x + 24, y - 9], [x + 24, y + 9]), disc(g, '#15171a', x - 14, y - 2, 2);
  else disc(g, '#f0d58c', x, y, 17), disc(g, back, x + 7, y - 4, 15);
  text(g, name, x, 17, name.length > 5 ? 15 : 20, ink, w - 6);
  for (let k = 0; k < 3; k++) fill(g, ink, k === 1 ? w - 24 : 5, h - 26 + k * 7, 14 + 5 * r(), 3);
}

/** Layer 9: the writing on the awning, today's papers on their pegs, magazines on their shelves. */
export function press(g, r) {
  fill(g, '#fff', 0, 0, N, FRILL);
  for (let i = 0; i < 26; i++) shape(g, 'rgba(0,0,0,.1)', [i * 20, FRILL], [i * 20 + 10, FRILL - 5], [i * 20 + 20, FRILL]);
  text(g, 'ΤΥΠΟΣ  ·  ΤΣΙΓΑΡΑ  ·  ΠΑΓΩΤΑ  ·  ΨΙΛΙΚΑ', N / 2, 28, 27, 'rgba(18,20,22,.88)', N - 40);
  fill(g, '#2b2d2f', 0, FRILL, N, N);
  const rows = (N - FRILL) / 3;
  NEWS.forEach((n, i) => {
    const x = (i % 2) * 128 + 5, y = FRILL + Math.floor(i / 2) * rows + 7;
    fill(g, 'rgba(0,0,0,.4)', x + 3, y + 3, 118, rows - 9);
    within(g, x, y, 118, rows - 9, (w, h) => paper(g, n, w, h, r));
    for (const u of [22, 90]) fill(g, '#c98f3f', x + u, y - 5, 6, 15);
  });
  const high = (N - FRILL) / 5;
  for (let j = 4; j >= 0; j--) {
    fill(g, '#17181a', 256, FRILL + (j + 1) * high - 7, 256, 7);
    for (let i = 0; i < 4; i++) within(g, 258 + i * 64, FRILL + j * high + 3, 60, high - 10, (w, h) => cover(g, COVER[j * 4 + i], w, h, r));
    fill(g, 'rgba(190,196,198,.8)', 256, FRILL + (j + 1) * high - 16, 256, 3); // the wire that holds them
  }
}

/** Layer 10, lit from within after dark: a fridge of drinks, the hatch, crisps, and the front of the ice-cream chest. */
export function cold(g, r) {
  within(g, 0, 0, 256, N, (w, h) => {
    fill(g, '#22282c', 0, 0, w, h), fill(g, '#1c5f9e', 8, 8, w - 16, 64), fill(g, '#3c8fd0', 8, 8, w - 16, 5);
    text(g, 'ΝΕΡΑ · ΧΥΜΟΙ', w / 2, 53, 36, '#fff', w - 36);
    const top = 84, low = h - 52, G = g.createLinearGradient(0, top, 0, low);
    G.addColorStop(0, '#f3fafb'), G.addColorStop(0.2, '#cfdde1'), G.addColorStop(1, '#a7b9bf'), (g.fillStyle = G), g.fillRect(16, top, w - 32, low - top);
    const kinds = [['#dff0f6', '#2f7fc0', 0], ['#f2861e', '#f7f3ea', 1], ['#7a1a16', '#e9e4da', 1], ['#3f9a4c', '#f4e04a', 2], ['#d9282f', '#f4f1ea', 2], ['#e6b93a', '#7a3a1a', 1], ['#dff0f6', '#2a8f8a', 0], ['#6d4a2c', '#f3e6cf', 2], ['#b8d84a', '#2a6a3a', 1], ['#f4f1ea', '#1d4b86', 2]];
    for (let j = 0; j < 5; j++) {
      const y = top + ((j + 1) * (low - top)) / 5 - 5;
      for (let i = 0; i < 9; i++) {
        const [c, label, tall] = kinds[(j * 3 + Math.floor(i / 3) * 2 + (j === 0 ? 0 : 1)) % 10], x = 21 + i * 24.2, W = 19, H = tall === 2 ? 38 : 58;
        fill(g, c, x, y - H, W, H), fill(g, label, x, y - H * 0.62, W, H * 0.3);
        if (tall < 2) fill(g, 'rgba(160,184,192,1)', x, y - H, 5, 12), fill(g, 'rgba(160,184,192,1)', x + W - 5, y - H, 5, 12), fill(g, label, x + 5, y - H - 5, W - 10, 6);
        fill(g, 'rgba(255,255,255,.45)', x + 3, y - H + 12, 3, H - 14), fill(g, 'rgba(10,20,26,.28)', x + W - 4, y - H + 12, 4, H - 12);
      }
      fill(g, '#eef2f2', 16, y, w - 32, 4), fill(g, 'rgba(20,30,36,.4)', 16, y + 4, w - 32, 6);
      for (let i = 0; i < 3; i++) fill(g, '#f4d548', 40 + i * 72, y - 1, 26, 7); // prices
    }
    shape(g, 'rgba(255,255,255,.2)', [40, top], [112, top], [60, low], [16, low], [16, top + 60]);
    fill(g, '#c9ced0', w - 15, 210, 7, 110), fill(g, '#15181a', 8, h - 46, w - 16, 38);
    for (let i = 0; i < 14; i++) fill(g, '#3a4146', 18 + i * 16, h - 40, 9, 26);
  });
  within(g, 256, 0, 256, 208, (w, h) => {
    // he sits among the packets and looks at you
    fill(g, '#3a2f24', 0, 0, w, h);
    const packs = ['#f2efe8', '#c1272d', '#f2efe8', '#1f4e8c', '#d9b24a', '#2c7a58', '#f2efe8', '#23262a', '#8a9aa6'];
    for (let j = 0; j < 6; j++) {
      for (let i = 0; i < 17; i++) { const c = packs[Math.floor((r() * 0.5 + (i >> 1) * 0.31 + j * 0.17) * 9) % 9]; fill(g, c, 4 + i * 15, 10 + j * 25, 12, 19), fill(g, 'rgba(20,20,22,.4)', 4 + i * 15, 21 + j * 25, 12, 5); }
      fill(g, '#8b6a42', 0, 30 + j * 25, w, 3);
    }
    fill(g, '#fffbe8', 20, 2, w - 40, 6);
    disc(g, '#5b6b58', 150, 206, 58, 56), shape(g, '#e4ddcc', [138, 152], [162, 152], [150, 178]);
    disc(g, '#cf9d78', 150, 116, 23, 29), disc(g, '#cf9d78', 127, 118, 5, 8), disc(g, '#cf9d78', 173, 118, 5, 8), disc(g, '#d9d4c8', 150, 94, 24, 12), fill(g, '#cf9d78', 134, 95, 32, 14), fill(g, '#bd8a68', 141, 138, 18, 16);
    for (const s of [-1, 1]) disc(g, '#2a201c', 150 + s * 10, 113, 3.4), fill(g, '#b9b2a4', 150 + s * 10 - 7, 104, 14, 4), shape(g, '#b9b2a4', [150, 126], [150 + s * 17, 135], [150 + s * 3, 134]);
    disc(g, '#bd8a68', 150, 121, 5, 6);
    // gum, lighters, and what he is tired of saying
    fill(g, '#6d6a62', 0, 178, w, 30);
    for (let i = 0; i < 12; i++) fill(g, ['#e23b4a', '#3aa05a', '#f0c23a', '#3a7fc0', '#f2efe8'][(i * 3) % 5], 6 + i * 21, 162 + (i % 3) * 3, 18, 26), fill(g, 'rgba(255,255,255,.55)', 8 + i * 21, 168 + (i % 3) * 3, 14, 5);
    g.save(), g.translate(12, 84), g.rotate(-0.04), fill(g, '#f7f5ee', 0, 0, 92, 62), text(g, 'ΔΕΝ ΔΙΝΟΥΜΕ', 46, 27, 17, '#1b3f86', 86), text(g, 'ΟΔΗΓΙΕΣ', 46, 50, 21, '#b3202a', 86), g.restore();
  });
  within(g, 256, 208, 256, 176, (w, h) => {
    fill(g, '#26282a', 0, 0, w, h);
    const bags = [['#d8232f', '#f6d13c'], ['#f2b51e', '#b3202a'], ['#2f8f4a', '#f4efe0'], ['#2a63b0', '#f6d13c'], ['#e8762a', '#fff'], ['#7a2f86', '#f4e04a']];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const [c, l] = bags[(i + j * 2) % 6], x = i * 42.5 + 3, y = j * 58 + 5;
      shape(g, c, [x, y], [x + 37, y], [x + 35, y + 8], [x + 38, y + 27], [x + 35, y + 44], [x + 37, y + 51], [x, y + 51], [x + 2, y + 44], [x - 1, y + 27], [x + 2, y + 8]);
      disc(g, l, x + 18, y + 22, 14, 9), disc(g, '#e8bb5a', x + 21, y + 38, 8, 5), fill(g, 'rgba(255,255,255,.35)', x + 5, y + 7, 4, 38), fill(g, 'rgba(255,255,255,.3)', x, y, 37, 3), fill(g, 'rgba(0,0,0,.22)', x + 31, y + 8, 5, 38);
    }
  });
  within(g, 256, 384, 256, 128, (w, h) => {
    fill(g, '#f3f5f4', 0, 0, w, h), fill(g, '#d5313c', 0, 0, w, 14), fill(g, '#cfd5d6', 0, h - 14, w, 14);
    text(g, 'ΠΑΓΩΤΑ', 92, 82, 50, '#1c5f9e', 156);
    for (const [x, c, d] of [[186, '#5a3020', '#8a5636'], [213, '#e8536a', '#f7b0bd'], [240, '#f0b83a', '#f7dd92']]) fill(g, '#d9b98a', x - 3, 78, 6, 26), fill(g, c, x - 10, 38, 20, 44), disc(g, c, x, 38, 10), fill(g, d, x - 6, 38, 4, 38);
  });
}

/** How it stands: a cabin that can hardly be seen for what hangs on it, fridges and an ice-cream chest round it, an awning over everything.
    P: Props of chunk.worker.js, L its layers; (x, y, z) the middle, a the direction of its front, wide in metres, pick what kind of owner. */
export function periptero(P, L, x, y, z, a, wide, pick) {
  const r = [Math.cos(a), Math.sin(a)], n = [-r[1], r[0]], hw = wide / 2, hd = Math.min(1.1, hw * 0.75), WHITE = 0xffffff;
  const at = (u, v, h) => [x + r[0] * u + n[0] * v, y + h, z + r[1] * u + n[1] * v];
  const F = [n[0], 0, n[1]], B = [-n[0], 0, -n[1]], R = [r[0], 0, r[1]], E = [-r[0], 0, -r[1]];
  const trim = pick < 0.5 ? 0xd9b23a : pick < 0.75 ? 0x3f6f58 : 0x7a5433, cloth = pick < 0.3 ? 0xe9e4d6 : pick < 0.55 ? 0x3d8a5c : pick < 0.8 ? 0xe0a13a : 0x5b8fbe;
  /** Something flat and upright on one of the four sides: from u0 to u1 as one stands before it, o out from the middle. */
  const flat = (side, u0, u1, o, h0, h1, layer, part) => {
    const q = side === F ? (u, h) => at(u, o, h) : side === B ? (u, h) => at(-u, -o, h) : side === R ? (u, h) => at(o, -u, h) : (u, h) => at(-o, u, h);
    P.quad(q(u0, h0), q(u1, h0), q(u1, h1), q(u0, h1), side, layer, WHITE).part(...part);
  };
  const box = (u, v, h, hu, hv, hh, col, layer = L.plain) => P.box(at(u, v, h), r, n, hu, hv, hh, layer, col);
  box(0, 0, 0, hw + 0.03, hd + 0.03, 0.22, 0x55534e), box(0, 0, 0.22, hw, hd, 2.4, trim);
  // the hatch with its shelf, crisps under it; papers and magazines on what is left of the wall
  const half = Math.min(0.72, hw * 0.44), side = hw - half;
  flat(F, -half, half, hd + 0.03, 0.98, 1.98, L.fridge, HATCH), flat(F, -half, half, hd + 0.04, 0.3, 0.9, L.fridge, BAGS);
  box(0, hd + 0.17, 0.91, half + 0.06, 0.17, 0.05, 0xb9b5aa), box(0, hd + 0.05, 1.98, half + 0.05, 0.05, 0.08, trim);
  for (const s of [-1, 1]) flat(F, s < 0 ? -hw + 0.03 : half + 0.07, s < 0 ? -half - 0.07 : hw - 0.03, hd + 0.05, 0.36, 2.06, L.press, side > 1.2 ? BOTH : s < 0 ? PAPERS : COVERS);
  for (const s of [R, E]) flat(s, -hd + 0.05, hd - 0.05, hw + 0.04, 0.4, 2.1, L.press, BOTH);
  const third = (2 * hw - 0.12) / 3;
  [[L.press, COVERS], [L.fridge, BAGS], [L.press, PAPERS]].forEach(([layer, part], k) => flat(B, -hw + 0.06 + k * third, -hw + (k + 1) * third, hd + 0.04, layer === L.fridge ? 1.0 : 0.4, 2.05, layer, part));
  // a fridge at each end, the ice creams before one of them, today's papers on a stand before the other, and water by the dozen
  for (const s of [-1, 1]) {
    box(s * (hw + 0.75), -0.1, 0, 0.36, 0.36, 1.92, 0x23292d), flat(F, s * (hw + 0.75) - 0.35, s * (hw + 0.75) + 0.35, 0.27, 0.05, 1.9, L.fridge, FRIDGE);
    flat(F, s * (hw + 0.1) - 0.27, s * (hw + 0.1) + 0.27, hd + 0.42, 1.62, 2.24, L.fridge, BAGS);
  }
  const c = hw + 0.42, v = hd + 0.72;
  box(-c, v, 0.06, 0.58, 0.31, 0.78, 0xf1f2ef), box(-c, v, 0.84, 0.6, 0.33, 0.06, 0x8fb0bd), flat(F, -c - 0.57, -c + 0.57, v + 0.32, 0.08, 0.82, L.fridge, ICES);
  box(c, v - 0.06, 0, 0.42, 0.2, 0.5, 0x3a3d40), P.quad(at(c - 0.44, v + 0.3, 0.34), at(c + 0.44, v + 0.3, 0.34), at(c + 0.44, v - 0.16, 1.12), at(c - 0.44, v - 0.16, 1.12), [n[0] * 0.86, 0.5, n[1] * 0.86], L.press, WHITE).part(...cut(0, FRILL, 256, ((N - FRILL) / 3) * 2));
  for (const [u, h] of [[0, 0], [0.46, 0], [0.2, 0.31]]) box(hw * 0.35 + u, -hd - 0.36, h, 0.21, 0.15, 0.3, 0xa8cfe0);
  // the awning, its writing, its poles, and the tube that is never switched off
  const W = hw + 1.35, D = hd + 1.3, top = 2.68, low = 2.32, up = (u, v) => { const l = Math.hypot(u, 0.94, v); return [(r[0] * u + n[0] * v) / l, 0.94 / l, (r[1] * u + n[1] * v) / l]; };
  P.quad(at(-W, D, low), at(W, D, low), at(hw, hd, top), at(-hw, hd, top), up(0, 0.34), L.stripes, cloth, 2, 1);
  P.quad(at(W, -D, low), at(-W, -D, low), at(-hw, -hd, top), at(hw, -hd, top), up(0, -0.34), L.stripes, cloth, 2, 1);
  P.quad(at(W, D, low), at(W, -D, low), at(hw, -hd, top), at(hw, hd, top), up(0.34, 0), L.stripes, cloth, 1.5, 1);
  P.quad(at(-W, -D, low), at(-W, D, low), at(-hw, hd, top), at(-hw, -hd, top), up(-0.34, 0), L.stripes, cloth, 1.5, 1);
  box(0, 0, 2.62, hw, hd, 0.1, 0x8f8d86);
  for (const [s, l, o] of [[F, W, D], [B, W, D], [R, D, W], [E, D, W]]) for (const k of [-1, 0]) flat(s, l * k, l * (k + 1), o, low - 0.27, low, L.press, EDGE);
  for (const u of [-W + 0.05, W - 0.05]) for (const v of [-D + 0.05, D - 0.05]) box(u, v, 0, 0.025, 0.025, low, 0x9a9c9a);
  box(0, hd + 0.55, 2.36, 0.6, 0.03, 0.05, 0xf4fbff, L.globe);
}
