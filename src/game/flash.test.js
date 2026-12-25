import test from 'node:test';
import assert from 'node:assert/strict';
import { Flash, Relay } from './flash.js';
import { BOTH } from './flow.js';

const drive = () => {
  const heard = [], car = { h: 0, steer: 0 }, flash = new Flash({ relay: { on: () => heard.push('on'), off: (lit) => heard.push(lit ? 'off, lit' : 'off') } });
  let now = 0;
  const go = (secs, turn = 0) => {
    let lit = 0;
    for (let t = 0; t < secs - 1e-6; t += 0.02) (now += 20), (car.steer = Math.sign(turn) * 0.3), (car.h += (turn / secs) * 0.02), flash.update(0.02, now, car), (lit += flash.lit * 0.02);
    return lit;
  };
  go(0.02);
  return { heard, car, flash, go, press: (side, both) => flash.press(side, both, now) };
};

test('the same key switches it off again, and the other one goes over to the other side', () => {
  const { heard, flash, go, press } = drive();
  press(-1), go(0.2);
  assert.deepEqual([flash.side, flash.lit], [-1, true]);
  press(1), go(0.5);
  assert.deepEqual([flash.side, flash.lit], [1, false]);
  press(1);
  assert.deepEqual([flash.side, flash.lit, heard], [0, false, ['on', 'on', 'off']]);
});
test('both keys at once are the hazard lights, whichever comes first, and the relay does not start again for the second', () => {
  for (const first of [-1, 1]) {
    const { heard, flash, go, press } = drive();
    press(first), go(0.1);
    const { lit } = flash;
    press(-first, true);
    assert.deepEqual([flash.side, flash.lit, heard], [BOTH, lit, ['on']]);
    assert.ok(Math.abs(go(7) - 3.9) < 0.3);
  }
});
test('the hazard lights stay on through turns, and go off with one key or with both', () => {
  const { heard, flash, go, press } = drive(), both = () => (press(-1), go(0.04), press(1, true), go(0.2));
  both(), go(3, 2), go(3);
  assert.equal(flash.side, BOTH);
  press(1), go(1);
  assert.equal(flash.side, 0);
  both(), both();
  assert.equal(flash.side, 0);
  press(-1), go(1), both();
  assert.equal(flash.side, BOTH, 'with the left one on before');
  press(1, true);
  assert.equal(flash.side, 0, 'the first key was never let go');
  assert.equal(heard.filter((h) => h === 'on').length, 4);
});
test('the lamp is lit a little more than half of the time, for as long as nobody turns', () => {
  const { flash, go, press } = drive();
  press(1);
  const lit = go(70);
  assert.ok(Math.abs(lit - 39) < 1, `${lit}`);
  assert.equal(flash.side, 1);
});
test('after the turn it goes off by itself, but not in the middle of it', () => {
  const { flash, go, press } = drive();
  press(1), go(1), go(3, Math.PI / 2);
  assert.equal(flash.side, 1);
  go(0.2);
  assert.equal(flash.side, 1, 'the wheel may only be passing the middle');
  go(0.2);
  assert.equal(flash.side, 0);
});
test('a change of lane, or a bend the other way before the turn, does not switch it off', () => {
  const { flash, go, press } = drive();
  press(-1), go(1, -0.2), go(1, 0.2), go(1);
  assert.equal(flash.side, -1);
  go(2, 1.2), go(1);
  assert.equal(flash.side, -1);
  go(2, -1.4), go(1);
  assert.equal(flash.side, 0);
});
test('where the heading jumps from PI to -PI nothing happens', () => {
  const { car, flash, go, press } = drive();
  car.h = 3.1, go(0.02), press(1), (car.h = -3.1), go(1);
  assert.equal(flash.side, 1);
});

test('a sound that comes late falls in step with the lamp, and one that comes too late stays silent', async () => {
  const plays = [], node = () => ({ connect: (to) => to, gain: { setTargetAtTime() {} } }), A = { currentTime: 10, createGain: node, createBufferSource: () => ({ ...node(), start: (...a) => plays.push(a), stop() {} }) };
  globalThis.GainNode = function () { return node(); };
  const relay = new Relay(A, {});
  let come;
  relay.load = () => new Promise((ok) => (come = ok)).then(() => (relay.clip = {}));
  const late = relay.on();
  A.currentTime = 11, come(), await late;
  assert.deepEqual(plays.map((p) => +p[1].toFixed(2)), [1.43]); // 0.93 s into the round
  relay.off(true), (relay.clip = null), (plays.length = 0);
  const never = relay.on();
  relay.off(false), come(), await never;
  assert.deepEqual(plays, []);
});
