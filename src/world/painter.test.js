import test from 'node:test';
import assert from 'node:assert/strict';

const nothing = () => null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {} }, location: { search: '' }, document: { createElement: () => ({ getContext: nothing }), documentElement: { classList: { toggle() {} } } } });
/** A painter as a fresh page has it, with workers like this one. */
let turn = 0;
const painter = (W, Canvas = class {}) => ((globalThis.Worker = W), Canvas ? (globalThis.OffscreenCanvas = Canvas) : delete globalThis.OffscreenCanvas, import(`./painter.js?${++turn}`));
const alike = (r) => assert.ok(r.P.length > 1000 && r.P.length === r.N.length && r.idx.length % 3 === 0 && r.P.every(Number.isFinite));
const COARSE = 0.008;

test('the shop fronts begin where the painter has put them', async () => {
  const [{ FRONTS }, { SHOP }] = await Promise.all([import('./paint.js'), import('./textures.js')]);
  assert.equal(SHOP, FRONTS);
});
test('what a worker brings is what the page gets, each answer for its own question', async () => {
  const { ask, rest } = await painter(class {
    constructor() { queueMicrotask(() => this.onmessage({ data: { up: true } })), (this.asked = []); }
    postMessage(q) { this.asked.push(q); if (this.asked.length === 2) for (const { id, how } of this.asked.reverse()) this.onmessage({ data: { id, r: how[0] } }); }
    terminate() {}
  });
  assert.deepEqual(await Promise.all([ask('surfaces', 'a'), ask('props', 'b')]), ['a', 'b']);
  rest();
});
test('without a canvas for workers, or without workers, the page does it', async () => {
  alike(await (await painter(class { constructor() { assert.fail('there is nothing for it to paint on'); } }, null)).ask('grip', COARSE));
  alike(await (await painter(class { constructor() { throw new Error('not here'); } })).ask('grip', COARSE));
});
test('where there is no canvas for workers one of the page is painted on', async () => {
  delete globalThis.OffscreenCanvas;
  const { easel } = await import('./easel.js'), { width, height } = easel(3, 5);
  assert.deepEqual([width, height], [3, 5]);
});
test('when a worker breaks, now or in the middle of something, nothing is lost', async () => {
  let ended = 0;
  const broken = (after) => class {
    postMessage({ id }) { queueMicrotask(() => after(this, id)); }
    terminate() { ended++; }
  };
  const { ask } = await painter(broken((w) => w.onerror()));
  alike(await ask('grip', COARSE));
  assert.equal(ended, 1);
  alike(await ask('grip', COARSE)); // and it is not asked again
  alike(await (await painter(broken((w, id) => w.onmessage({ data: { id, error: 'no canvas' } })))).ask('grip', COARSE));
});
test('one that cannot be told anything counts as broken', async () => {
  alike(await (await painter(class { postMessage() { throw new Error('no memory'); } terminate() {} })).ask('grip', COARSE));
});
test('one that still paints when they may go does that first', async () => {
  const ended = [];
  let say;
  const { ask, rest } = await painter(class { postMessage({ id }) { say = () => this.onmessage({ data: { id, r: 'late' } }); } terminate() { ended.push(this); } });
  const got = ask('surfaces');
  rest();
  assert.equal(ended.length, 0);
  say();
  assert.equal(await got, 'late');
  assert.equal(ended.length, 1);
});
test('one that never says anything counts as none', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { ask } = await painter(class { postMessage() {} terminate() {} }), got = ask('grip', COARSE);
  t.mock.timers.tick(20e3), t.mock.timers.tick(1000);
  alike(await got);
});
