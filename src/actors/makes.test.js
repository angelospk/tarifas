import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MERCEDES, MODELS, SKODA, made } from './makes.js';
import { CAB, POLICE, plate } from './plates.js';

test('cabs are a Skoda Octavia, and the finer ones a Mercedes', () => {
  for (let i = 1; i < 120; i++) {
    assert.equal(made(0, plate(i, CAB)).name, 'SKODA OCTAVIA');
    assert.equal(made(0, plate(i, CAB), true).make, MERCEDES);
  }
  assert.equal(made(0, plate(5, POLICE)).make, SKODA);
});
test('every model there is drives about, and all of them have a make', () => {
  MODELS.forEach((all, kind) => {
    assert.ok(all.every((m) => m.make >= 0 && m.model));
    const seen = new Set(Array.from({ length: 1024 }, (_, no) => made(kind, no)));
    assert.deepEqual(all.filter((m) => !seen.has(m)), kind ? [] : all.slice(0, 2));
  });
});
