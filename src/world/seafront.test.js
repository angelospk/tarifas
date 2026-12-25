// The fence, the gates and the tables by the water: none of it stands in a street, in a house or in the sea.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { houses } from '../../tools/more.mjs';
import { CHUNK, X0, Z0 } from '../../tools/geo.mjs';
import { both } from '../game/sheets.js';
import { Nav } from '../game/nav.js';
import { along } from './grounds.js';
import { boards, build, FENCES, footprints, GATES, TABLES, walls } from './seafront.js';

const at = (f) => new URL(`../../public/${f}`, import.meta.url), read = (f) => JSON.parse(fs.readFileSync(at(f), 'utf8'));
const sheet = (n) => ({ graph: read(`${n}/graph.json`), places: read(`${n}/places.json`), stops: read(`${n}/stops.json`) }), { graph, places } = both(sheet('map'), sheet('south')), nav = new Nav().read(graph, places);
const away = (x, z, [a, b], [c, d]) => { const vx = c - a, vz = d - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(a + vx * t - x, b + vz * t - z); };
/** Metres from the kerb of the nearest street. */
const near = nav.edges.filter((e) => e.pts.some(([x, z]) => x < -6300 && z > 2700 && z < 4600)).flatMap((e) => e.pts.slice(1).map((q, k) => [e.pts[k], q, e.hw]));
const street = (x, z) => { let d = 30; for (const [p, q, hw] of near) if (Math.abs(p[0] + q[0] - 2 * x) < Math.abs(p[0] - q[0]) + 2 * (d + hw) && Math.abs(p[1] + q[1] - 2 * z) < Math.abs(p[1] - q[1]) + 2 * (d + hw)) d = Math.min(d, away(x, z, p, q) - hw); return d; };
/** Every metre of a line [x, z, x, z, ...]. */
function* metres(l) { for (let q = 0; q + 3 < l.length; q += 2) { const [a, b, c, d] = l.slice(q, q + 4), n = Math.ceil(Math.hypot(c - a, d - b)); for (let k = 0; k <= n; k++) yield [a + ((c - a) * k) / n, b + ((d - b) * k) / n]; } }
const pieceOf = (x, z) => [Math.floor((x - X0) / CHUNK), Math.floor((z - Z0) / CHUNK)];
const PIECES = [...new Set([...FENCES, ...TABLES].flatMap((l) => [...metres(l)]).concat(footprints().flat()).map((p) => pieceOf(...p).join()))].map((k) => k.split(',').map(Number));

test('the fence leaves the streets of the port open, and so does all that stands behind it', () => {
  for (const l of FENCES) for (const [x, z] of metres(l)) assert.ok(street(x, z) > 0.2, `fence ${x.toFixed(1)} ${z.toFixed(1)}: ${street(x, z).toFixed(2)}`);
  for (const r of footprints()) for (const [x, z] of metres([...r, r[0]].flat())) assert.ok(street(x, z) > 0.8, `${x.toFixed(1)} ${z.toFixed(1)}: ${street(x, z).toFixed(2)}`);
  for (const l of TABLES) along(l, 7.4, (x, z, dx, dz) => { for (const u of [-2.9, 2.9]) for (const v of [-1.9, 1.9]) assert.ok(street(x + dx * u - dz * v, z + dz * u + dx * v) > 1.5, `table ${x.toFixed(1)} ${z.toFixed(1)}`); });
});
test('nothing stands in a house', () => {
  const inside = ([x, z], r) => r.reduce((odd, a, i) => { const b = r[(i + 1) % r.length]; return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd; }, false), all = [...footprints().flat()];
  for (const l of TABLES) along(l, 7.4, (x, z) => all.push([x, z]));
  for (const [i, j] of PIECES) if (fs.existsSync(at(`south/c/${i}_${j}.bin`))) for (const h of houses(at(`south/c/${i}_${j}.bin`), i, j)) for (const p of all) assert.ok(!inside(p, h.rings[0]), `${p} in ${h.seed}`);
});
test('each piece builds its own part, once, and a cab stops at every gate', () => {
  const quads = [], P = { quad: (...c) => quads.push(c), box: (c, ...r) => quads.push([c, ...r]) }, H = () => 1, signs = [];
  for (const [i, j] of PIECES) {
    const { glows, spots } = build(P, i, j, H, true);
    assert.ok(glows.length % 7 === 0 && spots.length % 3 === 0 && [...glows, ...spots].every(Number.isFinite));
    signs.push(...boards(i, j, H).map((s) => s.key));
    assert.ok(walls(i, j).flat().every(Number.isFinite));
  }
  assert.ok(quads.length > 1500 && quads.every((q) => q.slice(0, 1).flat(2).every(Number.isFinite)));
  assert.deepEqual(signs.filter((k) => k.startsWith('gate')).sort(), GATES.map((g) => `gate${g[0]}`).sort());
  assert.deepEqual(build(P, 0, 0, H, true), { glows: [], spots: [] }); // and nothing in the centre
});
