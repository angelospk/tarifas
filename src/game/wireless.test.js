import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

globalThis.location ??= new URL('http://localhost/'); // the line asks for it at once
const { default: Wireless, Listener } = await import('./wireless.js');
const { KEYS } = await import('../ui/bits.js');

test('the passenger and the radio come back only when the last word on the wireless has been heard', async () => {
  const said = [], w = { on: true, mine: false, theirs: 7, speaker: { next: 10.05 }, g: { sound: { ctx: { currentTime: 10 }, wireless: (on) => said.push(on) } } }, hush = () => w.hush();
  Object.setPrototypeOf(w, Wireless.prototype);
  hush();
  w.theirs = null, hush();
  assert.deepEqual(said, [true]); // what they said is still on its way
  w.theirs = 8, hush(); // and somebody answers at once
  await new Promise((ok) => setTimeout(ok, 90));
  assert.deepEqual(said, [true, true]);
  w.theirs = null, hush();
  await new Promise((ok) => setTimeout(ok, 90));
  assert.deepEqual(said, [true, true, false]);
  w.mine = 1, hush(); // the driver's own turn as well
  w.mine = false, w.speaker = null, hush();
  w.theirs = 7, w.on = false, hush(); // the set is off: nothing to hear
  assert.deepEqual(said, [true, true, false, true, false, false]);
});
test('who only listens hears that it has been switched off, once, and is off the line by then', () => {
  const did = [], w = { on: true, up: true, theirs: 7, line: { stop: () => did.push('line') }, A: { close: () => did.push('sound') }, show: () => did.push(w.on), gone: () => did.push('gone') };
  Object.setPrototypeOf(w, Listener.prototype);
  w.hear({ t: 'set', licences: 20, radio: 1 });
  assert.deepEqual([did.splice(0), w.theirs], [[true], 7]); // only a word now and then: whoever speaks goes on
  w.hear({ t: 'set', licences: 20 });
  assert.deepEqual([did, w.theirs], [['line', 'sound', false, 'gone'], null]);
});
test('how a voice got through is noted: by whoever spoke, and by whoever heard holes', () => {
  const notes = [], used = [], queue = { holes: 0 };
  const w = { on: true, theirs: null, mine: false, seat: { number: 3 }, speaker: { next: 0, queue, fresh() {} }, show() {}, click() {}, drop() { this.spoke = { secs: 4, page: 130, lost: 0 }, this.mine = false; }, g: { sound: { ctx: { currentTime: 1 } }, record: { note: (...n) => notes.push(n), use: (id) => used.push(id) } } };
  Object.setPrototypeOf(w, Wireless.prototype);
  w.mine = 1, w.hear({ t: 'air', licence: null, late: 640 });
  assert.deepEqual(notes.splice(0), [['air', { secs: 4, page: 130, lost: 0, city: 640 }]]);
  w.theirs = 7, w.hear({ t: 'air', licence: null, late: 100 });
  assert.deepEqual([notes, used.splice(0)], [[], ['air heard']]);
  Object.assign(queue, { holes: 2, silent: 0.4321, need: 0.6 }), (w.theirs = 7), w.hear({ t: 'air', licence: null });
  assert.deepEqual(notes, [['rough', { licence: 7, holes: 2, silent: 0.4, late: 600 }]]);
});
test('whoever has closed it can open it again, with thumbs too', () => {
  const look = (touch, on, asked, done) => {
    const parts = {}, part = (q) => (parts[q] ??= {}), e = { dataset: {}, querySelector: part }, w = { e, on, asked, key: { querySelector: part }, hush() {}, seat: { queued() {} }, g: { touch, fares: { done } } };
    Object.setPrototypeOf(w, Wireless.prototype);
    w.show();
    return [!e.hidden, !parts['.off'].hidden, w.key.ariaLabel];
  };
  assert.deepEqual(look({}, false, false, 0), [true, false, 'Ανοίξτε τον ασύρματο']);
  assert.equal(look(null, false, false, 3)[0], false); // at a keyboard it is L
  assert.deepEqual(look({}, true, false, 0), [true, true, null]);
  assert.deepEqual([look({}, false, true, 0)[0], look({}, false, true, 1)[0]], [false, true]); // before the first fare nothing of it is there
});
test('no key does two things: the wireless listens for its own, beside those of the game', () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8'), codes = (text) => new Set([...text.matchAll(/code === '(\w+)'/g)].map((m) => m[1]));
  const game = codes(read('../main.js')), ours = codes(read('./wireless.js'));
  assert.ok(game.has('KeyX') && ours.has('KeyC'));
  assert.deepEqual([...ours].filter((c) => game.has(c)), []);
  const said = [...KEYS.flatMap(([k]) => k.split(' ')), ...[...read('./wireless.js').matchAll(/<span><kbd>(\w)<\/kbd>/g)].map((m) => m[1])];
  assert.deepEqual(said.filter((k, i) => said.indexOf(k) !== i), [], 'nor is it twice in the list');
});
