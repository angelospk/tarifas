import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '', SESSION_SECRET: 'x'.repeat(40) });
const { lines, understood } = await import('./hearing'), { sheet } = await import('./moderate');

const tone = (secs: number) => Float32Array.from({ length: secs * 16000 }, (_, i) => 0.5 * Math.sin(i / 6 + 0.1)), quiet = (secs: number) => new Float32Array(secs * 16000);
const record = (sound: Float32Array[], rate = 16000) => Buffer.from(sheet(sound, rate).file);

test('a recording is cut where there is complete silence, and only there', () => {
  assert.deepEqual(lines(record([quiet(1), tone(2), quiet(0.7), tone(0.5), quiet(0.2), tone(0.5), quiet(1)])).map((l) => Math.round(l.length / 1600)), [20, 12]);
  for (const wrong of [Buffer.from('RIFF'), Buffer.alloc(100), record([tone(1)], 8000)]) assert.throws(() => lines(wrong), /WAV/);
  for (const wrong of [[quiet(2)], Array.from({ length: 81 }, () => [tone(0.1), quiet(0.6)]).flat()]) assert.throws(() => lines(record(wrong)), /φράσεις/);
});
test('each line goes the way of somebody\'s words, and what fails does not stop the others', async () => {
  const said = lines(record(Array.from({ length: 7 }, (_, i) => [tone(1 + i / 10), quiet(0.6)]).flat())), sent: number[] = [];
  let now = 0, most = 0;
  const ears = {
    async words(file: Uint8Array<ArrayBuffer>, secs: number, how = {}) {
      most = Math.max(most, ++now), sent.push(new DataView(file.buffer).getUint32(24, true));
      await new Promise((r) => setTimeout(r, 20 - secs * 8));
      now--;
      if (Math.round(secs * 10) === 13) throw new Error('ElevenLabs 500');
      return `${secs.toFixed(1)} ${JSON.stringify(how)}`;
    },
  };
  const heard = await understood(said, { copy: 'heard', terms: ['ταξί'], model: 'm' }, ears);
  assert.deepEqual([heard.map((h) => h.said.slice(0, 3)), heard[3].trouble, heard[0].said, new Set(sent), most], [['1.0', '1.1', '1.2', '', '1.4', '1.5', '1.6'], 'ElevenLabs 500', '1.0 {"terms":["ταξί"],"model":"m"}', new Set([8000]), 5]);
  for (const copy of ['fine', 'microphone'] as const) (sent.length = 0), await understood(said, { copy }, ears), assert.deepEqual(new Set(sent), new Set([16000]));
});
