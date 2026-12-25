// The hand that holds the wheel, as a distance from its skin, and what makes a mesh of that. By itself and without three.js, because a worker does it for the start (world/paint.worker.js).
// Grip space: origin in the rim, x away from the wheel's centre, y along the rim, z towards the driver.
import { inSteps } from '../breathe.js';

const long = Math.sqrt(0.02 * 0.02 + 0.65 * 0.65 + 0.76 * 0.76);
const FOREARM = { x: 0.02 * (1 / long), y: -0.65 * (1 / long), z: 0.76 * (1 / long) }, WRIST = { x: 0.043, y: -0.046, z: 0.085 }, ACROSS = { x: 0, y: 0.76, z: 0.65 };
export { FOREARM, WRIST };

export const FINGERS = [
  [[0.036, 0.03, 0.03], [0.036, 0.033, -0.011], [0.015, 0.032, -0.0265], [-0.009, 0.031, -0.0245], 0.0097],
  [[0.0415, 0.011, 0.022], [0.0365, 0.013, -0.019], [0.013, 0.0125, -0.0295], [-0.012, 0.0115, -0.0245], 0.0101],
  [[0.0415, -0.008, 0.012], [0.0345, -0.007, -0.0215], [0.011, -0.0065, -0.0295], [-0.012, -0.0075, -0.0235], 0.0095],
  [[0.038, -0.0255, 0.002], [0.0305, -0.025, -0.0225], [0.011, -0.0245, -0.0275], [-0.007, -0.025, -0.024], 0.0082],
];
export const THUMB = [[0.026, -0.018, 0.066], [0.008, 0.012, 0.0475], [-0.003, 0.036, 0.0345], [-0.0065, 0.058, 0.0275]];

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
function bone(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(Math.max((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0), 1);
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); // hypot is several times slower, and this runs a million times
}
// fixed ends of the palm bones and of the two forearm bones
const PALM = FINGERS.map((_, i) => {
  const o = 0.017 - i * 0.0113;
  return [WRIST.x + (i === 1 || i === 2 ? 0.003 : 0), WRIST.y + ACROSS.y * o, WRIST.z + ACROSS.z * o];
});
const HEEL = [[0.031, -0.028, 0.06], [0.029, -0.004, 0.026]];
const ARM = [-1, 1].map((s) => [0, 0.082].map((l) => [WRIST.x + FOREARM.x * l, WRIST.y + FOREARM.y * l + ACROSS.y * s * 0.011, WRIST.z + FOREARM.z * l + ACROSS.z * s * 0.011]));

/** How far a place is from the hand's surface. fingers: where their joints are; closed around the rim if left out. */
export function hand(x, y, z, fingers = FINGERS) {
  let f = 1;
  for (const [a, b, c, d, r] of fingers) {
    let q = bone(x, y, z, a, b, r * 1.12, r * 1.0);
    q = smin(q, bone(x, y, z, b, c, r * 1.03, r * 0.9), 0.004);
    q = smin(q, bone(x, y, z, c, d, r * 0.93, r * 0.76), 0.003);
    f = smin(f, q, 0.0022);
  }
  let p = 1;
  for (let i = 0; i < 4; i++) p = smin(p, bone(x, y, z, PALM[i], FINGERS[i][0], 0.0155, 0.0112), 0.014);
  // flesh of the palm and the ball of the thumb
  p = smin(p, bone(x, y, z, HEEL[0], HEEL[1], 0.0135, 0.0115), 0.016);
  p = smin(p, bone(x, y, z, THUMB[0], THUMB[1], 0.0165, 0.0135), 0.018);
  let t = bone(x, y, z, THUMB[1], THUMB[2], 0.0122, 0.0108);
  t = smin(t, bone(x, y, z, THUMB[2], THUMB[3], 0.0112, 0.0086), 0.004);
  p = smin(p, t, 0.012);
  // wrist and the start of the forearm, wider than deep
  for (const [a, b] of ARM) p = smin(p, bone(x, y, z, a, b, 0.0178, 0.0225), 0.014);
  let d = smin(p, f, 0.0085);
  // knuckles
  for (let i = 0; i < 4; i++) {
    const m = FINGERS[i][0], kx = x - m[0] - 0.0035, ky = y - m[1], kz = z - m[2] + 0.001;
    d = smin(d, Math.sqrt(kx * kx + ky * ky + kz * kz) - 0.0098, 0.008);
  }
  if (fingers !== FINGERS) return d;
  // press flat against the rim
  const rim = 0.0168 - Math.sqrt(x * x + z * z);
  return Math.max(d, rim);
}

export function tone(x, y, z, fingers = FINGERS) {
  let red = 0;
  const near = (p, r) => Math.max(0, 1 - Math.sqrt((x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2) / r);
  for (const [a, b, c, d] of fingers) red = Math.max(red, near(a, 0.017) * 0.9, near(b, 0.013), near(c, 0.011), near(d, 0.013));
  red = Math.max(red, near(THUMB[2], 0.014), near(THUMB[3], 0.014) * 0.9, near(THUMB[1], 0.018) * 0.7);
  const vein = 0.5 + 0.5 * Math.sin(x * 420 + Math.sin(y * 160 + z * 90) * 1.7);
  const back = Math.max(0, Math.min(1, (x - 0.03) * 40)) * vein * 0.05;
  const k = 1 - back;
  return [0.56 * k * (1 + red * 0.1), 0.315 * k * (1 - red * 0.17), 0.215 * k * (1 - red * 0.17)];
}

/** Turns a distance function into a smooth mesh (surface nets), in small steps: where its corners are, which way they look, their colours, and the triangles. */
export function* net(sdf, lo, hi, h, paint) {
  const N = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1), [nx, ny, nz] = N;
  const F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // blocks of 3x3x3 points: one look at the middle tells when the surface cannot be near, and then only the sign matters
  for (let K = 0; K < nz; K += 3) for (let J = 0; J < ny; J += 3, yield) for (let I = 0; I < nx; I += 3) {
    const m = sdf(lo[0] + (I + 1) * h, lo[1] + (J + 1) * h, lo[2] + (K + 1) * h), far = Math.abs(m) > h * 3.5;
    for (let k = K; k < K + 3 && k < nz; k++) for (let j = J; j < J + 3 && j < ny; j++) for (let i = I; i < I + 3 && i < nx; i++) F[at(i, j, k)] = far ? m : sdf(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(F.length).fill(-1), P = [], Nn = [], C = [], idx = [];
  const grad = (x, y, z) => {
    const e = h * 0.4, gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
    return { x: gx * l, y: gy * l, z: gz * l };
  };
  const nxy = nx * ny;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++, yield) for (let i = 0; i < nx - 1; i++) {
    // most cells lie wholly inside or outside, and there is nothing to be made of them
    const c = at(i, j, k), side = F[c] < 0;
    if (F[c + 1] < 0 === side && F[c + nx] < 0 === side && F[c + nx + 1] < 0 === side && F[c + nxy] < 0 === side && F[c + nxy + 1] < 0 === side && F[c + nxy + nx] < 0 === side && F[c + nxy + nx + 1] < 0 === side) continue;
    let n = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, b = e & 3, o = [0, 0, 0], q = [0, 0, 0];
      o[(ax + 1) % 3] = q[(ax + 1) % 3] = b & 1;
      o[(ax + 2) % 3] = q[(ax + 2) % 3] = b >> 1;
      q[ax] = 1;
      const f0 = F[at(i + o[0], j + o[1], k + o[2])], f1 = F[at(i + q[0], j + q[1], k + q[2])];
      if (f0 < 0 === f1 < 0) continue;
      const t = f0 / (f0 - f1);
      n++;
      x += o[0] + (q[0] - o[0]) * t;
      y += o[1] + (q[1] - o[1]) * t;
      z += o[2] + (q[2] - o[2]) * t;
    }
    if (!n) continue;
    let px = lo[0] + (i + x / n) * h, py = lo[1] + (j + y / n) * h, pz = lo[2] + (k + z / n) * h, g;
    for (let r = 0; r < 2; r++) {
      g = grad(px, py, pz);
      const d = sdf(px, py, pz) * 0.8;
      px -= g.x * d;
      py -= g.y * d;
      pz -= g.z * d;
    }
    id[at(i, j, k)] = P.length / 3;
    P.push(px, py, pz);
    Nn.push(g.x, g.y, g.z);
    C.push(...paint(px, py, pz));
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if (i === 1 && j === 1) yield;
    const c = at(i, j, k), a = F[c] < 0;
    if (F[c + 1] < 0 === a && F[c + nx] < 0 === a && F[c + nxy] < 0 === a) continue;
    const quad = (b, q) => {
      if (a === b) return;
      const [A, B, D, E] = q;
      a ? idx.push(A, B, D, A, D, E) : idx.push(A, D, B, A, E, D);
    };
    quad(F[at(i + 1, j, k)] < 0, [id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]]);
    quad(F[at(i, j + 1, k)] < 0, [id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]]);
    quad(F[at(i, j, k + 1)] < 0, [id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]]);
  }
  return { P: new Float32Array(P), N: new Float32Array(Nn), C: new Float32Array(C), idx: P.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}
/** h: how fine. In steps, because the page may have to do it by itself, and then the menu has to answer in between. */
export const grip = (h) => inSteps(net(hand, [-0.03, -0.128, -0.045], [0.08, 0.075, 0.178], h, tone));
