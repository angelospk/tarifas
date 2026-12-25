// What a cab wears whose driver has bought it from the street seller: a leopard cover on the wheel, a shaggy rug on the dashboard, a fringe from a retired coach along the windscreen,
// a doily for the taximeter, and blue lights under the dashboard. None of it is of any use.
// Fetched by own.js for those who have any of it. All of it wears the shaders the cab has already, so nothing has to be compiled for it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inSteps } from '../breathe.js';
import { SMALL } from '../level.js';
import { U } from '../world/materials.js';
import { spent } from '../world/photo.js';
import { wt } from './body.js';
import { onDash, onRim, RIM, well } from './cabin.js';
import { compiled, lerp, mesh, pane, skin, sm, stuff, tube, V } from './kit.js';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
/** The same rug and the same spots in every cab. */
function dice(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
}
function canvas(w, h, wrap) {
  const c = document.createElement('canvas');
  c.width = w, c.height = h;
  const t = spent(new THREE.CanvasTexture(c)); // all of them are painted once, before anybody sees them
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { g: c.getContext('2d'), t };
}

/** For what has the outline of its picture. */
const cut = (o) => Object.assign(pane({ side: THREE.DoubleSide, ...o }), { alphaTest: 0 });

// ---------------------------------------------------------------- the leopard
const PLUSH = 0.0026; // metres that the cover is thick
/** Rosettes on tawny plush, seamless both ways. */
function spots(w, h) {
  const { g, t } = canvas(w, h, true), roll = dice(7), placed = [], R = h * 0.092;
  g.fillStyle = '#c9944e', g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    const x = roll() * w, y = roll() * h, r = h * (0.2 + roll() * 0.3), light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, i % 2 ? 'rgba(232,190,122,.4)' : 'rgba(158,98,36,.35)'), light.addColorStop(1, 'rgba(190,130,60,0)');
    g.fillStyle = light, g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const apart = (a, b, all) => { const d = Math.abs(a - b); return Math.min(d, all - d); };
  for (let i = 0; i < 9000; i++) {
    const x = roll() * w, y = roll() * h, r = R * (0.72 + roll() * 0.5);
    if (placed.some((q) => Math.hypot(apart(x, q[0], w), apart(y, q[1], h)) < (r + q[2]) * 1.1)) continue;
    placed.push([x, y, r]);
    const turn = roll() * TAU, parts = r < R * 0.82 ? 1 : 2 + Math.floor(roll() * 3), flat = 0.72 + roll() * 0.25, lumps = Array.from({ length: 40 }, () => roll());
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx < -r * 2 || x + dx > w + r * 2 || y + dy < -r * 2 || y + dy > h + r * 2) continue;
      g.save();
      g.translate(x + dx, y + dy), g.rotate(turn), g.scale(1, flat);
      if (parts > 1) (g.fillStyle = 'rgba(140,78,26,.75)'), g.beginPath(), g.arc(0, 0, r * 0.7, 0, 7), g.fill();
      g.fillStyle = '#23130a';
      if (parts === 1) g.beginPath(), g.ellipse(0, 0, r * 0.55, r * 0.42, 0, 0, 7), g.fill();
      else for (let k = 0; k < parts; k++) {
        const a0 = (k / parts) * TAU + 0.16, a1 = ((k + 1) / parts) * TAU - 0.22;
        for (let n = 0; n < 9; n++) {
          const a = lerp(a0, a1, n / 8), q = r * (0.2 + 0.12 * lumps[k * 9 + n]) * (n % 8 ? 1 : 0.7);
          g.beginPath(), g.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, q, 0, 7), g.fill();
        }
      }
      g.restore();
    }
  }
  // the pile, all combed the same way
  for (let i = 0; i < w * h * 0.035; i++) (g.fillStyle = i % 2 ? 'rgba(255,226,170,.13)' : 'rgba(40,20,8,.13)'), g.fillRect(roll() * w, roll() * h, 1, 3 + roll() * 5);
  return t;
}
function* leopard() {
  const all = new THREE.Group(), [n, m] = SMALL ? [96, 14] : [160, 22], map = spots(SMALL ? 1024 : 2048, SMALL ? 102 : 204);
  yield;
  mesh(skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, k) => onRim((i / n) * TAU, (-k / m) * TAU, PLUSH)))), stuff({ map, roughness: 0.95, specularIntensity: 0.35 }), all);
  const { uv } = all.children[0].geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  // laced up along the inside, as such covers are
  const lace = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU, b = ((i + 1) / 64) * TAU, s = i % 2 ? 1 : -1, on = (w, k) => onRim(w, Math.PI + k * 0.3, PLUSH + 0.0007);
    lace.push(on(a, s), on((a + b) / 2, 0));
  }
  mesh(tube(lace, 0.0007, SMALL ? 256 : 640, true, 4), stuff({ color: 0x2a1a10, roughness: 0.8 }), all, false);
  return all;
}

// ---------------------------------------------------------------- the rug
const LOCK = SMALL ? { apart: 0.0165, thick: 0.0042 } : { apart: 0.0128, thick: 0.0037 };
/** What stands on the dashboard: [x, z, how far around it the wool is short]. In trinkets.js, fine.js and cabin.js. */
const STANDS = [[0.7, 0.155, 0.04], [0.73, 0.25, 0.055], [0.7, 0.33, 0.05], [0.645, -0.055, 0.03], [0.64, -0.612, 0.05], [0.635, -0.183, 0.045]];
/** Wool, seamless both ways: curly strands, one over the other. */
function* wool(size) {
  const { g, t } = canvas(size, size, true), roll = dice(5), unit = size / 256;
  g.fillStyle = '#8f8168', g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    if (i % 60 === 59) yield;
    const x = roll() * size, y = roll() * size, turn = roll() * TAU, long = (26 + roll() * 26) * unit, bend = (roll() - 0.5) * 26 * unit, c = Math.cos(turn), s = Math.sin(turn), light = Math.min(1, 0.45 + i / 900 + roll() * 0.2), of = (k) => Math.round(k * light);
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      const a = x + dx, b = y + dy, m = long + 6 * unit;
      if (a < -m || a > size + m || b < -m || b > size + m) continue;
      g.beginPath(), g.moveTo(a, b), g.bezierCurveTo(a + c * long * 0.35 - s * bend, b + s * long * 0.35 + c * bend, a + c * long * 0.7 + s * bend, b + s * long * 0.7 - c * bend, a + c * long, b + s * long);
      g.strokeStyle = 'rgba(84,70,48,.38)', g.lineWidth = 7.5 * unit, g.stroke();
      g.strokeStyle = `rgb(${of(252)},${of(244)},${of(226)})`, g.lineWidth = 5 * unit, g.stroke();
      g.strokeStyle = 'rgba(255,252,242,.35)', g.lineWidth = 1.6 * unit, g.stroke();
    }
  }
  return t;
}
/** One lock of it: soft wool, turned a little, and not two locks of quite the same white. */
function fibres() {
  const { g, t } = canvas(128, 128, true), roll = dice(3);
  g.fillStyle = '#efe7d4', g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const x = roll() * 128, y = roll() * 128, long = 30 + roll() * 50, k = roll();
    g.strokeStyle = k < 0.4 ? 'rgba(170,152,120,.22)' : 'rgba(255,253,246,.3)', g.lineWidth = 1.5 + roll() * 3.5;
    for (const a of [-128, 0, 128]) for (const b of [-128, 0, 128]) g.beginPath(), g.moveTo(x + a, y + b), g.quadraticCurveTo(x + a + 8, y + b + long / 2, x + a + 26, y + b + long), g.stroke();
  }
  return t;
}
function* rug() {
  const all = new THREE.Group(), roll = dice(11), fleece = stuff({ map: yield* wool(SMALL ? 256 : 512), roughness: 1, specularIntensity: 0.15 }), yarn = stuff({ map: fibres(), roughness: 1, specularIntensity: 0.15 }), bare = (x, z) => well(z) > 0.02 && x < 0.865; // where the hood over the dials is
  // the skin it grows on, a little higher than the dashboard
  const under = [];
  for (const [a, b] of [[-0.757, -0.585], [-0.155, 0.757]]) under.push(skin(Array.from({ length: 22 }, (_, r) => Array.from({ length: Math.round((b - a) / 0.025) }, (_, c, n = Math.round((b - a) / 0.025) - 1) => {
    const [x, y, z] = onDash(0.17 + (r / 21) * 0.62, lerp(b, a, c / n));
    return [x - (r > 18 ? 0.003 : 0), y + 0.005 + 0.004 * Math.sin(z * 190 + r * 1.7) * Math.cos(r * 2.3 + z * 70), z];
  }))));
  const base = mergeGeometries(under), { uv, position } = base.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getZ(i) / 0.1, (position.getX(i) - position.getY(i)) / 0.1);
  mesh(base, fleece, all, false);
  yield;
  // and the locks
  const p = [], n = [], u = [], idx = [], SIDES = SMALL ? 3 : 4, STEPS = SMALL ? 2 : 5, line = Array.from({ length: 60 }, (_, i) => onDash(0.17 + (i / 59) * 0.62, 0)), way = [0];
  for (let i = 1; i < 60; i++) way.push(way[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const at = (d) => { const i = Math.max(1, way.findIndex((w) => w >= d)); return 0.17 + ((i - 1 + (d - way[i - 1]) / (way[i] - way[i - 1])) / 59) * 0.62; };
  const c = V(), next = V(), T = V(), S = V(), W = V(), N = V(), up = V(0, 1, 0), length = way[59];
  for (let row = 0; row * LOCK.apart < length; row++) {
    yield;
    for (let z0 = -0.752; z0 < 0.754; z0 += LOCK.apart) {
      const d = clamp((row + roll() * 0.9 - 0.2) * LOCK.apart, 0, length - 1e-4), z = z0 + (roll() - 0.5) * LOCK.apart, [x, y] = onDash(at(d), z), turn = roll() * TAU, size = roll(), wave = roll() * TAU, edge = sm(length - 0.06, length - 0.012, d);
      if (bare(x, z) || Math.abs(z) > 0.757) continue;
      const low = STANDS.reduce((k, [a, b, r]) => Math.min(k, sm(r * 0.6, r * 1.3, Math.hypot(x - a, z - b))), 1), short = lerp(0.3, 1, low);
      // they fall anywhere, but at the front edge towards the driver, and away from the glass
      let dx = Math.cos(turn) - 1.4 * edge - 0.5 * sm(0.05, 0, d), dz = Math.sin(turn) * (1 - 0.55 * edge);
      const l = Math.hypot(dx, dz) || 1, long = 0.04 * (0.7 + 0.6 * size) * short * (1 - 0.05 * edge), high = 0.016 * (0.6 + 0.8 * roll()) * short, tint = roll(), first = p.length / 3;
      (dx /= l), (dz /= l);
      const on = (k, o) => {
        const side = (Math.sin(k * 4.4 + wave) - Math.sin(wave)) * 0.0055 * short, f = long * k * (1 - 0.3 * edge * k);
        return o.set(x + dx * f - dz * side, y + 0.003 + high * Math.sin(Math.min(k * 1.15, 1) * Math.PI * 0.86) - edge * long * 0.95 * k * k, z + dz * f + dx * side);
      };
      for (let i = 0; i <= STEPS; i++) {
        const k = i / STEPS, end = i === STEPS, r = end ? 0 : LOCK.thick * (0.8 + 0.4 * size) * lerp(0.7, 1, low) * (1 - 0.45 * k * k);
        on(end ? 1 : k * 0.94 * (STEPS / (STEPS - 1)), c), on((end ? 1 : k * 0.94 * (STEPS / (STEPS - 1))) + 0.02, next);
        T.subVectors(next, c).normalize(), S.crossVectors(T, up).normalize(), W.crossVectors(S, T);
        for (let q = 0; q < (end ? 1 : SIDES); q++) {
          const a = (q / SIDES) * TAU + wave, co = Math.cos(a), si = Math.sin(a);
          N.set(0, 0, 0).addScaledVector(S, co).addScaledVector(W, si);
          p.push(c.x + N.x * r, c.y + N.y * r, c.z + N.z * r);
          N.multiplyScalar(0.55).addScaledVector(up, lerp(-0.5, 1, sm(0, 0.55, k))).normalize(); // soft: the tips get their light from above, and hardly any of it reaches the roots
          n.push(N.x, N.y, N.z);
          u.push(tint + a / TAU / 4, tint * 3 + k);
        }
      }
      for (let i = 0; i < STEPS; i++) for (let q = 0; q < SIDES; q++) {
        const a = first + i * SIDES + q, b = first + i * SIDES + ((q + 1) % SIDES);
        if (i === STEPS - 1) idx.push(a, first + STEPS * SIDES, b);
        else idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    }
  }
  const hair = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2]]) hair.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  hair.setIndex(idx);
  mesh(hair, yarn, all, false);
  return all;
}

// ---------------------------------------------------------------- the fringe
const PARTS = 6, HALF = 0.556, CORD = 0.022, BALLS = 3;
/** A burgundy braid with cords and little balls. What hangs does so in parts, and each swings a little after the one beside it. */
function* fringe() {
  const all = new THREE.Group(), { g, t } = canvas(64, 64, true), gold = stuff({ color: 0xc99b3a, roughness: 0.5 }), wine = stuff({ color: 0x7c1320, roughness: 0.9 });
  g.fillStyle = '#6d0f1b', g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d2a545', g.fillRect(0, 0, 64, 7), g.fillRect(0, 56, 64, 8);
  g.strokeStyle = '#d2a545', g.lineWidth = 5;
  g.beginPath(), g.moveTo(-4, 44), g.lineTo(16, 20), g.lineTo(32, 44), g.lineTo(48, 20), g.lineTo(68, 44), g.stroke();
  const on = (z, down) => { const [x, y] = wt(z); return [x - 0.0135 + down * 0.18, y - 0.017 - down, z]; };
  const braid = skin([0, 0.004, 0.0115, 0.0155].map((d, i) => Array.from({ length: 49 }, (_, c) => { const [x, y, z] = on(lerp(HALF, -HALF, c / 48), d); return [x + (i % 3 ? 0 : 0.0025), y, z]; }))), { uv } = braid.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 74);
  mesh(braid, stuff({ map: t, roughness: 0.8 }), all, false);
  yield;
  const swings = [];
  for (let k = 0; k < PARTS; k++) {
    const from = lerp(-HALF, HALF, k / PARTS), to = lerp(-HALF, HALF, (k + 1) / PARTS), part = new THREE.Group(), [x0, y0, z0] = on((from + to) / 2, 0.014), cords = [], balls = [], many = SMALL ? 21 : 33, hang = (i) => (i % (many / BALLS) === (many / BALLS - 1) / 2 ? 0.006 : 0); // longer where a ball hangs
    part.position.set(x0, y0, z0);
    for (let i = 0; i < many; i++) {
      const [x, y, z] = on(lerp(from, to, (i + 0.5) / many), 0.014);
      const long = CORD + hang(i);
      cords.push(new THREE.CylinderGeometry(0.0014, 0.0021, long, 5, 1, true).translate(x - x0, y - y0 - long / 2, z - z0));
      if (hang(i)) balls.push(new THREE.IcosahedronGeometry(0.0078, SMALL ? 1 : 2).translate(x - x0, y - y0 - long - 0.0055, z - z0));
    }
    mesh(mergeGeometries(cords), gold, part, false), mesh(mergeGeometries(balls), wine, part, false);
    all.add(part);
    swings.push({ part, a: 0, va: 0, b: 0, vb: 0 });
  }
  all.userData.swings = swings;
  return all;
}

// ---------------------------------------------------------------- the doilies
/** Crochet: rounds of holes, and a scalloped edge. */
function lace(size) {
  const { g, t } = canvas(size, size), c = size / 2, R = c * 0.98, hole = (r, a, q, long = 1) => (g.save(), g.translate(c + Math.cos(a) * r * R, c + Math.sin(a) * r * R), g.rotate(a), g.beginPath(), g.ellipse(0, 0, q * R * long, q * R, 0, 0, 7), g.fill(), g.restore());
  g.fillStyle = '#f4efe2';
  g.beginPath();
  for (let i = 0; i <= 480; i++) { const a = (i / 480) * TAU, r = R * (0.9 + 0.1 * Math.abs(Math.sin(a * 9))); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 18; i++) hole(0.905, ((i + 0.5) / 18) * TAU, 0.035);
  for (let i = 0; i < 54; i++) hole(0.81, (i / 54) * TAU, 0.029, 1.3);
  for (let i = 0; i < 18; i++) hole(0.655, (i / 18) * TAU, 0.062, 1.35), hole(0.7, ((i + 0.5) / 18) * TAU, 0.026);
  for (let i = 0; i < 36; i++) hole(0.5, (i / 36) * TAU, 0.027, 1.4);
  for (let i = 0; i < 12; i++) hole(0.335, (i / 12) * TAU, 0.05, 1.6);
  for (let i = 0; i < 8; i++) hole(0.15, (i / 8) * TAU, 0.03, 1.4);
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(120,100,70,.4)', g.lineWidth = size / 256;
  for (const r of [0.22, 0.43, 0.57, 0.75, 0.87]) g.beginPath(), g.arc(c, c, R * r, 0, 7), g.stroke();
  for (let i = 0; i < 180; i++) { const a = (i / 180) * TAU; g.beginPath(), g.moveTo(c + Math.cos(a) * R * 0.1, c + Math.sin(a) * R * 0.1), g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R), g.globalAlpha = 0.3, g.stroke(), g.globalAlpha = 1; }
  return t;
}
const BOX = { at: [0.66, 0.952, -0.055], turn: 0.34, lean: 0.12, top: 0.0335, deep: 0.023 }; // the taximeter, as cabin.js has it
/** a, b: half its size across and towards the driver, place: where a point of it lies. */
const cloth = (a, b, place, n = 40, m = 14) => {
  const g = skin(Array.from({ length: m + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, i) => { const w = (i / n) * TAU, k = r / m; return place(Math.cos(w) * k * a, Math.sin(w) * k * b); }))), { uv } = g.attributes;
  for (let r = 0, i = 0; r <= m; r++) for (let k = 0; k <= n; k++, i++) uv.setXY(i, 0.5 + (Math.cos((k / n) * TAU) * r) / m / 2, 0.5 + (Math.sin((k / n) * TAU) * r) / m / 2);
  return g;
};
function* doily() {
  const all = new THREE.Group(), cotton = cut({ map: lace(SMALL ? 256 : 512), roughness: 0.95, specularIntensity: 0.2 }), over = new THREE.Group(), under = new THREE.Group();
  yield;
  over.position.set(...BOX.at), over.rotation.set(-BOX.lean, -Math.PI / 2 - BOX.turn, 0, 'YXZ');
  mesh(cloth(0.076, 0.0362, (x, z) => {
    const past = Math.abs(z) - BOX.deep, s = Math.sign(z); // what is past the edge hangs down, in folds
    return past < 0 ? [x, BOX.top + 0.0004, z] : [x, BOX.top - past, s * (BOX.deep + 0.0012 + 0.0016 * Math.sin(Math.min(1, past / 0.008) * 1.57) + Math.sin(x * 210) * past * 0.09)];
  }), cotton, over, false);
  under.position.set(0.695, 0, 0.155);
  mesh(cloth(0.075, 0.075, (x, z) => [x, onDash(clamp(0.6 - (0.695 + x - 0.6) * 1.15, 0.1, 0.9), 0.155 + z)[1] + 0.0012, z]), cotton, under, false);
  all.add(over, under);
  all.userData.under = under;
  return all;
}

// ---------------------------------------------------------------- the blue lights
/** A strip from the electrical shop, stuck under the wood where one sees the glue. */
function* lights() {
  const all = new THREE.Group(), blue = stuff({ color: 0x0a1230, roughness: 0.4, emissive: 0x2a5cff, emissiveIntensity: 1 });
  const line = (y, out) => Array.from({ length: 41 }, (_, i) => { const z = lerp(-0.74, 0.76, i / 40), [x] = onDash(0.86, z); return [x + out, y - z * z * 0.035, z]; });
  mesh(tube(line(0.7925, -0.0035), 0.0023, 120, false, 5), blue, all, false);
  yield;
  all.userData.blue = blue;
  return all;
}
const GLOW = { p: V(0.3, 0.9, 0.02), c: new THREE.Color(0.1, 0.28, 1), d: 2.4, k: 0.4 };

// ---------------------------------------------------------------- where it goes
const MADE = { leopard, rug, fringe, doily, lights };
export class Dress {
  constructor(cabin, view) {
    Object.assign(this, { cabin, view, made: {} });
  }
  /** Makes one of them and hands it to the card. It is seen once `update` says so. */
  async make(id) {
    const { cabin } = this, thing = await inSteps(MADE[id]()), g = new THREE.Group();
    g.add(thing);
    thing.visible = false;
    (id === 'leopard' ? cabin.wheel : cabin.scene).add(g);
    cabin.hideRear.push(g); // the mirror does without, and shows it again after that
    await compiled(this.view, cabin, [g]);
    this.made[id] = g;
  }
  update(dt, car, has) {
    const { fringe, lights, doily, rug } = this.made, { cabin } = this, d = Math.min(dt, 0.033), night = U.night.value;
    for (const [id, g] of Object.entries(this.made)) g.children[0].visible = has.has(id);
    const on = !!lights && has.has('lights');
    cabin.glow = on ? GLOW : null;
    if (on) lights.children[0].userData.blue.emissiveIntensity = 0.55 + 0.75 * night;
    if (doily) doily.children[0].userData.under.position.y = rug && has.has('rug') ? 0.017 : 0;
    if (fringe) for (const [i, s] of fringe.children[0].userData.swings.entries()) {
      // as the beads at the mirror, only shorter
      const { a, b } = cabin.swing, stiff = 150 + 14 * ((i * 5) % PARTS);
      s.va += ((a * 1.3 - s.a) * stiff - s.va * 4) * d, (s.a += s.va * d);
      s.vb += ((b * 1.3 - s.b) * stiff - s.vb * 4) * d, (s.b += s.vb * d);
      s.part.rotation.set(clamp(s.b, -0.3, 0.3) * 0.25, 0, clamp(s.a, -0.7, 0.7));
    }
  }
}
