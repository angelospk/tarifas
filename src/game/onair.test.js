import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { brief, down, gainOf, OnAir } from './onair.js';

mock.timers.enable({ apis: ['setInterval'] }); // its clock is ours, and one left running would keep the test from ending

/** A page with its radio on. run(ms): lets time pass; at every step the station's level is noted. */
function set({ load = async () => new ArrayBuffer(1), slow = 0 } = {}) {
  let t = 5000;
  const said = [], shown = [], whose = [], notes = [], clips = [], levels = [];
  const sound = {
    low: 0, tuned: true, clear: true, mix() {}, ctx: { decodeAudioData: async () => ((t += slow), {}) },
    advert: (_, gain, wait, skip) => (clips.push({ gain, wait: +wait.toFixed(2), skip: +skip.toFixed(2), stop() { this.off = true; } }), clips.at(-1)),
  };
  const air = new OnAir(sound, { say: (m) => said.push(m), show: (on, w) => (shown.push(on), whose.push(on && w)), note: (...a) => notes.push(a), now: () => t, load });
  const run = (ms, each) => { for (const end = t + ms; t < end; ) (t += 50), each?.(t), mock.timers.tick(50), levels.push([t, sound.low]); };
  return { air, sound, said, shown, whose, notes, clips, levels, run, now: () => t };
}
const AD = { t: 'ad', at: 777, in: 6000, hash: 'x', secs: 10, gain: 1.2 };

test('the station goes down within a second, stays away as long as the advert plays, and comes back within another', () => {
  assert.deepEqual([0, 4000, 4500, 5000, 9000, 15000, 15500, 16000, 99999].map((t) => down(t, 5000, 15000)), [0, 0, 0.5, 1, 1, 1, 0.5, 0, 0]);
});
test('who has the radio on from its first word to its last has heard it', async () => {
  const s = set(), from = s.now();
  await s.air.hear(AD);
  assert.deepEqual([s.air.soon, s.air.on, s.clips[0]], [true, false, { gain: 1.2, wait: 6, skip: 0, stop: s.clips[0].stop }]);
  s.run(16_500);
  const when = (what) => s.levels.find(([, low]) => what(low))[0] - from;
  assert.deepEqual([when((l) => l > 0), when((l) => l === 1)], [5050, 6000]);
  assert.deepEqual([s.said, s.shown], [[{ t: 'heard', at: 777 }], [true]]);
  s.run(1000);
  assert.deepEqual([s.sound.low, s.shown, s.air.soon, s.said.length, s.notes], [0, [true, false], false, 1, [['advert', { whole: true, share: 1 }]]]);
});
test('its name and link are on the screen for as long as it plays, if it has a link', async () => {
  const s = set(), link = 'https://www.althyna.com/?utm=1';
  await s.air.hear({ ...AD, name: 'Althyna', link });
  s.run(4900), assert.deepEqual(s.whose, []);
  s.run(3000), s.air.opened(), assert.deepEqual(s.said, [{ t: 'opened', at: 777 }]);
  s.run(9600), s.air.opened(), assert.equal(s.said.length, 2); // it has only said that it was heard
  assert.deepEqual(s.whose, [{ name: 'Althyna', link }, false]);
  await s.air.hear({ ...AD, at: 778 });
  s.run(17_500), assert.deepEqual(s.whose.slice(2), [null, false]);
  assert.deepEqual([link, 'HTTP://a.gr/b/', 'https://a.gr/#x'].map(brief), ['althyna.com', 'a.gr/b', 'a.gr']);
});
test('a break: one after the other, the station stays away until the last is over, and each counts for itself', async () => {
  const s = set(), from = s.now(), link = 'https://b.gr', then = [{ ...AD, at: 778, in: 16_500, name: 'B', link }, { ...AD, at: 779, in: 27_000 }];
  await s.air.hear({ ...AD, then });
  assert.deepEqual(s.clips.map((c) => c.wait), [6, 16.5, 27]);
  await s.air.hear(then[0]); // a new city, in the middle of it
  assert.equal(s.clips.length, 3);
  s.run(18_000), s.air.opened();
  s.run(21_000, (t) => (s.sound.clear = t < from + 27_000 || t > from + 32_000)); // somebody talks over the last one
  const away = s.levels.filter(([, low]) => low === 1);
  assert.deepEqual([away[0][0] - from, away.at(-1)[0] - from, away.length], [6000, 37_000, 621]); // not a moment of the station in between
  assert.deepEqual(s.said, [{ t: 'heard', at: 777 }, { t: 'opened', at: 778 }, { t: 'heard', at: 778 }]);
  assert.deepEqual(s.whose, [null, { name: 'B', link }, null, false]);
  assert.deepEqual([s.sound.low, s.air.soon, s.clips.every((c) => c.off)], [0, false, true]);
});
test('one of a break that cannot be fetched is left out, and the station is back meanwhile', async () => {
  let n = 0;
  const s = set({ load: async () => (++n === 2 ? Promise.reject(new Error('404')) : new ArrayBuffer(1)) }), from = s.now();
  await s.air.hear({ ...AD, then: [{ ...AD, at: 778, in: 16_500 }, { ...AD, at: 779, in: 27_000 }] });
  s.run(40_000);
  const low = (ms) => s.levels.find(([t]) => t === from + ms)[1];
  assert.deepEqual([low(10_000), low(20_000), low(30_000)], [1, 0, 1]);
  assert.deepEqual(s.said.map((m) => m.at), [777, 779]);
});
test('who turns it on in the middle, or whose line is slow, hears the rest with the others, and it does not count', async () => {
  const s = set();
  await s.air.hear({ ...AD, in: -3000 });
  assert.deepEqual([s.clips[0].wait, s.clips[0].skip], [1, 4]);
  s.run(9000);
  assert.deepEqual([s.said, s.sound.low, s.notes[0][1].whole], [[], 0, false]);
  const slow = set({ slow: 9000 });
  await slow.air.hear(AD);
  assert.deepEqual([slow.clips[0].wait, slow.clips[0].skip], [1, 4]);
  const late = set();
  await late.air.hear({ ...AD, in: -8500 }); // there is hardly anything left of it
  assert.deepEqual([late.clips.length, late.air.soon], [0, false]);
});
test('somebody talks over it for too long, or the radio goes off: it does not count', async () => {
  for (const [secs, counts] of [[1.5, 1], [3, 0]]) {
    const s = set(), from = s.now();
    await s.air.hear(AD);
    s.run(17_500, (t) => (s.sound.clear = !(t > from + 8000 && t < from + 8000 + secs * 1000)));
    assert.equal(s.said.length, counts, `${secs} seconds`);
  }
  const s = set();
  await s.air.hear(AD);
  s.run(9000);
  s.sound.tuned = false;
  s.run(50);
  assert.deepEqual([s.clips[0].off, s.sound.low, s.shown, s.air.soon], [true, 0, [true, false], false]);
  s.run(9000);
  assert.deepEqual(s.said, []);
});
test('told twice of the same one it plays once, and what cannot be fetched does not turn the station down', async () => {
  const s = set();
  await s.air.hear(AD);
  await s.air.hear({ ...AD, in: 2000 });
  assert.equal(s.clips.length, 1);
  await s.air.hear({ ...AD, at: 888, in: 6000 }); // another one, by hand: that one, then
  assert.deepEqual([s.clips.length, s.clips[0].off], [2, true]);
  const none = set({ load: async () => { throw new Error('404'); } });
  await none.air.hear(AD);
  assert.deepEqual([none.clips.length, none.air.soon, none.notes], [0, false, [['fault', { where: 'onair', why: '404' }]]]);
});
test('a quiet recording and a loud one come out the same, and pauses are not taken for quiet', () => {
  const clip = (v, pause = 0) => { const d = Float32Array.from({ length: 48000 }, (_, i) => (i < 48000 * pause ? 0 : v * Math.sin(i / 9))); return { sampleRate: 48000, length: d.length, numberOfChannels: 1, getChannelData: () => d }; };
  const [quiet, loud, half] = [clip(0.05), clip(0.8), clip(0.8, 0.5)].map(gainOf);
  assert.ok(Math.abs(quiet / loud - 16) < 0.1 && Math.abs(half / loud - 1) < 0.02, `${quiet} ${loud} ${half}`);
  assert.ok(Math.abs(loud * 0.8 * Math.SQRT1_2 - 0.2) < 0.002);
  assert.equal(gainOf(clip(0)), 1);
});
