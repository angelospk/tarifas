// Who is offered a film of the ride.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.location = new URL('http://localhost/?q=phone&touch');
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
globalThis.document = { body: { classList: { add() {} } }, createElement: () => ({ getContext: () => null }) };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { able } = await import('./able.js');
const phone = (canShare) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { canShare } });
const encoder = (...codecs) => Object.assign(globalThis, { VideoFrame: class {}, OfflineAudioContext: class {}, VideoEncoder: { isConfigSupported: async (c) => ({ supported: codecs.includes(c.codec) }) } });

test('a phone that cannot write a video, or cannot hand it on, is not offered one', async () => {
  phone(() => true);
  assert.equal(await able(), null, 'no encoder');
  encoder();
  assert.equal(await able(), null, 'none of the kinds');
  encoder('avc1.42e01f');
  for (const can of [undefined, () => false]) phone(can), assert.equal(await able(), null, 'inside another app');
});
test('one that can gets the best kind it knows, in a size that it can draw', async () => {
  phone(({ files: [f] }) => f.type === 'video/mp4');
  encoder('avc1.42e01f', 'avc1.4d001f');
  const { codec, width, height } = await able();
  assert.deepEqual([codec, width, height], ['avc1.4d001f', 720, 1280]);
});
