// The windscreen gets dirty as somebody drives, slowly and not by much: dust, dried drops and a few flies. Rain takes it off, and so does whoever washes the glass at a red light (street/washer.js).
// Where the wipers have gone it stays thin, so nobody has to drive half blind.
import * as THREE from 'three';
import { bought } from '../game/bought.js';
import { stroke, WIPE } from './glass.js';

const W = 512, H = 301, WIDE = 1.36, HIGH = 0.8; // dots, and the metres that they cover
const FULL = 11 * 60; // seconds of driving until it is as dirty as it gets. A cab that stands gathers a third of that
const RAIN = 25, WASH = 0.7; // seconds in which most of it is gone, in the rain and under a sponge
const ROWS = 6; // of the picture in one frame: it is wanted by nobody before the cab has driven for a while
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How much is there after dt more seconds. rain: from 0 to 1, foam: somebody has soap on the glass, or the wipers do. */
export function settle(dirt, dt, { speed = 0, rain = 0, foam = false }) {
  if (foam) return dirt * Math.exp(-dt / WASH);
  if (rain > 0.04) return dirt * Math.exp((-dt * Math.min(1, rain * 2.5)) / RAIN);
  return Math.min(1, dirt + (dt / FULL) * (0.33 + 0.67 * Math.min(1, speed / 6)));
}

function hash(x, y) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b), (h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35));
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
/** How thick the dust lies at a place on the glass, from 0 to 1. x, y: metres, as in glass.js. */
export function dust(x, y) {
  let film = 0.62 + 0.38 * smooth(0.45, 0, y); // the road comes from below
  for (const b of WIPE.blades) {
    const p = stroke(b, x, y), inside = Math.min(p.r - b.r0, b.r1 - p.r, p.a * p.r, (WIPE.sweep - p.a) * p.r), line = 0.65 * noise(p.r * 60, p.a * 1.1 + b.at[0] * 40) + 0.35 * noise(p.r * 170, p.a * 2);
    // thin where the blade goes, in lines along its way, and pushed together where it turns back
    film = Math.min(film, 1 - (0.88 - 0.42 * line ** 3) * smooth(-0.002, 0.014, inside)) + 0.3 * Math.exp(-((inside / 0.006) ** 2)) * noise(x * 60, y * 60);
  }
  const cloud = 0.6 * noise(x * 7, y * 7 + 9) + 0.4 * noise(x * 31 + 5, y * 24);
  return Math.min(1, Math.max(0, film * (0.45 + 0.75 * cloud) + 0.12 * (noise(x * 190, y * 190) - 0.5)));
}
/** The picture of it, a few rows at a time: first how thick the dust is, then the spots. */
function* picture(bytes) {
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) bytes[(j * W + i) * 2] = 255 * dust((i / (W - 1)) * WIDE, (j / (H - 1)) * HIGH);
    if (j % ROWS === ROWS - 1) yield;
  }
  const swept = (x, y) => WIPE.blades.some((b) => { const { r, a } = stroke(b, x, y); return r > b.r0 && r < b.r1 && a > 0 && a < WIPE.sweep; });
  for (let n = 0; n < 230; n++) {
    const x = hash(n, 1) * WIDE, y = hash(n, 2) * HIGH, fly = n < 9;
    if (swept(x, y) && (fly || n % 4)) continue; // the blade has taken most of them
    const R = fly ? 0.0045 + 0.003 * hash(n, 3) : 0.0018 + 0.0032 * hash(n, 3) ** 3, dark = fly ? 0.85 : 0.3 + 0.4 * hash(n, 4), k = (W - 1) / WIDE, far = R * 2.6;
    for (let j = Math.max(0, Math.floor((y - far) * k)); j <= Math.min(H - 1, (y + far) * k); j++) for (let i = Math.max(0, Math.floor((x - far) * k)); i <= Math.min(W - 1, (x + far) * k); i++) {
      const dx = i / k - x, dy = j / k - y, l = Math.hypot(dx, fly && dy > 0 ? dy * 0.45 : dy) * (1 + (fly ? 0.7 : 0.25) * (noise(Math.atan2(dy, dx) * 2 + n * 7, n) - 0.5)); // a fly runs up the glass
      const q = (j * W + i) * 2 + 1;
      bytes[q] = Math.max(bytes[q], 255 * dark * smooth(R * 1.35, R * 0.6, l));
    }
  }
}

export class Dirt {
  /** glass: what the windscreen's shader is told. */
  constructor(glass) {
    Object.assign(this, { glass, kept: bought.dirt });
  }
  update(dt, how) {
    const { glass } = this;
    bought.dirt = settle(bought.dirt, dt, how);
    if (Math.abs(bought.dirt - this.kept) > 0.04) (this.kept = bought.dirt), bought.save();
    if (bought.dirt > 0.02 && !this.made) this.make();
    glass.dirt.value = this.made ? bought.dirt : 0;
  }
  make() {
    this.bytes ??= new Uint8Array(W * H * 2);
    this.rows ??= picture(this.bytes);
    if (!this.rows.next().done) return;
    const t = Object.assign(new THREE.DataTexture(this.bytes, W, H, THREE.RGFormat), { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
    (this.made = true), (this.glass.tDirt.value = t);
  }
}
