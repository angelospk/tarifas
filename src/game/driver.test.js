import assert from 'node:assert/strict';
import test from 'node:test';

const kept = {};
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => (kept[k] = v) }, location: { search: '' }, document: { createElement: () => ({ getContext: () => null }) } });
const { called, driver } = await import('./driver.js');
const { RANKS, title } = await import('./fares.js');

test('the driver is a man until somebody chooses, and the choice is kept', () => {
  assert.equal(driver.woman, false);
  assert.equal(called('ο επόμενος', 'η επόμενη'), 'ο επόμενος');
  driver.woman = true;
  assert.equal(kept['tarifas-driver'], 'woman');
  assert.deepEqual(RANKS.map(title), ['Πρωτάρα', 'Του κέντρου', 'Παλιά', 'Ταρίφισσα']);
  driver.woman = false;
  assert.deepEqual(RANKS.map(title), RANKS.map((r) => r.el));
});
