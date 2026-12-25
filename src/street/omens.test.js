// How often the city shows something odd, without a picture: after a story, and when nobody has told one.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

const nothing = () => null, random = Math.random;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {} }, document: { createElement: () => ({ getContext: nothing }) } });
globalThis.location = { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' };
const { Omens, RARE } = await import('./omens.js');

let n = 1;
before(() => (Math.random = () => (n = (n * 48271) % 2147483647) / 2147483647)); // the same dice each time
after(() => (Math.random = random));
const city = () => Object.assign(new Omens({ g: { car: { x: 0, z: 0, h: 0 } } }), { wait: Infinity }); // whatever is to be shown stays in the queue

test('every story is proven, each time more plainly', () => {
  const om = city();
  assert.deepEqual([om.tell('aliens'), om.tell('aliens'), om.tell('aliens'), om.tell('weather')], [true, true, true, false]);
  assert.deepEqual(om.queue.map((q) => q.level), [0, 1, 2]);
});
test('by itself something comes once in some 34 minutes of driving', () => {
  const om = city(), hours = 4000, want = (hours * 3600) / (510 * RARE);
  let shown = 0;
  for (let s = 0; s < hours * 3600; s += 5) om.update(5, true), (shown += om.queue.length), (om.queue.length = 0);
  assert.ok(Math.abs(shown / want - 1) < 0.1, `${shown} and not about ${want}`);
});
