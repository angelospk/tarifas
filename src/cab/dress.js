// What a cab wears whose driver has bought it from the street seller: a leopard cover on the wheel, a fringe from a retired coach along the windscreen,
// a large crocheted doily over the dashboard, and blue lights under it. None of it is of any use.
// Fetched by own.js for those who have any of it. All of it wears the shaders the cab has already, so nothing has to be compiled for it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inSteps } from '../breathe.js';
import { SMALL } from '../level.js';
import { U } from '../world/materials.js';
import { spent } from '../world/photo.js';
import { wt } from './body.js';
import { onDash, onRim, RIM } from './cabin.js';
import { crochet } from './crochet.js';
import { compiled, lerp, mesh, pane, skin, sm, stuff, tube, V } from './kit.js';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
/** The same spots in every cab. */
function dice(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
}
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w, c.height = h;
  return { c, g: c.getContext('2d') };
}
function canvas(w, h, wrap) {
  const { c, g } = sheet(w, h);
  const t = spent(new THREE.CanvasTexture(c)); // all of them are painted once, before anybody sees them
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { g, t };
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

// ---------------------------------------------------------------- the doily
const LACE = { z: 0.108, x: 0.7, r: 0.243 }; // its middle, between the taximeter and the icon, and how large it is: a good hand's breadth of it hangs over the edge of the dashboard
const VENT = 0.4955; // how far the slats and the little handle of a vent stand out
/** Where a point of it lies, a across and b towards the driver, in metres from its middle. up: metres above what it lies on. Past the edge it hangs down, in soft folds. */
function laid(a, b, up) {
  const z = LACE.z + a, EDGE = 0.78, N = 40;
  let t = 0.35, p = onDash(t, z);
  for (let q = 0; q < 6; q++) (t += (p[0] - LACE.x) * 0.95), (p = onDash(t, z)); // below its middle
  const to = b < 0 ? 0.02 : EDGE, step = (to - t) / N;
  let left = Math.abs(b), n = [0, 1];
  for (let q = 1; q <= N; q++) {
    const next = onDash(t + step * q, z), dx = next[0] - p[0], dy = next[1] - p[1], l = Math.hypot(dx, dy);
    if (l > 0) n = b < 0 ? [-dy / l, dx / l] : [dy / l, -dx / l];
    if (l >= left) { const k = left / l; return [p[0] + dx * k + n[0] * up, p[1] + dy * k + n[1] * up, z]; }
    (left -= l), (p = next);
  }
  const fold = sm(0, 0.05, left) * (0.0035 + 0.0035 * Math.sin(z * 74 + 1.2) + 0.002 * Math.sin(z * 171));
  const x = p[0] - fold - left * 0.05, vent = sm(0.004, 0.02, left) * sm(0.29, 0.125, Math.abs(z)); // it lies over the vents, which stand out
  return [lerp(x, Math.min(x, VENT - fold * 0.6), vent) - up, p[1] - left, z];
}
/** Real threads with real holes between them (crochet.js), and under them the shadow that they throw on what they lie on. */
function* doily() {
  const all = new THREE.Group(), size = SMALL ? 1024 : 1536, { c, g } = sheet(size, size);
  yield* crochet(g, size);
  const soft = canvas(192, 192);
  soft.g.imageSmoothingQuality = 'high', soft.g.drawImage(c, 0, 0, 192, 192), (soft.g.globalCompositeOperation = 'source-in'), soft.g.fillRect(0, 0, 192, 192);
  yield;
  // where there is no thread the picture has its colour all the same, or every thread would have a black rim from further away
  const data = new Uint8Array(size * size * 4), rows = 64;
  for (let y = 0; y < size; y += rows) {
    data.set(g.getImageData(0, y, size, rows).data, y * size * 4);
    for (let i = y * size * 4; i < (y + rows) * size * 4; i += 4) if (data[i + 3] < 24) (data[i] = 205), (data[i + 1] = 192), (data[i + 2] = 166);
    yield;
  }
  c.width = c.height = 0;
  const map = new THREE.DataTexture(data, size, size);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true, onUpdate: () => ((map.onUpdate = null), (map.image.data = null)) });
  const [n, m] = SMALL ? [56, 18] : [96, 34], round = (up) => {
    const at = skin(Array.from({ length: m + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, i) => { const w = (i / n) * TAU, k = (r / m) * LACE.r; return laid(Math.sin(w) * k, Math.cos(w) * k, up); }))), { uv } = at.attributes;
    for (let r = 0, i = 0; r <= m; r++) for (let k = 0; k <= n; k++, i++) uv.setXY(i, 0.5 + (Math.sin((k / n) * TAU) * r) / m / 2, 0.5 + (Math.cos((k / n) * TAU) * r) / m / 2);
    return at;
  };
  mesh(round(0.0006), cut({ depthWrite: false, map: soft.t, color: 0, roughness: 1, specularIntensity: 0, opacity: 0.7 }), all, false).renderOrder = 1;
  yield;
  mesh(round(0.0028), cut({ depthWrite: false, map, roughness: 0.95, specularIntensity: 0.15 }), all, false).renderOrder = 2;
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
const GLOW = { p: V(0.3, 0.9, 0.02), c: new THREE.Color(0.1, 0.28, 1), d: 1.7, k: 0.4 };

// ---------------------------------------------------------------- where it goes
const MADE = { leopard, fringe, doily, lights };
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
    const { fringe, lights } = this.made, { cabin } = this, d = Math.min(dt, 0.033), night = U.night.value;
    for (const [id, g] of Object.entries(this.made)) g.children[0].visible = has.has(id);
    const on = !!lights && has.has('lights');
    cabin.glow = on ? GLOW : null;
    if (on) lights.children[0].userData.blue.emissiveIntensity = 0.55 + 0.75 * night;
    if (fringe) for (const [i, s] of fringe.children[0].userData.swings.entries()) {
      // as the beads at the mirror, only shorter
      const { a, b } = cabin.swing, stiff = 150 + 14 * ((i * 5) % PARTS);
      s.va += ((a * 1.3 - s.a) * stiff - s.va * 4) * d, (s.a += s.va * d);
      s.vb += ((b * 1.3 - s.b) * stiff - s.vb * 4) * d, (s.b += s.vb * d);
      s.part.rotation.set(clamp(s.b, -0.3, 0.3) * 0.25, 0, clamp(s.a, -0.7, 0.7));
    }
  }
}
