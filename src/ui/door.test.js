import assert from 'node:assert/strict';
import { test } from 'node:test';

/** As much of a page as the black screen needs. */
const part = () => ({ dataset: {}, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, contains: () => false }, setAttribute() {}, append() {}, before() {}, focus() {}, addEventListener() {}, appendChild: (e) => e, querySelector: () => part(), querySelectorAll: () => [] });
globalThis.document = { title: 'Ταρίφας', body: part(), createElement: part };
const { Door } = await import('./door.js');

test('the tab calls whoever looks at something else, for as long as it is their turn', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const door = new Door(part()), wait = { place: 2, of: 5 }, titles = () => new Set(Array.from({ length: 4 }, () => (t.mock.timers.tick(900), document.title)));
  door.waiting(wait, 20);
  assert.deepEqual([...titles()], ['Ταρίφας']);
  door.offer(7, 20, true), door.call(true);
  assert.deepEqual([...titles()].sort(), ['Η σειρά σας!', 'Ταρίφας']);
  door.choice({ head: 'Θέλετε ασύρματο;' }); // the second page of the same offer
  assert.equal(titles().size, 2);
  door.out('late'); // it has passed
  assert.deepEqual([...titles()], ['Ταρίφας']);
  door.calling(), door.waiting(wait, 20); // and they stand in line again
  assert.deepEqual([...titles()], ['Ταρίφας']);
  door.offer(7, 20, true), door.call(true), t.mock.timers.tick(900);
  door.close();
  assert.deepEqual([...titles()], ['Ταρίφας']);
});
test('whoever presses a price asks for just that, also if it has changed by then', () => {
  const door = new Door(part()), asked = [], b = [4, 48].map((hours) => ({ dataset: { hours } })), passes = [{ hours: 4, cents: 180 }, { hours: 48, cents: 350 }];
  Object.assign(door, { onBuy: (what) => asked.push(what), now: { querySelectorAll: () => b } });
  door.buy({ passes });
  assert.match(door.now.innerHTML, /4 ώρες.*1,80\u00a0€.*48 ώρες.*3,50\u00a0€/);
  for (const e of b) e.onclick();
  assert.deepEqual(asked, passes);
  door.buy({ passes, busy: { hours: 48, cents: 270 } });
  assert.match(door.now.innerHTML, /1,80\u00a0€.*Ανοίγει…/);
});
