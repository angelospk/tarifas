import assert from 'node:assert/strict';
import test from 'node:test';

const asked = [], soon = () => new Promise((ok) => setTimeout(ok, 5));
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { createElement: () => ({ getContext: () => null }) }, window: globalThis, location: { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' } });
globalThis.fetch = async (url) => (asked.push(/march-(\w+)/.exec(url)[1]), new Response(new Uint8Array(8)));
const { answers, ANSWERS, LONG, Rally } = await import('./rally.js');

/** An AudioContext that only remembers how loud things are and what plays. */
function studio() {
  const playing = new Set(), param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
  const node = () => ({ gain: param(), pan: param(), frequency: param(), delayTime: param(), connect: (to) => to, disconnect() {}, start(t, from) { this.from = from; playing.add(this); }, stop() { playing.delete(this); } });
  const A = { currentTime: 100, decodeAudioData: async () => ({ duration: 12 }) };
  for (const k of ['Gain', 'StereoPanner', 'BiquadFilter', 'BufferSource', 'ChannelSplitter', 'Delay']) A['create' + k] = node;
  const car = { x: 0, z: 0 }, s = { car, bus: {}, s: { speaking: false }, once() {}, where: (x, z, v, reach) => [v / (1 + (Math.hypot(x, z) / reach) ** 2), 0] };
  return { A, s, car, playing, rally: new Rally(s) };
}
const march = (cause, d, ms, loud = 1) => ({ cause, ms, loud, horn: { x: d, z: 0 }, near: { x: d, z: 0 }, rear: { x: d + 60, z: 0 } });

test('the crowd answers after the loudhailer, at the same moment for everybody', () => {
  assert.equal(answers(0), -1);
  for (const [i, [a, b]] of ANSWERS.entries()) {
    assert.ok(b > a && b < LONG && a > (ANSWERS[i - 1]?.[1] ?? 0));
    for (const round of [0, 7]) assert.ok(Math.abs(answers((round * LONG + (a + b) / 2) * 1000) - 0.5) < 1e-6);
  }
  assert.equal(answers(((ANSWERS[2][0] + ANSWERS[2][1]) / 2) * 1000, 2), -1, 'only the first two were asked for');
});
test('a march is heard where the city’s clock says it is, louder from near, and is gone when nobody is there', async () => {
  const { A, s, playing, rally } = studio(), ms = 5 * LONG * 1000 + 6000;
  asked.length = 0;
  rally.hear(march(3, 10, ms)), rally.update(A), await soon();
  assert.deepEqual(asked, ['3', 'bed', 'drum', 'whistle']);
  rally.hear(march(3, 10, ms)), rally.update(A);
  assert.equal(playing.size, 4);
  assert.ok([...playing].some((p) => Math.abs(p.from - 6) < 0.01), 'the tape is six seconds in');
  const near = rally.g.near.gain.value;
  A.currentTime += 0.15, rally.hear(march(3, 60, ms + 150)), rally.update(A);
  assert.ok(rally.g.near.gain.value < near / 3 && rally.g.near.gain.value > 0);
  s.s.speaking = true;
  A.currentTime += 0.15, rally.hear(march(3, 10, ms + 300)), rally.update(A);
  assert.ok(rally.g.near.gain.value < near * 0.7, 'a passenger is heard over it');
  for (let i = 0; i < 25; i++) (A.currentTime += 0.15), rally.update(A);
  assert.equal(playing.size, 0), assert.equal(rally.tapes, null, 'the memory is given back');
  assert.equal(asked.length, 4);
});
test('of two marches only the nearer one is heard, and after the page has slept the tape is in time again', async () => {
  const { A, playing, rally } = studio();
  asked.length = 0;
  rally.hear(march(1, 80, 2000, 0.4)), rally.hear(march(2, 15, 2000)), rally.update(A), await soon();
  assert.equal(asked[0], '2');
  rally.hear(march(2, 15, 2000)), rally.update(A);
  const first = [...playing];
  A.currentTime += 0.2, rally.hear(march(2, 15, 2200)), rally.update(A);
  assert.deepEqual([...playing], first, 'it just goes on');
  rally.hear(march(2, 15, 14_000)), rally.update(A);
  assert.equal(playing.size, 4), assert.ok(!first.some((p) => playing.has(p)));
});
