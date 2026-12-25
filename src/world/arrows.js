// MOCK-UP: arrows painted on the lanes before the lights. ARROWS comes from tools/arrows.mjs.
import { ARROWS } from './arrows-map.js';
const Q = 1 / 50, TAPER = 2;
/** Strokes of an arrow five metres long: from, to (along the lane, to the right of it), half wide in cm, and whether it ends in a point. */
const SHAFT = [[-2.5, 0, 1.0, 0, 15, 0], [0.9, 0, 2.5, 0, 75, TAPER]];
const SIDE = (s) => [[-2.5, 0, 0.55, 0, 15, 0], [0.4, -0.02 * s, 1.05, 0.5 * s, 15, 0], [0.92, 0.42 * s, 1.05, 1.35 * s, 75 * 0.85, TAPER]];
const BOTH = (s) => [[-2.5, 0, 1.0, 0, 15, 0], [0.9, 0, 2.5, 0, 75, TAPER], [-0.9, 0, -0.35, 0.45 * s, 15, 0], [-0.45, 0.36 * s, -0.3, 1.2 * s, 62, TAPER]];
const KIND = { 1: SIDE(-1), 2: SHAFT, 3: BOTH(-1), 4: SIDE(1), 6: BOTH(1), 5: [...SIDE(1), ...SIDE(-1)], 7: [...BOTH(1), ...BOTH(-1)] };
export function arrows(c, ox, oz, size) {
  const mark = [];
  for (const [X, Z, a, kind] of ARROWS) {
    const x = X / 10 - ox, z = Z / 10 - oz;
    if (x < 0 || z < 0 || x >= size || z >= size) continue;
    const u = Math.cos(a / 1000), v = Math.sin(a / 1000);
    for (const [s0, w0, s1, w1, wide, taper] of KIND[kind] || SHAFT) mark.push(...[x + u * s0 - v * w0, z + v * s0 + u * w0, x + u * s1 - v * w1, z + v * s1 + u * w1].map((q) => Math.round(q / Q)), wide * 2, taper);
  }
  if (mark.length) c.s.mark = Int16Array.from([...(c.s.mark || []), ...mark]);
}
