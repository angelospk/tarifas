import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.matchMedia ??= () => ({ matches: false });
globalThis.location ??= { search: '' };
globalThis.document ??= { body: { classList: { add() {} } }, createElement: () => ({ getContext: () => null }) };
const { Cabin } = await import('./cabin.js');

test('the meter says which taxi one is, except while somebody pays', () => {
  const said = [], g = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (text) => said.push(text) : () => {}), set: () => true });
  const c = Object.setPrototypeOf({ meter: { g, t: {} }, card: { c: {}, g, t: {} } }, Cabin.prototype), read = (what) => (said.length = 0, what(), said.filter((s) => /ΕΛΕΥΘΕΡΟ|ΤΑΞΙ|ΤΑΡΙΦΑ$/.test(s)));
  assert.deepEqual(read(() => c.drawMeter(0, 1, false)), ['ΕΛΕΥΘΕΡΟ']); // no licence yet
  assert.deepEqual(read(() => c.carry(14)), ['ΤΑΞΙ 14', 'ΕΛΕΥΘΕΡΟ', 'ΤΑΞΙ 14']); // on the card too
  assert.deepEqual(read(() => c.carry(14)), []);
  assert.deepEqual(read(() => c.drawMeter(4.2, 1, true)), ['ΤΑΡΙΦΑ']);
  assert.deepEqual(read(() => c.carry(15)), ['ΤΑΞΙ 15']); // another licence in the middle of a ride
  assert.deepEqual(read(() => c.drawMeter(0, 1, false)), ['ΕΛΕΥΘΕΡΟ', 'ΤΑΞΙ 15']);
});
