// MOCK-UP: names of companies on the roofs of the tall blocks along the avenues, and the lit fronts of cinemas.
import { rnd } from '../../tools/geo.mjs';
import { beside } from './houses.js';
import { CINEMAS } from './arrows-map.js';
import { type } from './letters.js';
const NAMES = [['ΑΥΡΙΟ Α.Ε.', '#2f7be8'], ['ΘΑ ΔΟΥΜΕ ΑΣΦΑΛΙΣΤΙΚΗ', '#e8373f'], ['ΕΘΝΙΚΗ ΑΝΑΒΟΛΗ', '#f4f4ef'], ['ΠΡΟΣΩΡΙΝΗ ΚΑΤΑΣΚΕΥΑΣΤΙΚΗ', '#f0a020'], ['ΓΝΩΣΤΟΣ & ΥΙΟΙ ΣΥΜΒΟΥΛΟΙ', '#3fb46a'], ['ΤΡΑΠΕΖΑ ΥΠΟΜΟΝΗΣ', '#2f7be8'], ['ΚΑΤΟΠΙΝ ΕΟΡΤΩΝ ΣΥΜΜΕΤΟΧΕΣ', '#e8373f'], ['ΔΙΕΘΝΗΣ ΞΑΔΕΡΦΟΣ', '#f4f4ef']];
const FILMS = [['ΚΕΝΤΡΟ ΔΕΝ ΠΑΩ', 'ΔΡΑΜΑ. ΔΙΑΡΚΕΙΑ: ΑΝΑΛΟΓΩΣ ΤΗΝ ΚΙΝΗΣΗ'], ['Ο ΥΔΡΑΥΛΙΚΟΣ ΕΡΧΕΤΑΙ', 'ΕΠΙΣΤΗΜΟΝΙΚΗΣ ΦΑΝΤΑΣΙΑΣ'], ['ΨΙΛΑ ΔΕΝ ΕΧΕΤΕ;', 'ΘΡΙΛΕΡ'], ['ΠΕΡΑΣΤΕ ΑΥΡΙΟ', '18Η ΕΒΔΟΜΑΔΑ']];
export function topped(b, c, want, flat, P, L, layout, wallPlan) {
  const ring = b.rings[0], edges = ring.map((A, i) => { const B = ring[(i + 1) % ring.length]; return { A, B, i, len: Math.hypot(B[0] - A[0], B[1] - A[1]) }; });
  // the cinema first
  for (const [X, Z, name] of CINEMAS) {
    const p = [X - c.ox, Z - c.oz], shop = c.shops.find((s) => s[4] === name && Math.hypot(s[0] / 50 - p[0], s[1] / 50 - p[1]) < 45); if (!shop) continue;
    const at0 = [shop[0] / 50, shop[1] / 50], e = edges.filter((e) => e.A[2] === 1 && e.len > 4 && beside(at0, e.A, e.B) < 1.2).sort((a, d) => beside(at0, a.A, a.B) - beside(at0, d.A, d.B))[0];
    if (!e || c.shown?.has(name)) continue;
    (c.shown ??= new Set()).add(name); layout(b, c.ox, c.oz);
    const { A, B, len } = e, r = [(A[0] - B[0]) / len, (A[1] - B[1]) / len], n = [-r[1], r[0]], wide = Math.min(len - 0.6, 9), mid = Math.max(wide / 2 + 0.2, Math.min(len - wide / 2 - 0.2, (at0[0] - B[0]) * r[0] + (at0[1] - B[1]) * r[1])), at = (u, o, y) => [B[0] + r[0] * u + n[0] * o, y, B[1] + r[1] * u + n[1] * o], y = b.y + 3.25, film = FILMS[Math.floor(rnd(Math.round(X), 9) * FILMS.length)];
    P.box(at(mid, 0.9, y), r, n, wide / 2, 0.9, 1.35, L.plain, 0x7c1420);
    const j = want('film' + film[0], 560, 84, (g) => { g.fillStyle = '#efe3c4', g.fillRect(0, 0, 560, 84), g.strokeStyle = '#b3202a', g.lineWidth = 6, g.strokeRect(3, 3, 554, 78), g.fillStyle = '#17181b', g.textAlign = 'center', g.font = type('tight', 40, 700), g.fillText(film[0], 280, 44, 520), g.fillStyle = '#b3202a', g.font = type('plain', 19, 600), g.fillText(film[1], 280, 70, 520); });
    const [fx, fy, fz] = at(mid, 1.82, y + 0.675); flat(j, fx, fy, fz, r, wide / 2, wide / 2 * 84 / 560, 0.28);
    // the name down the wall, seen along the avenue
    const word = 'ΣΙΝΕΜΑ', hh = 2.9, v = want('sine', 64, 400, (g) => { g.fillStyle = '#7c1420', g.fillRect(0, 0, 64, 400), g.fillStyle = '#ffd36b', g.textAlign = 'center', g.font = type('tight', 58, 700); [...word].forEach((l, k) => g.fillText(l, 32, 58 + k * 65)); }), [bx, by, bz] = at(Math.min(len - 0.4, mid + wide / 2 - 0.3), 0.75, y + 2.1 + hh);
    P.box(at(Math.min(len - 0.4, mid + wide / 2 - 0.3), 0.75, by - hh), r, n, 0.05, 0.47, hh * 2, L.plain, 0x7c1420);
    for (const s of [1, -1]) flat(v, bx + r[0] * 0.07 * s, by, bz + r[1] * 0.07 * s, [n[0] * -s, n[1] * -s], 0.46, hh, 1.3);
  }
  if (b.levels < 6 || ![0, 2, 5].includes(b.style)) return;
  const e = edges.filter((e) => e.A[2] === 1 && e.A[3] === 3 && e.len > 11).sort((a, d) => d.len - a.len)[0];
  if (!e || rnd(b.seed, 901) > (b.style === 2 ? 0.75 : 0.22)) return;
  layout(b, c.ox, c.oz);
  if (b.up.length) return;
  const { A, B, len } = e, r = [(A[0] - B[0]) / len, (A[1] - B[1]) / len], n = [-r[1], r[0]], [word, ink] = NAMES[Math.floor(rnd(b.seed, 902) * NAMES.length)], tall = b.levels > 8 ? 1.9 : 1.4, px = Math.round(word.length * 37), wide = Math.min(len - 1.5, (tall * px) / 64), h = Math.min(tall, (wide * 64) / px), o = 0.12, y = b.top + b.parapet + 0.35, x = B[0] + r[0] * len / 2 + n[0] * o, z = B[1] + r[1] * len / 2 + n[1] * o;
  flat(want('top' + word, px, 64, (g) => { g.clearRect(0, 0, px, 64), g.fillStyle = ink, g.textAlign = 'center', g.font = type('plain', 58, 700), g.fillText(word, px / 2, 54, px - 6); }), x, y + h / 2, z, r, wide / 2, h / 2, 2.2);
  for (const up of [0.12, h * 0.72]) P.box([x - n[0] * 0.12, y + up, z - n[1] * 0.12], r, n, wide / 2, 0.03, 0.06, L.plain, 0x55585a);
  for (let s = -wide / 2; s <= wide / 2 + 0.01; s += wide / Math.max(2, Math.round(wide / 2.5))) P.box([x + r[0] * s - n[0] * 0.12, y - 0.5, z + r[1] * s - n[1] * 0.12], r, n, 0.03, 0.03, h + 0.3, L.plain, 0x55585a);
}
