// The guard rails down the middle of the wide avenues: where they run, what they leave open, and that no cab gets through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHUNK, Hash, X0, Z0 } from '../../tools/geo.mjs';
import { dividers, everything, pieces } from '../../tools/dividers.mjs';
import { Car } from '../cab/drive.js';
import { liftAt, onStreet } from '../game/decks.js';
import { NARROW } from '../game/narrow.js';
import { RAILS } from './dividers.js';
import { bars, draw, palms, rails } from './median.js';

const nav = everything(), H = () => 0, keys = Object.keys(RAILS).map((k) => k.split('_').map(Number));
const all = keys.flatMap(([i, j]) => rails(i, j)), parts = all.flatMap(({ red, pts }) => pts.slice(1).map((b, k) => ({ red, a: pts[k], b, len: Math.hypot(b[0] - pts[k][0], b[1] - pts[k][1]) })));
const steps = parts.flatMap(({ a, b, len, red }) => Array.from({ length: Math.ceil(len / 3) }, (_, k, n = Math.ceil(len / 3)) => ({ red, x: a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, z: a[1] + ((b[1] - a[1]) * (k + 0.5)) / n, up: a[2] + ((b[2] - a[2]) * (k + 0.5)) / n, dx: (b[0] - a[0]) / len, dz: (b[1] - a[1]) / len })));

test('the rails are those of the map as it is now', () => {
  const { runs, into } = dividers(nav);
  assert.deepEqual(pieces(runs), RAILS, 'after a change of the streets: node tools/dividers.mjs');
  assert.deepEqual([...into].filter(([, m]) => m > 0.1).sort((a, b) => a[0] - b[0]).map(([i, m]) => [i, Math.round(m * 100)]), NARROW);
});

test('Συγγρού is divided nearly from one end to the other', () => {
  const far = parts.filter((p) => p.red).reduce((s, p) => s + p.len, 0);
  assert.ok(far > 4200 && far < 4600, `${Math.round(far)} m`);
});

test('no street that crosses is closed', () => {
  const shut = new Set();
  for (const { a, b } of parts) for (const { e, k } of nav.hash.query(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
    if (e.cls > 5) continue;
    const [p, q] = [e.pts[k - 1], e.pts[k]], side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    if (side(a, b, p) * side(a, b, q) >= 0 || side(p, q, a) * side(p, q, b) >= 0) continue;
    if (Math.abs(liftAt(e, onStreet(e, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)[1]) - (a[2] + b[2]) / 2) < 2) shut.add(`${nav.names[e.name]?.[0]} ${e.i} at ${p.map(Math.round)}`);
  }
  assert.deepEqual([...shut], []);
});

test('the cars keep off them', () => {
  const near = new Map();
  for (const { x, z, up, dx, dz } of steps) for (const { e } of nav.hash.query(x - 16, z - 16, x + 16, z + 16)) {
    if (e.cls > 5) continue;
    const [d, s] = onStreet(e, x, z);
    if (d > e.hw + 1 || s < 1 || s > e.len - 1 || Math.abs(liftAt(e, s) - up) > 2) continue;
    const [cx, cz, ux, uz] = nav.at(e, s), across = (z - cz) * ux - (x - cx) * uz;
    if (Math.abs(ux * dx + uz * dz) < 0.9) continue;
    for (const o of [...e.fwd, ...e.bwd.map((v) => -v)]) if (Math.abs(o - across) < 1.05) near.set(e.i, `${nav.names[e.name]?.[0]} ${e.i}: ${Math.abs(o - across).toFixed(2)} m at ${Math.round(x)},${Math.round(z)}`);
  }
  assert.deepEqual([...near.values()], []);
});

test('no cab gets through, however fast and on however slow a phone', () => {
  const cross = (rail) => {
    const lines = new Hash(12);
    if (rail) for (let x = -200; x < 200; x += 20) lines.insert(x, 0, x + 20, 0, [x, 0, x + 20, 0, 0.98, -0.5]);
    const city = { H, rocks: null, around: () => [{ rails: lines, walls: new Hash(12) }] };
    let over = 0, n = 0;
    for (const dt of [1 / 60, 0.06]) for (const deg of [15, 40, 65, 90]) for (const v of [8, 16, 25, 40]) for (let off = 0; off < 1; off += 0.25) {
      const c = new Car(city, null), h = (-deg * Math.PI) / 180, run = 3 / Math.sin(-h) + 2.2 + off;
      c.place(-Math.cos(h) * run, -Math.sin(h) * run, h), (c.v = v);
      for (let t = 0; t < 2; t += dt) c.update(dt, { gas: 1, brake: 0, steer: 0 }, 0, []);
      n++, (over += c.z < 0);
    }
    return over / n;
  };
  assert.equal(cross(true), 0);
  assert.equal(cross(false), 1);
});

test('what a car runs into is what one sees', () => {
  for (const [i, j] of keys) {
    const B = bars(i, j, H), seen = [];
    draw(i, j, H, true, (...q) => seen.push(q));
    assert.equal(B.length / 6, rails(i, j).reduce((s, r) => s + r.pts.length - 1, 0));
    for (const [a, b, c, d, n, col] of seen) {
      const u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => d[k] - a[k]), face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(face[0] * n[0] + face[1] * n[1] + face[2] * n[2] > 0, 'every face looks out');
      assert.ok([...a, ...b, ...c, ...d].every(Number.isFinite) && col > 0);
    }
  }
});

test('palms stand on Συγγρού from Πάντειο to the sea, in one row', () => {
  let n = 0;
  for (const [i, j] of keys) { const c = { s: {} }; palms(c, i, j); n += (c.s.trees?.length || 0) / 4; }
  assert.ok(n > 150 && n < 330, `${n} palms`);
});
