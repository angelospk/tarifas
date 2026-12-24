// What the blue sign says to somebody who drives for the first time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { First } from './first.js';

const shift = (touch) => {
  const g = { touch, car: { travel: 0 }, fares: { done: 0 } };
  return { g, first: new First(g) };
};

test('it says how to drive off for as long as the cab has not moved, whoever is waving', () => {
  const { g, first } = shift(false);
  assert.match(first.line('δεξιά'), /^Γκάζι με το W/);
  g.car.travel = 20;
  assert.equal(first.line('δεξιά'), 'Κάποιος κάνει νόημα δεξιά. Σταματήστε κοντά του');
  assert.equal(first.line('here'), 'Σταματήστε εδώ, με το S. Θα έρθει ο πελάτης');
  assert.equal(first.line(''), 'Ψάξτε κάποιον που σηκώνει το χέρι');
});
test('with thumbs it names no key', () => {
  const { g, first } = shift({});
  const all = [first.line(''), ((g.car.travel = 20), first.line('here')), first.line('αριστερά')];
  assert.ok(all.every((l) => !/[A-Z]/.test(l)), all.join());
});
test('it is over once somebody has paid', () => {
  const { g, first } = shift(false);
  assert.ok(first.on && first.still);
  g.fares.done = 1;
  assert.ok(!first.on && !first.still);
});
