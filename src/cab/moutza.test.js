import assert from 'node:assert/strict';
import test from 'node:test';

const nothing = () => null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {} }, location: { search: '' }, document: { body: { classList: { add() {} } }, createElement: () => ({ getContext: nothing, style: {} }), addEventListener() {} } });
const { Moutza, Palm } = await import('./moutza.js'), { Loose } = await import('./loose.js'), { MOUTZA_ABROAD, MOUTZA_LINES } = await import('./lines.js');

/** A driver whose hands are only lists of steps. gaze: how far they look to the left. */
function driver({ gaze = 0, smoking = false, drinking = false } = {}) {
  const used = [], met = [], hurried = [], fingers = { ready: true, finish() {}, let() {}, hurry() {} };
  const cabin = { smoker: { on: smoking }, drinker: { on: drinking, hurry: () => hurried.push(1) }, get leftBusy() { return this.smoker.on || this.palms[0].on; }, get rightBusy() { return this.drinker.on || this.palms[1].on; } };
  const g = { cabin, car: { h: 1, gaze: 1 - gaze }, fares: { ride: null }, record: { use: (what) => used.push(what) }, street: { palms: { given: (yaw) => (met.push(yaw), true) } } };
  const palm = (k) => Object.assign(Object.create(Palm.prototype), { g, k, fingers, pose() {}, back() { this.steps = null; } });
  const m = (g.moutza = Object.assign(Object.create(Moutza.prototype), { g, hands: (cabin.palms = [palm(0), palm(1)]), wish: 0, word: 0 }));
  for (const h of m.hands) h.given = () => m.given();
  return { g, m, cabin, fingers, used, met, hurried, up: () => m.hands.map((h) => +h.on).join(''), go: (secs) => { for (let t = 0; t < secs - 1e-6; t += 0.05) m.update(0.05, true); } };
}

test('the right hand goes up for about a second and comes back', () => {
  const d = driver();
  d.m.ask(), d.go(0.1);
  assert.deepEqual([d.up(), d.m.out, d.met.length], ['01', false, 0]);
  let out = 0;
  for (let t = 0; t < 3; t += 0.05) d.go(0.05), (out += d.m.out ? 0.05 : 0);
  assert.ok(out > 0.8 && out < 1.4, `${out} s`);
  assert.deepEqual([d.up(), d.met.length, d.used], ['00', 1, ['palm']]);
});
test('it is the left one when they look out to the left, or when the right one has the freddo', () => {
  for (const how of [{ gaze: 1 }, { drinking: true }]) {
    const d = driver(how);
    d.m.ask(), d.go(0.1);
    assert.equal(d.up(), '10');
  }
  const d = driver({ gaze: 1, smoking: true });
  d.m.ask(), d.go(0.1);
  assert.equal(d.up(), '01');
});
test('asked again while one is up, the other goes up as well', () => {
  const d = driver();
  d.m.ask(), d.go(0.6), d.m.ask(), d.go(0.4);
  assert.equal(d.up(), '11');
  assert.ok(d.m.both);
  d.go(3);
  assert.equal(d.up(), '00');
});
test('with a cigarette in one hand and the freddo in the other the freddo is put down first, but not for ever', () => {
  const d = driver({ smoking: true, drinking: true });
  d.m.ask(), d.go(1);
  assert.deepEqual([d.up(), d.hurried.length > 0], ['00', true]);
  d.cabin.drinker.on = false, d.go(0.1);
  assert.equal(d.up(), '01');
  const late = driver({ smoking: true, drinking: true });
  late.m.ask(), late.go(5), (late.cabin.drinker.on = false), late.go(1);
  assert.equal(late.up(), '00');
});
test('early in a shift it waits for the hand to be made', () => {
  const d = driver();
  let work = 90;
  d.fingers.ready = false, (d.fingers.hurry = () => (d.fingers.ready = !--work));
  d.m.ask(), d.go(4.4);
  assert.equal(d.up(), '00');
  d.go(0.3);
  assert.equal(d.up(), '01');
});
test('the one in the back says something once in a ride at the most, and a tourist takes it for a greeting', (t) => {
  t.mock.method(Math, 'random', () => 0.1);
  for (const [tourist, lines] of [[false, MOUTZA_LINES], [true, MOUTZA_ABROAD]]) {
    const d = driver(), said = [];
    d.g.fares.ride = { tourist };
    t.mock.method(Loose.prototype, 'remark', (from) => said.push(from));
    for (let i = 0; i < 3; i++) d.m.ask(), d.go(6);
    assert.equal(d.met.length, 3);
    assert.deepEqual(said, [lines]);
  }
  for (const { el } of MOUTZA_LINES) assert.doesNotMatch(el, /φίλε|μάστορα|κύριε|οδηγέ/i); // the driver may be a woman
});

test('the skin between the thumb and the palm stretches and does not tear', async () => {
  const { web } = await import('./fingers.js');
  // a strip of 20 by 6 places, the thumb's on the left and the palm's on the right
  const wide = 20, index = [], I = [], W = [], at = (x, y) => y * wide + x;
  for (let y = 0; y < 6; y++) for (let x = 0; x < wide; x++) {
    I.push(14, 1, 0, 0), W.push(...(x < 10 ? [1, 0] : x === 10 ? [0.5, 0.5] : [0, 1]), 0, 0);
    if (x && y) index.push(at(x - 1, y - 1), at(x, y - 1), at(x, y), at(x - 1, y - 1), at(x, y), at(x - 1, y));
  }
  for (const _ of web(index, I, W, 40));
  const thumb = (x, y) => [0, 1, 2, 3].reduce((s, k) => s + (I[at(x, y) * 4 + k] === 14 ? W[at(x, y) * 4 + k] : 0), 0);
  for (let y = 0; y < 6; y++) {
    for (let x = 1; x < wide; x++) assert.ok(Math.abs(thumb(x, y) - thumb(x - 1, y)) < 0.2, `${x},${y}`);
    assert.ok(thumb(0, y) === 1 && thumb(wide - 1, y) === 0, 'and what is further off stays as it was');
  }
  for (let i = 0; i < W.length; i += 4) assert.ok(Math.abs(W.slice(i, i + 4).reduce((s, w) => s + w) - 1) < 1e-6);
});
