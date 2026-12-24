// No street is steeper than a cab can climb. The heights come from a surface model that sees the roofs as well, and around Lycabettus, which
// build-map.mjs also makes higher, streets came out at 60 %: cabs stood there with the gas down, leaning so much that the houses looked tilted.
// `npm run map` goes through it. By itself (node tools/gentle.mjs) it does the same to the map that is there, without the raw data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from './geo.mjs';

/** The steepest a street may be, whichever way it falls: uphill a cab still gets away at 0.43, but backwards only at 0.29 (src/cab/drive.js), and with its nose against a wall that is the only way out. */
export const STEEPEST = 0.25;
const BANK = 0.7, AROUND = 8; // how steep the ground beside a street may become for it, unless it was already, and how many cells away it still gives way

const cornersOf = (k, far, nx) => (far ? [k + nx + 1, k + nx, k + 1] : [k, k + 1, k + nx]); // of one half of a cell, see makeHeight: the right angle, its neighbour in x, its neighbour in z
/** The halves of cells that streets pass over, as cell * 2 + half. streets: [points, half the width]. */
function under(streets, { x0, z0, nx, nz }) {
  const found = new Set();
  const add = (x, z) => {
    const fx = (x - x0) / G.CELL, fz = (z - z0) / G.CELL, i = Math.floor(fx), j = Math.floor(fz);
    if (i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1) found.add((j * nx + i) * 2 + (fx - i + fz - j > 1));
  };
  for (const [pts, hw] of streets)
    for (let n = 1; n < pts.length; n++) {
      const [ax, az] = pts[n - 1], dx = pts[n][0] - ax, dz = pts[n][1] - az, l = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(l / 2));
      if (l) for (let s = 0; s <= steps; s++) for (const o of [-hw, 0, hw]) add(ax + (dx * s) / steps - (dz / l) * o, az + (dz * s) / steps + (dx / l) * o);
    }
  return found;
}
const slope = (h, [a, b, c]) => Math.hypot(h[b] - h[a], h[c] - h[a]) / G.CELL;

/** Lowers and raises the ground under the streets that are too steep, and lets the ground beside them follow; returns how many points moved. heights: metres, in whole decimetres, of a sheet (see geo.mjs). still: says which points stay as they are, because they belong to somebody else. */
export function gentle(heights, streets, { sheet = G.CENTRE, still = () => false, most = STEEPEST } = {}) {
  const { nx, nz } = sheet, road = under(streets, sheet), h = Float64Array.from(heights), near = new Set(), all = [];
  for (const id of road) {
    if (slope(h, cornersOf(id >> 1, id & 1, nx)) <= most) continue;
    const i = (id >> 1) % nx, j = Math.floor((id >> 1) / nx);
    for (let b = Math.max(0, j - AROUND); b <= Math.min(nz - 2, j + AROUND); b++) for (let a = Math.max(0, i - AROUND); a <= Math.min(nx - 2, i + AROUND); a++) near.add((b * nx + a) * 2).add((b * nx + a) * 2 + 1);
  }
  // each half of a cell that is too steep is laid flatter about its middle, again and again, until none is
  for (const id of near) {
    const t = cornersOf(id >> 1, id & 1, nx), free = t.filter((k) => !still(k));
    if (free.length) all.push([t, free, road.has(id) ? most - 0.006 : Math.max(BANK, slope(h, t))]); // 0.006: what the rounding may add again
  }
  for (let round = 0, left = 1; left && round < 20000; round++) {
    left = 0;
    for (const [t, free, may] of all) {
      const s = slope(h, t);
      if (s <= may + 1e-4) continue;
      left++;
      const mid = (h[t[0]] + h[t[1]] + h[t[2]]) / 3;
      for (const k of free) h[k] = mid + ((h[k] - mid) * may) / s;
    }
  }
  let moved = 0;
  h.forEach((v, k) => { if (Math.abs(v - heights[k]) > 0.02) (heights[k] = Math.round(v * 10) / 10), moved++; });
  return moved;
}

export const readHeights = (file) => { const b = fs.readFileSync(file); return Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (v) => v / 10); };
export const streetsOf = (graph) => graph.edges.map((e) => [Array.from({ length: e[9].length / 2 }, (_, k) => [e[9][k * 2] / 10, e[9][k * 2 + 1] / 10]), e[5] / 10]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const map = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/map'), at = (f) => path.join(map, f);
  const heights = readHeights(at('height.bin')), was = G.makeHeight(heights.slice()), H = G.makeHeight(heights);
  const moved = gentle(heights, streetsOf(JSON.parse(fs.readFileSync(at('graph.json')))));
  fs.writeFileSync(at('height.bin'), Buffer.from(Int16Array.from(heights, (v) => Math.round(v * 10)).buffer));
  // what stands on that ground with a height of its own: the boxes of the skyline and the landmarks
  const b = fs.readFileSync(at('far.bin')), far = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), said = [];
  for (let k = 0; k < far.length; k += 8) far[k + 6] += Math.round((H(far[k] / 5, far[k + 1] / 5) - was(far[k] / 5, far[k + 1] / 5)) * 10);
  fs.writeFileSync(at('far.bin'), Buffer.from(far.buffer));
  const marks = JSON.parse(fs.readFileSync(at('landmarks.json')));
  for (const l of marks) {
    const d = H(l.x, l.z) - was(l.x, l.z);
    if (Math.abs(d) > 0.05) (l.y = +(l.y + d).toFixed(2)), said.push(`${l.name} ${d.toFixed(1)} m`);
  }
  if (said.length) fs.writeFileSync(at('landmarks.json'), JSON.stringify(marks));
  console.log(`${moved} points of the ground moved`, said.join(', '));
}
