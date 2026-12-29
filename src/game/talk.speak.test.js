import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sound } from './audio.js';

const clip = (url, more = {}) => ({ url, secs: 1, ...more });

test('a skipped street name does not count as a fully recorded sentence', () => {
  const sound = new Sound();
  sound.learn('anna', 'turn right', clip('turn.mp3'));
  sound.learn('anna', 'then go on.', clip('then.mp3'));
  const clips = sound.clips('Turn right onto Missing, then go on.', 'anna');
  assert.equal(clips.left, 0, 'the old check would accept this sentence');
  assert.ok(clips.missing > 0);
  assert.equal(sound.fullyRecorded('Turn right onto Missing, then go on.', 'anna'), false);
});

test('a missing part before a recorded street does not count as fully recorded', () => {
  const sound = new Sound();
  sound.learn('anna', 'go on', clip('go.mp3'));
  sound.learn('anna', 'right onto Stadiou', clip('street.mp3', { street: true }));
  const clips = sound.clips('Go on past Missing right onto Stadiou.', 'anna');
  assert.ok(clips.left > 0);
  assert.equal(sound.fullyRecorded('Go on past Missing right onto Stadiou.', 'anna'), false);
});

test('a pass holder loads street recordings as well', async () => {
  globalThis.location = new URL('http://localhost/');
  globalThis.localStorage = { getItem() { return null; }, setItem() {} };
  const { Talk } = await import('./talk.js?speak-streets');
  const asked = [];
  const learned = [];
  const talk = Object.create(Talk.prototype);
  Object.assign(talk, { can: { speak: true }, named: new Set(), g: { sound: { learn: (...args) => learned.push(args) } } });
  globalThis.fetch = async (url) => (asked.push(String(url)), Response.json([['Turn right onto Stadiou,', 'Turn right', 'street-id', 1.2]]));
  await talk.streets('anna');
  assert.equal(asked.length, 1);
  assert.equal(learned[0][0], 'anna');
  assert.equal(learned[0][1], 'Turn right onto Stadiou,');
  assert.equal(learned[0][2].street, 'Turn right');
});
