import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { forsaken, PICTURES } from './houses.js';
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
