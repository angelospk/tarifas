import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.location ??= { search: '' };
globalThis.matchMedia ??= () => ({ matches: false });
const { pack } = await import('./coat.js');

/** As the shader in coat.js reads them. */
const unpack = ([x, y]) => {
  const mod = (a, b) => a - b * Math.floor(a / b), both = Math.floor(y * 0.5), roll = Math.floor((both + 128) / 256);
  return { lights: mod(x, 2), brake: mod(y, 2), steer: Math.floor(x * 0.5) / 400, dip: (both - 256 * roll) / 3000, roll: roll / 3000 };
};
test('the lamps, the front wheels and the springs of a car share two numbers, and none of them gets lost', () => {
  for (const lights of [0, 1]) for (const brake of [0, 1]) for (const steer of [-0.55, -0.1, 0, 0.003, 0.55]) for (const dip of [-0.042, 0, 0.02, 0.042]) for (const roll of [-0.042, -0.001, 0, 0.03]) {
    const said = pack(lights, brake, steer, dip, roll), out = unpack(said.map(Math.fround));
    assert.deepEqual([out.lights, out.brake], [lights, brake]);
    assert.ok(Math.abs(out.steer - steer) < 0.002 && Math.abs(out.dip - dip) < 0.0003 && Math.abs(out.roll - roll) < 0.0003, `${JSON.stringify(out)} for ${[steer, dip, roll]}`);
  }
  const wild = unpack(pack(1, 1, 0, 9, -9));
  assert.ok(wild.brake === 1 && Math.abs(wild.dip) < 0.05 && Math.abs(wild.roll) < 0.05, 'too much of one runs over into the other');
  // a parked car says nothing about any of it
  for (const n of [0, 1]) { const { steer, dip, roll } = unpack([n, n]); assert.deepEqual([steer, dip, roll], [0, 0, 0]); }
});
