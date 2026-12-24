import assert from 'node:assert/strict';
import { test } from 'node:test';
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.location ??= { search: '?q=light' };
globalThis.document ??= { body: { classList: { add() {} } }, createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const { Loose } = await import('./loose.js');

/** A hand halfway through its steps: where each goes and how long it takes. */
function hand(t, ...steps) {
  let at = 0;
  const S = steps.map(([to, secs]) => ((at += secs), { to, secs, at: at - secs }));
  return Object.assign(Object.create(Loose.prototype), { steps: S, t, step: S.findLastIndex((s) => s.at <= t), end: at });
}
const all = (h) => h.steps.map((s) => [s.to, +s.at.toFixed(2)]);

test('a pause is over at once, and what comes before the last steps is left out', () => {
  const h = hand(5, ['rim', 0], ['rest', 1], ['rest', 8], ['lips', 1], ['rest', 1], ['out', 0.8], ['out', 0.3], ['rim', 1]);
  h.skip('out');
  assert.deepEqual(all(h), [['rim', 0], ['rest', 0], ['rest', 1], ['out', 5], ['out', 5.8], ['rim', 6.1]]);
  assert.equal(+h.end.toFixed(2), 7.1);
});
test('a move is made to its end first', () => {
  const h = hand(4.2, ['rim', 0], ['lips', 4], ['rest', 1], ['rest', 8], ['lips', 1], ['out', 0.8], ['rim', 1]);
  h.skip('out');
  assert.deepEqual(all(h), [['rim', 0], ['lips', 0], ['rest', 4], ['out', 5], ['rim', 5.8]]);
});
test('asked again it changes nothing', () => {
  const h = hand(4.2, ['rim', 0], ['lips', 4], ['rest', 1], ['out', 0.8], ['out', 0.3], ['rim', 1]), was = all(h);
  h.skip('out'), h.skip('out');
  assert.deepEqual(all(h), was);
});
