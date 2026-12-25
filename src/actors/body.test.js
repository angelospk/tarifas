import assert from 'node:assert/strict';
import { test } from 'node:test';
import { far, near, plain, posed } from './body.js';
import { scooterGeometry } from '../world/scooters.js';

const size = (g) => g.index.count / 3, box = (g) => (g.computeBoundingBox(), g.boundingBox);
const numbers = (g) => { for (const [k, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), k); };
/** The highest and lowest point of what is body and clothes, without umbrella and bags. */
const tall = (g) => { let lo = 9, hi = -9; for (let i = 0; i < g.attributes.position.count; i++) if (![5, 6, 9, 11].includes(g.attributes.slot.getX(i))) (lo = Math.min(lo, g.attributes.position.getY(i))), (hi = Math.max(hi, g.attributes.position.getY(i))); return [lo, hi]; };

test('people and scooters stay as light as the ones they came for', () => {
  // the figures drawn by code before had 3594 and 534 triangles, the scooters 2168 and 712, with a rider 3428 and 1124
  assert.ok(size(near()) <= 3600), assert.ok(size(far()) <= 540);
  for (const kind of ['CITY', 'ROUND']) assert.ok(size(scooterGeometry({ kind })) <= 2200, kind), assert.ok(size(scooterGeometry({ kind, lite: true })) <= 720, kind);
  assert.ok(size(scooterGeometry({ rider: true })) <= 3430), assert.ok(size(scooterGeometry({ rider: true, lite: true })) <= 1124);
});

test('one in a crowd is light, and still a whole person', () => {
  const g = plain(far()), { position: P, slot } = g.attributes, used = new Set(g.index.array), at = (k, f) => [...used].filter((i) => slot.getX(i) === k).map((i) => f(P, i));
  assert.ok(size(g) <= 135, `${size(g)} triangles`);
  assert.ok(g.index.array.every((i) => i < P.count));
  const all = [...used].map((i) => P.getY(i));
  assert.ok(Math.min(...all) < 0.06 && Math.max(...all) > 1.68, 'from the feet to the hair');
  assert.ok(at(0, (p, i) => p.getY(i)).length > 6, 'a head');
});

test('everybody stands on the ground, is as tall as gait.js and the hats expect, and looks forward', () => {
  for (const g of [near(), far()]) {
    numbers(g);
    const [lo, hi] = tall(g);
    assert.ok(Math.abs(lo) < 0.02, `feet at ${lo}`), assert.ok(hi > 1.73 && hi < 1.8, `crown at ${hi}`);
    const { position: P, slot } = g.attributes, head = [];
    for (let i = 0; i < P.count; i++) if (slot.getX(i) === 0 && P.getY(i) > 1.6) head.push(P.getX(i));
    assert.ok(Math.max(...head) > 0.08 && Math.max(...head) < 0.15 && Math.min(...head) > -0.14, `head from ${Math.min(...head)} to ${Math.max(...head)}`);
  }
});

test('who sits has the knees in front and the feet under them', () => {
  const g = posed(near(), [[0.62, 0.95, 0.35], [0.5, 1.15, 0.15]], true), { position: P, slot } = g.attributes;
  numbers(g);
  for (let i = 0; i < P.count; i++) if (slot.getX(i) === 4) assert.ok(P.getX(i) > 0.25 && P.getY(i) < 0.62, `a shoe at ${P.getX(i)}, ${P.getY(i)}`);
});

test('scooters stand on their wheels, and riders sit on them', () => {
  for (const lite of [false, true]) for (const o of [{}, { kind: 'ROUND' }, { rider: true }, { rider: true, box: true }]) {
    const g = scooterGeometry({ ...o, lite }), b = box(g);
    numbers(g);
    assert.ok(Math.abs(b.min.y) < 0.02, `lowest ${b.min.y}`), assert.ok(b.max.x - b.min.x > 1.7 && b.max.x - b.min.x < 2.2);
    assert.ok(o.rider ? b.max.y > 1.7 && b.max.y < 1.85 : b.max.y < 1.4, `highest ${b.max.y}`);
  }
});
