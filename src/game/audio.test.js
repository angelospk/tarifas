import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOUDEST, Sound, USUAL_VOLUME } from './audio.js';

/** A Sound without a loudspeaker. played: what has been started, each to be ended by hand. */
function set() {
  const s = new Sound(), played = [];
  s.voice = {};
  s.duck = () => {};
  s.ctx = {
    state: 'running', currentTime: 0,
    createBuffer: (_, n, rate) => ({ duration: n / rate, getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => { const b = { connect() {}, start: () => played.push(b), stop: () => (b.stopped = true), end: () => b.onended?.() }; return b; },
  };
  return { s, played };
}
const PIECE = btoa(String.fromCharCode(...new Uint8Array(480)));

test('a live voice that begins while the one before still sounds is heard to its end', async () => {
  const { s, played } = set(), one = s.stream(24000, 'anna');
  one.push(PIECE), one.end(); // broken off by the conversation, which starts another
  let started = 0;
  const two = s.stream(24000, 'anna', () => started++);
  two.push(PIECE);
  played[0].end();
  two.push(PIECE), two.end();
  assert.deepEqual([started, played.length, played[0].stopped, played[1].stopped, one.lost], [1, 3, true, undefined, true]);
  played[1].end(), played[2].end();
  await two.done;
  assert.equal(two.lost, false);
});
test('what cuts a live voice off is told apart from its end, and so is why nothing can be heard', async () => {
  const { s } = set(), v = s.stream(24000, 'anna');
  v.push(PIECE);
  assert.deepEqual([v.lost, s.deaf], [false, null]);
  s.quiet(true);
  await v.done;
  assert.deepEqual([v.lost, s.deaf], [true, 'mute']);
  s.quiet(false), (s.ctx.state = 'interrupted');
  assert.equal(s.deaf, 'interrupted');
});
test('while somebody is on the wireless the passenger and the radio are quieter, also when either begins or ends meanwhile', () => {
  const s = new Sound(), gain = () => { const g = { at: null, gain: { setTargetAtTime: (v) => (g.at = v) } }; return g; };
  Object.assign(s, { ctx: { currentTime: 0 }, street: gain(), said: gain(), radioIn: gain(), live: {} });
  const now = () => [s.said.at, s.radioIn.at, s.live.volume, s.live.muted];
  s.mix();
  const usual = now();
  s.wireless(true);
  const down = now();
  assert.ok(down[0] < usual[0] / 3 && down[1] < usual[1] && down[2] < usual[2] / 3, `${usual} ${down}`);
  s.duck(true), s.duck(false); // a whole line of the passenger
  assert.deepEqual(now(), down);
  s.duck(true), s.wireless(false);
  assert.deepEqual([s.said.at, s.live.volume], [usual[0], down[2]]); // the passenger still talks over the radio
  s.duck(false);
  assert.deepEqual(now(), usual);
  s.fixedVolume = true, s.wireless(true); // an iPhone
  assert.equal(s.live.muted, true);
  s.wireless(false);
  assert.equal(s.live.muted, false);
});
test('the knob of the radio changes the radio alone, and a loud radio does not drown who speaks', () => {
  const s = new Sound(), gain = () => { const g = { at: null, gain: { setTargetAtTime: (v) => (g.at = v) } }; return g; }, spot = gain();
  Object.assign(s, { ctx: { currentTime: 0 }, street: gain(), said: gain(), radioIn: gain(), live: {}, dialAt: 0 }), s.spots.add(spot);
  const radio = () => [s.live.volume, s.radioIn.at, spot.at], others = () => [s.street.at, s.said.at];
  s.mix();
  const usual = radio(), rest = others();
  assert.deepEqual([s.volume, s.tuned], [USUAL_VOLUME, true]);
  s.setVolume(3), assert.ok(radio().every((v, i) => v > 0 && v < usual[i] / 4), `${radio()}`);
  s.setVolume(99), assert.equal(s.volume, LOUDEST);
  assert.ok(radio().every((v, i) => v > usual[i] * 1.5 && v <= 1), `${radio()}`);
  s.duck(true);
  const loud = radio();
  s.setVolume(USUAL_VOLUME), assert.deepEqual(radio(), loud);
  s.duck(false), s.setVolume(-1);
  assert.deepEqual([s.volume, radio(), s.tuned, others()], [0, [0, 0, 0], false, rest]); // at nothing it is as good as off: no advert is played to it, or counted
  s.setVolume(1), assert.equal(s.tuned, true);
  s.dialAt = -1, assert.equal(s.tuned, false);
  s.setVolume(0), (s.dialAt = 0), (s.fixedVolume = true), s.mix(); // an iPhone does not let us
  assert.deepEqual([s.live.volume, s.tuned], [usual[0], true]);
});
