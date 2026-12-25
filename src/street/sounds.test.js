import assert from 'node:assert/strict';
import test from 'node:test';

const asked = [], soon = () => new Promise((ok) => setTimeout(ok, 5));
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { createElement: () => ({ getContext: () => null }) }, window: globalThis, location: { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' } });
globalThis.fetch = async (url) => (asked.push(+/scrap(\d)/.exec(url)[1]), new Response(new Uint8Array(8)));
const { Sounds } = await import('./sounds.js');

/** Of an AudioContext, what a noise asks for. */
const node = () => new Proxy({}, { get: (o, k) => (o[k] ??= k === 'connect' ? (to) => to : ['gain', 'pan', 'frequency', 'Q', 'playbackRate'].includes(k) ? {} : () => {}) });
const ctx = { state: 'running', currentTime: 0, decodeAudioData: async () => ({ duration: 6 }) };
for (const k of ['Gain', 'StereoPanner', 'BiquadFilter', 'BufferSource', 'Oscillator']) ctx['create' + k] = node;

test('the scrap collector has one call ready at a time, and none while voices are off', async () => {
  const sound = { ctx, out: {}, mute: false }, s = new Sounds(sound);
  assert.ok(s.A);
  s.loop('scrap');
  assert.equal(s.call(), 0, 'it is on its way');
  await soon();
  assert.deepEqual(asked, [0]);
  sound.mute = true;
  assert.equal(s.call(), 0);
  sound.mute = false;
  assert.equal(s.call(), 6);
  assert.equal(s.call(), 0, 'the next one is on its way');
  await soon();
  for (let i = 0; i < 10; i++) assert.equal(s.call(), 6), await soon();
  assert.deepEqual(asked, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1]);
});
