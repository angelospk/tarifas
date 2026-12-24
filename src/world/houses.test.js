import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { church, forsaken, PICTURES, within } from './houses.js';
import { housePictures } from './pictures.js';

const text = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
// the worker without a page: its files come from the disk, and its canvas swallows everything
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? (s) => ({ width: s.length * 12 }) : `${String(k)}`.startsWith('create') ? () => ({ addColorStop() {} }) : (t[k] ?? (() => {}))), set: (t, k, v) => ((t[k] = v), true) });
globalThis.ImageBitmap ??= class {};
globalThis.OffscreenCanvas ??= class { getContext() { return ctx; } transferToImageBitmap() { return new ImageBitmap(); } };
globalThis.fetch = async (u) => new Response(fs.readFileSync(new URL(`../../public${new URL(u, 'http://x').pathname}`, import.meta.url)));
const { work } = await import('./chunk.worker.js'), ask = (m) => new Promise((ok) => work(m, ok));
const height = fs.readFileSync(new URL('../../public/map/height.bin', import.meta.url)), start = (fine) => ask({ type: 'init', height: new Uint8Array(height).buffer, look: true, squares: 3, fine });
const PIECES = [[24, 32], [18, 17], [20, 25], [22, 23], [18, 26]]; // Pangrati, Patision, Kolonaki, Lycabettus with its theatre alone, Plaka

test('the houses with bricked up windows are the ones with bushes on the roof', () => {
  const sum = text('./materials.js').match(/if \(style == 1 && (mod\(seed.*?< [\d.]+)\) age/)[1], shader = new Function('seed', 'mod', `return ${sum}`), mod = (a, b) => a - b * Math.floor(a / b);
  let n = 0;
  for (let s = 0; s < 256; s++) assert.equal(forsaken({ style: 1, seed: s }), shader(s, mod), `${s}`), (n += forsaken({ style: 1, seed: s }));
  assert.ok(n > 10 && n < 40);
});

test('every picture a machine is asked to draw is there: the first ones for all, the rest where there is room', () => {
  const all = Object.values(PICTURES), from = all[0];
  assert.deepEqual(all, all.map((_, k) => from + k));
  assert.equal(housePictures(null, true).length, all.length);
  assert.equal(housePictures(null, false).length, PICTURES.advert - from + 1);
});

test('arcades, scaffolds and open ground floors stop no car: what is solid is the same on every machine, and nothing has a hole in its numbers', async () => {
  let more = 0;
  for (const [i, j] of PIECES) {
    const out = [];
    for (const fine of [false, true]) {
      await start(fine);
      const base = await ask({ type: 'base', i, j }), detail = await ask({ type: 'detail', i, j });
      assert.ok(!base.error && !detail.error, base.error || detail.error);
      for (const m of [base.r.bld, detail.r.props]) {
        assert.ok(m.pos.every(Number.isFinite) && (m.uv || m.pos).every(Number.isFinite));
        assert.ok(m.idx.reduce((a, k) => Math.max(a, k), -1) < m.pos.length / 3);
      }
      const top = detail.r.props.lay.reduce((a, k) => Math.max(a, k), 0);
      assert.ok(top <= (fine ? PICTURES.scaffold : PICTURES.advert), `picture ${top}`); // the smaller machines have no more than that
      out.push([base.r, detail.r]);
    }
    const [[a, c], [b, d]] = out;
    assert.deepEqual(a.solid, b.solid), assert.deepEqual(c.solid, d.solid);
    more += b.bld.idx.length - a.bld.idx.length;
  }
  assert.ok(more > 0); // there was something to compare
});

test('a church builds upwards only: no arm, dome or tower hangs out over the street, on whatever outline', () => {
  const turned = (r, a) => r.map(([x, z]) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]), size = (r) => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const shapes = { hall: [[0, 0], [24, 0], [24, 14], [0, 14]], cross: [[0, 6], [8, 6], [8, 0], [18, 0], [18, 6], [28, 6], [28, 14], [18, 14], [18, 20], [8, 20], [8, 14], [0, 14]], chapel: [[0, 0], [8, 0], [8, 5], [0, 5]], wedge: [[0, 0], [30, 0], [0, 4]], shed: [[0, 0], [3, 0], [3, 2], [0, 2]] };
  const away = (p, r) => (within(p, r) ? 0 : Math.min(...r.map((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); })));
  const built = {};
  for (const [name, shape] of Object.entries(shapes)) for (let k = 0; k < 7; k++) {
    const ring = turned(shape, k * 0.9), pts = [];
    const done = church({ rings: [ring], area: size(ring), top: 9, seed: 100 + k }, (r, y0, y1) => { assert.ok(y1 > y0); for (const p of r) pts.push([p[0], y0, p[1]], [p[0], y1, p[1]]); }, (at, n, t) => { assert.ok(at.length === n.length && at.length === t.length); pts.push(...at); });
    built[name] = done;
    if (!done) assert.equal(pts.length, 0); // nothing half built: the old roof goes there
    for (const p of pts) assert.ok(p.every(Number.isFinite) && p[1] > 7.5 && p[1] < 28 && away([p[0], p[2]], ring) < 0.8, `${name} ${k}: ${p}`);
  }
  assert.deepEqual(built, { hall: true, cross: true, chapel: true, wedge: false, shed: false });
});
