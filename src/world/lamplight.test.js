import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { halves, LampLight } from './lamplight.js';
import { streetLight } from './lights.js';

const N = 256, flat = () => 0, lamp = (x, z) => [x, 0, z, ...streetLight(x, z, true)];
/** How bright it is at a place near the cab, which stands at 0, 0, and in the map for what is further on. */
const near = (l, x, z) => THREE.DataUtils.fromHalfFloat(l.half[((z + N / 2) * N + x + N / 2) * 4]);
const far = (l, x, z) => THREE.DataUtils.fromHalfFloat(l.half[(N + Math.floor(z / 4) + N / 2) * N * 4 + (Math.floor(x / 4) + N / 2) * 4]);
const finish = (l, x, z, lamps, version) => { for (let n = 0; n < 1000 && (n < 1 || l.work); n++) l.further(x, z, () => lamps, version, flat, 410); };

test('a lamp at the end of the street lights the street there, long before the cab arrives', () => {
  const l = new LampLight(), lamps = [lamp(300, 0), lamp(20, 0)];
  l.update(0, 0, [{ d: { glows: lamps[1] } }], 1, flat);
  finish(l, 0, 0, lamps, 1);
  assert.ok(near(l, 20, 0) > 2 && near(l, 100, 0) === 0);
  assert.ok(far(l, 300, 0) > 2 && far(l, 20, 0) > 2 && far(l, 200, 0) === 0);
  assert.equal(l.eye.value.w, 410, 'nothing is lit where no tree is shown yet');
});

test('it is drawn anew after some way or when a piece of the city has come, not in every picture', () => {
  const l = new LampLight();
  let asked = 0;
  const go = (x, version) => { for (let n = 0; n < 1000 && (n < 1 || l.work); n++) l.further(x, 0, () => (asked++, [lamp(300, 0)]), version, flat, 410); };
  go(0, 1), go(30, 1);
  assert.equal(asked, 1);
  go(60, 1), go(60, 2);
  assert.equal(asked, 3);
  assert.ok(far(l, 240, 0) > 2, 'its middle is where the cab is now');
});

test('before the details of a piece are there, its street lamps shine all the same', () => {
  const l = new LampLight();
  l.update(0, 0, [{ lights: lamp(60, 0) }, {}], 1, flat);
  assert.ok(near(l, 60, 0) > 2);
});

test('while one drives it is made a little at a time, and somebody who is suddenly elsewhere has it at once', () => {
  const l = new LampLight(), all = [{ d: { glows: [...lamp(60, 0), ...lamp(420, 0)] } }];
  l.update(0, 0, all, 1, flat);
  assert.ok(near(l, 60, 0) > 2 && !l.near, 'the first time at once');
  l.update(20, 0, all, 1, flat, -1);
  assert.ok(l.near && l.at.value.x === 0 && near(l, 60, 0) > 2, 'until it is done the one before serves');
  let n = 1;
  while (l.near) l.update(21, 0, all, 1, flat, -1), n++;
  assert.ok(n > 8 && l.at.value.x === 20 && near(l, 40, 0) > 2);
  l.update(40, 0, all, 1, flat, -1), l.update(400, 0, all, 1, flat, -1);
  assert.ok(!l.near && l.at.value.x === 400 && near(l, 20, 0) > 2, 'also when it was at work on another place');
  l.update(400, 0, [{ d: { glows: lamp(400, 30) } }], 2, flat, Infinity);
  assert.ok(near(l, 0, 30) > 2 && near(l, 20, 0) === 0, 'and when a piece has come or gone');
});

test('the short numbers are those of three.js', () => {
  const list = [0, -0, 1, -1, 0.1, 65504, 60000, 60001, -60001, 59999, 1e9, -1e9, 6.1e-5, 6.0e-5, 5.96e-8, 5.9e-8, 3e-8, 1e-9, -1e-6, 1e-40];
  for (let k = 0, v = 1e-9; k < 4000; k++, v *= 1.009) list.push(v, -v * 1.37);
  const from = Float32Array.from(list), to = new Uint16Array(list.length + 3);
  halves(from.subarray(1), to, 4);
  for (let q = 1; q < from.length; q++) assert.equal(to[q + 3] & (from[q] ? 0xffff : 0x7fff), THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, from[q]))) & (from[q] ? 0xffff : 0x7fff), `${from[q]}`);
});
