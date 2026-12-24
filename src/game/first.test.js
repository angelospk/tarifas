// What the card for newcomers says.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { First } = await import('./first.js');

function shift(touch) {
  const cards = [], g = { touch, car: { travel: 0 }, fares: { done: 0, state: 'free', ride: null, talk: { on: false, plain: true } }, sound: { dialAt: -1, meter() {} }, record: { note() {} }, hud: { first: (c) => c && cards.push(c) } };
  return { g, cards, first: new First(g) };
}

test('it says how to drive off for as long as the cab has not moved, and then whom to look for', () => {
  const { g, cards, first } = shift(false);
  first.update(0.1), first.update(0.1);
  g.car.travel = 20;
  first.update(0.1), first.update(0.1);
  assert.deepEqual(cards.map((c) => [c.title, c.key, c.n]), [['Ξεκινήστε', 'W', 1], ['Πάρτε έναν πελάτη', undefined, 1]]);
});
test('with thumbs it names the pedal and no key', () => {
  const { cards, first } = shift({});
  first.update(0.1);
  assert.ok(cards[0].how.includes('«Γκάζι»') && !cards[0].key);
});
test('whoever has a passenger is past both', () => {
  const { g, cards, first } = shift(false);
  g.fares.ride = { t: 0 };
  first.update(0.1);
  assert.equal(cards[0].title, '✓ Πάρτε έναν πελάτη');
});
