// The whole of Athens as two pictures of a few kilobytes: the municipality and its big streets, and the same with everything down to Piraeus and Glyfada.
// They say where everybody drives, on the front page and in /admin (src/ui/cabs.js). Run after tools/build-map.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { both } from '../src/game/sheets.js';
import { BOX, WIDE } from '../src/ui/cabs.js';
import { CELL, SOUTH } from './geo.mjs';

const read = (f) => JSON.parse(readFileSync(`public/${f}.json`, 'utf8')), sheet = (name) => ({ graph: read(`${name}/graph`), places: read(`${name}/places`), stops: [] });
const LINE = 9; // where a street keeps its points
const SEA = 7; // in cover.bin
const metres = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 10, flat[i * 2 + 1] / 10]);
const path = (p) => 'M' + p[0].join(' ') + p.slice(1).map((q, i) => `l${q[0] - p[i][0]} ${q[1] - p[i][1]}`).join('');

/** Drops the points that a straight line passes within `slack` units of. */
function thin(p, slack) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  let far = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = l ? Math.abs((p[i][0] - a[0]) * dy - (p[i][1] - a[1]) * dx) / l : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]);
    if (d > far) (far = d), (k = i);
  }
  return far > slack ? [...thin(p.slice(0, k + 1), slack).slice(0, -1), ...thin(p.slice(k), slack)] : [a, b];
}

/** Streets of these classes, joined end to end while the name stays the same. at: from metres to units of the picture. short: units, those below it are left out. */
function streets(edges, classes, at, short = 6) {
  const left = new Set(edges.filter((e) => classes.includes(e[2]))), by = new Map(), pairs = (e) => metres(e[LINE]).map(at);
  for (const e of left) for (const n of [e[0], e[1]]) by.set(n, [...(by.get(n) || []), e]);
  const lines = [];
  for (const first of left) {
    left.delete(first);
    const line = pairs(first);
    for (let n = first[1], next; (next = by.get(n).find((e) => left.has(e) && e[3] === first[3])); ) {
      left.delete(next);
      const p = pairs(next);
      line.push(...(next[0] === n ? p : p.reverse()));
      n = next[0] === n ? next[1] : next[0];
    }
    const slim = thin(line, 1.2);
    if (slim.length > 1 && Math.hypot(slim[0][0] - slim.at(-1)[0], slim[0][1] - slim.at(-1)[1]) > short) lines.push(path(slim));
  }
  return lines.join('');
}

/** The land that the game knows, as rings of metres: wherever there is a street nearby, down to the sea. What is empty inside, such as the old airport, belongs to it. */
function land(edges) {
  const S = 50, NEAR = 12, BACK = 10, LEAST = 60; // metres to a square; so many squares around a street are town, so many come off again at the edge of it, and an island of fewer squares than that is not drawn
  const nx = Math.ceil(WIDE.size / S), at = (i, j) => j * nx + i, cover = readFileSync('public/south/cover.bin'), town = new Uint8Array(nx * nx);
  const sea = (x, z) => cover[Math.round((z - SOUTH.z0) / CELL) * SOUTH.nx + Math.round((x - SOUTH.x0) / CELL)] === SEA, wet = (x, z) => x < SOUTH.x0 + (SOUTH.nx - 1) * CELL && x >= SOUTH.x0 && z >= SOUTH.z0 && z < SOUTH.z0 + SOUTH.nz * CELL && sea(x, z);
  const mark = (x, z) => (town[at(Math.floor((x - WIDE.x) / S), Math.floor((z - WIDE.z) / S))] = 1);
  for (const e of edges) if (e[2] < 5) metres(e[LINE]).forEach(([x, z], k, l) => { const [a, b] = l[k + 1] || [x, z], n = Math.ceil(Math.hypot(a - x, b - z) / S) || 1; for (let i = 0; i < n; i++) mark(x + ((a - x) * i) / n, z + ((b - z) * i) / n); });
  const grown = (from, r, what) => { // every square with one of these within r of it
    const out = new Uint8Array(from.length), disc = [];
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) disc.push([i, j]);
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) if (from[at(i, j)] === what) for (const [a, b] of disc) if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < nx) out[at(i + a, j + b)] = 1;
    return out;
  };
  const off = grown(grown(town, NEAR, 1), BACK, 0), dry = off.map((v, k) => +(!v && !wet(WIDE.x + ((k % nx) + 0.5) * S, WIDE.z + (Math.floor(k / nx) + 0.5) * S)));
  // around it, with the land on the right
  const is = (i, j) => i >= 0 && i < nx && j >= 0 && j < nx && !!dry[at(i, j)], next = new Map(), go = (a, b) => next.set(a.join(), [...(next.get(a.join()) || []), b]), rings = [];
  for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) if (is(i, j)) {
    if (!is(i, j - 1)) go([i, j], [i + 1, j]);
    if (!is(i + 1, j)) go([i + 1, j], [i + 1, j + 1]);
    if (!is(i, j + 1)) go([i + 1, j + 1], [i, j + 1]);
    if (!is(i - 1, j)) go([i, j + 1], [i, j]);
  }
  for (const [from, ends] of next) while (ends.length) {
    const ring = [from.split(',').map(Number)];
    for (let to = ends.pop(); to; to = next.get(to.join())?.pop()) ring.push(to);
    const area = ring.reduce((sum, [a, b], k) => { const [c, d] = ring[(k + 1) % ring.length]; return sum + a * d - c * b; }, 0) / 2;
    if (area > LEAST) rings.push(ring.map(([i, j]) => [WIDE.x + i * S, WIDE.z + j * S]));
  }
  return rings;
}

function write(name, side, ground, lines) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${side}" height="${side}">
<path fill-opacity=".2" d="${ground}"/>
<g fill="none" stroke="#000" stroke-linejoin="round" stroke-linecap="round">
${lines.map(([opacity, width, d]) => `<path stroke-opacity="${opacity}" stroke-width="${width}" d="${d}"/>`).join('\n')}
</g>
</svg>
`;
  writeFileSync(`public/icons/${name}.svg`, svg);
  console.log(`${name}.svg, ${Math.round(svg.length / 1024)} KB`);
}
/** Whole units of a picture that shows this square, so many metres each. */
const onto = (box, step) => ([x, z]) => [Math.round((x - box.x) / step), Math.round((z - box.z) / step)];

const centre = sheet('map'), { edges, boundary } = centre.graph, small = onto(BOX, 10);
write('athens', BOX.size / 10, path(thin(metres(boundary).map(small), 1)) + 'z', [['.42', 2.2, streets(edges, [3], small)], ['.8', 4.4, streets(edges, [0, 1, 2], small)]]);

const all = both(centre, sheet('south')).graph, wide = onto(WIDE, 20);
write('south', WIDE.size / 20, land(all.edges).map((r) => path(thin(r.map(wide), 2)) + 'z').join(''), [['.5', 2.6, streets(all.edges, [2], wide)], ['.8', 4.4, streets(all.edges, [0, 1], wide)]]);
