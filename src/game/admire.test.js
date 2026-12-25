// What passengers say about a cab that somebody has dressed up: once in a ride at most, only about what is there and can be seen, and first about what is new.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] };
const { Admire, dark, DRESS, LINES, REMARKS, sight } = await import('./admire.js'), { bought } = await import('./bought.js'), { Fares } = await import('./fares.js'), { WARES } = await import('./seller.js');

/** Somebody in the back seat, and the cab between two turns. */
function ride(more = {}, hour = 12) {
  const said = [], notes = [], f = Object.create(Fares.prototype), g = { car: { v: 11 }, clock: { hour, now: 1e12 }, record: { note: (...n) => notes.push(n) }, sound: { left: 0 } };
  Object.assign(f, { g, state: 'ride', hush: -9, queue: [], asking: null, refusal: { step: null }, talk: { busy: false }, workshop: { waits: () => false }, answers: { on: null }, say: (el, en) => said.push([el, en]) });
  Object.defineProperty(f, 'turning', { value: false, writable: true });
  const a = new Admire(f), R = { t: 60, p: {}, mood: 0, ...more };
  return { a, f, g, R, said, notes, about: () => Object.keys(REMARKS).find((id) => REMARKS[id].some((l) => l.el === said.at(-1)?.[0])) };
}
const luck = (v, then) => { const { random } = Math; Math.random = () => v; try { return then(); } finally { Math.random = random; } };

test('there is something to say about everything he sells, and it is short', () => {
  assert.deepEqual(Object.keys(REMARKS).sort(), [...WARES, 'all'].sort());
  for (const l of LINES) for (const t of [l.el, l.en]) assert.ok(t.length < 90 && !t.includes('!'), t);
  assert.ok(DRESS.every((id) => REMARKS[id].length === 3));
});
test('nobody says anything in a cab like any other, and in another one some do, once', () => {
  bought.clear();
  const plain = ride();
  luck(0, () => plain.a.update(plain.R, 900));
  assert.deepEqual([plain.said, plain.R.admired], [[], undefined], 'they may still see something that is bought on the way');
  bought.add('leopard');
  const some = ride(), others = ride();
  luck(0.1, () => { for (let i = 0; i < 50; i++) some.a.update(some.R, 900); });
  assert.deepEqual([some.said.length, some.about(), some.R.admired, some.R.mood, some.R.openAt, some.notes], [1, 'leopard', 'leopard', 1, 75, [['admired', { ware: 'leopard' }]]]);
  luck(0.7, () => others.a.update(others.R, 900)), luck(0, () => others.a.update(others.R, 900));
  assert.deepEqual([others.said, others.R.looked, others.R.admired], [[], true, undefined], 'whoever has nothing to say does not think of it later');
});
test('not at once, not at the end, not after a word about the smell, and not while anybody talks', () => {
  for (const [more, d, set] of [[{ t: 5 }, 900], [{}, 120], [{ smelled: 31 }, 900], [{}, 900, (r) => (r.f.hush = 3)], [{}, 900, (r) => (r.f.talk.busy = true)], [{}, 900, (r) => (r.f.workshop.waits = () => true)]]) {
    const r = ride(more);
    set?.(r), luck(0, () => r.a.update(r.R, d));
    assert.deepEqual([r.said, r.R.admired], [[], undefined]);
  }
});
test('the first who sees something new says so, also if they have just talked about something else', () => {
  bought.add('doily');
  const r = ride({ admired: 'leopard', looked: true, smelled: 40 });
  (r.a.fresh = 'doily'), luck(0.99, () => r.a.update(r.R, 900));
  assert.deepEqual([r.about(), r.a.fresh], ['doily', null]);
  luck(0, () => r.a.update(r.R, 900)), assert.equal(r.said.length, 1);
});
test('the lights are seen at night, and three of the four things are no longer a taxi', () => {
  bought.clear(), bought.add('lights');
  assert.deepEqual([12, 17, 18, 23, 3, 7].map(dark), [false, false, true, true, true, false]);
  const day = ride(), night = ride({}, 22);
  day.a.fresh = 'lights';
  luck(0, () => (day.a.update(day.R, 900), night.a.update(night.R, 900)));
  assert.deepEqual([day.said.length, night.about()], [0, 'lights']);
  assert.deepEqual([sight(12), sight(22)], ['', ' In the cab the passenger sees blue neon light.']);
  for (const id of DRESS) bought.add(id);
  const all = ride({}, 22);
  luck(0.1, () => all.a.update(all.R, 900));
  assert.equal(all.about(), 'all');
  assert.ok(sight(22).length < 260, `${sight(22).length} letters for the server`);
  bought.clear();
});
test('nobody repeats what the last ones said as long as there is something else, and some lines need a reason', () => {
  bought.add('doily'), bought.add('fringe');
  const r = ride(), all = [];
  r.g.car.v = 0;
  for (let i = 0; i < 4; i++) Object.assign(r.R, { t: r.R.t + 100, looked: false }), luck(0.3, () => r.a.update(r.R, 900)), all.push(r.said.at(-1)[0]);
  assert.equal(new Set(all).size, 4, 'two about each: nobody is old here, and the cab stands');
  assert.ok(!all.some((l) => l.includes('στροφή') || l.includes('πόντος')));
  bought.clear();
});
