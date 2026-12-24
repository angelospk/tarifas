// What passengers bring up when nobody can answer them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

globalThis.location = new URL('http://localhost/');
globalThis.localStorage = { kept: {}, getItem(k) { return this.kept[k] ?? null; }, setItem(k, v) { this.kept[k] = v; } };
const { Talk } = await import('./talk.js'), { OPENERS, OPENERS_EN } = await import('./tales.js'), { even, key, voices } = await import('./cast.js');
const BOOK = JSON.parse(readFileSync(new URL('../../public/voices/voices.json', import.meta.url), 'utf8'));
const shipped = Object.fromEntries(Object.entries(BOOK.secs).map(([who, sets]) => [who, new Set(Object.entries(sets).flatMap(([set, secs]) => secs.flatMap((s, i) => (s ? [key(BOOK.lines[set][i])] : []))))]));

/** A Talk without a page. said: what passengers have said. */
function set({ think = false, news = [], recorded = (text, who) => shipped[who].has(key(text)) } = {}) {
  const said = [], notes = [], t = Object.create(Talk.prototype);
  Object.assign(t, { can: { think, apart: true }, openers: { greek: OPENERS, tourist: OPENERS_EN, news }, opened: [], learnt: performance.now() });
  t.f = { scene: () => ({ hour: 12, rain: 0, speed: 8, stopped: 0, old: false, near: () => 1e9 }), tell: (l) => said.push(...l) };
  t.g = { sound: { recorded }, record: { note: (...n) => notes.push(n) } };
  return { t, said, notes };
}
const rider = (voice, tourist = false) => ({ p: { voice }, tourist });

test('they bring something up that is recorded in their own voice, every time something else', () => {
  const { t, said, notes } = set();
  for (let i = 0; i < 20; i++) assert.equal(t.bring(rider(['anna', 'chrysa', 'stavros', 'miltiadis'][i % 4])), true);
  assert.equal(new Set(said.map((l) => l[0])).size, 20);
  assert.ok(said.every((l) => l[4] === undefined), 'nobody can answer, so it does not count as a question without an answer');
  assert.ok(notes.every(([what, id]) => what === 'says' && id));
  assert.equal(t.bring(rider('sloane', true)), true);
  assert.ok(OPENERS_EN.some((o) => o.en === said.at(-1)[1]));
});
test('with a pass but without a microphone it is a question like any other: they may still turn it on', () => {
  const { t, said } = set({ think: true });
  t.bring(rider('anna'));
  assert.ok(OPENERS.some((o) => o.id === said[0][4]));
});
test('a third of it is the news, once it is recorded in that voice', () => {
  const news = Array.from({ length: 300 }, (_, i) => ({ id: 'n' + i, el: `Νέο ${i};`, en: '' })), recorded = (text, who) => !text.startsWith('Νέο') || who === 'anna';
  const { t, said } = set({ news, recorded }), of = (who) => { said.length = 0; for (let i = 0; i < 300; i++) t.bring(rider(who)); return said.filter((l) => l[0].startsWith('Νέο')).length; };
  assert.equal(of('stavros'), 0);
  const n = of('anna');
  assert.ok(n > 60 && n < 140, `${n} of 300`);
});
test('without a single recording there is nothing to bring up', () => {
  const { t, said } = set({ recorded: () => false });
  assert.deepEqual([t.bring(rider('anna')), said.length], [false, 0]);
});
test('the game comes with a recording of each of its own questions, in every voice that may ask it', () => {
  for (const o of OPENERS) for (const who of voices(o)) assert.ok(shipped[who].has(key(o.el)), `${who}: ${o.el}`);
  for (const o of OPENERS_EN) for (const who of voices({ ...o, tourist: true })) assert.ok(shipped[who].has(key(o.en)), `${who}: ${o.en}`);
});

test('a recording that has just been made is as loud as the others, without the silence round it', () => {
  const rate = 48000, tone = (dB) => { const d = new Float32Array(rate * 4), a = 10 ** (dB / 20) * Math.SQRT2; for (let i = rate; i < rate * 3; i++) d[i] = Math.sin(i * 0.05) * a; return d; };
  const level = (d) => 20 * Math.log10(Math.sqrt(d.subarray(rate / 2, rate).reduce((s, v) => s + v * v, 0) / (rate / 2)));
  for (const dB of [-40, -24, -10]) {
    const d = even(tone(dB), rate);
    assert.ok(Math.abs(level(d) + 17) < 0.5, `${dB}: ${level(d)}`);
    assert.ok(d.length > rate * 2 && d.length < rate * 2.2, `${d.length / rate} s`);
  }
  assert.equal(even(new Float32Array(rate), rate), null);
});
