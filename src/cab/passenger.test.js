import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

// what the modules want of a browser before they load
const G = globalThis;
G.location ??= new URL('http://localhost/?q=light');
G.localStorage ??= { getItem: () => null, setItem() {} };
G.matchMedia ??= () => ({ matches: false, addEventListener() {} });
G.document ??= { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4 << 16), addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) }) }) };

let M, build, character, look, seed = 11;
const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
before(async () => {
  const from = await import('./passenger.js'), file = readFileSync(new URL('../../public/photo/passenger.bin', import.meta.url));
  ({ build, character } = from);
  ({ look } = await import('../actors/people.js'));
  M = from.read(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
});
const made = (who) => { const work = build(M, who, { data: new Uint8Array(512 * 512 * 4).fill(255) }); for (;;) { const { done, value } = work.next(); if (done) return value; } };

test('the same person has the same face every time, and two people do not', () => {
  const a = look(chance), b = look(chance);
  assert.deepEqual(character(a), character(a));
  assert.notDeepEqual(character(a).shape, character(b).shape);
});

test('every kind of person can be put together', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const who = character(look(chance), i % 2 > 0);
    if (seen.has(who.hair) && seen.has(who.wear) && seen.has(who.glasses) && !(who.beard > 0.9 && !seen.has('beard'))) continue;
    for (const k of [who.hair, who.wear, who.glasses, who.beard > 0.9 ? 'beard' : '']) seen.add(k);
    const { g, eye } = made(who), { position: p, normal, part } = g.attributes;
    assert.ok(p.count < 40000, `${who.hair}: ${p.count} corners`);
    for (const v of p.array) assert.ok(Math.abs(v) < 1.3, 'nothing sticks out, and every number is one');
    for (const v of part.array) assert.ok(Number.isFinite(v));
    assert.equal(normal.count, p.count);
    assert.ok(g.index.array.every((n) => n < p.count));
    assert.ok(eye[0] > -0.05 && eye[0] < 0.03 && Math.abs(eye[1]) < 0.02 && eye[2] > 0.02 && eye[2] < 0.045, 'the eyes are where eyes are');
  }
  for (const k of ['long', 'crop', 'jacket', 'coat', 'beard']) assert.ok(seen.has(k), k);
});
