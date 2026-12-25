// How the windscreen gets dirty and clean again, and where the dust lies.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] };
const { Dirt, dust, settle } = await import('./dirt.js'), { bought, Bought } = await import('../game/bought.js');
const after = (secs, how, from = 0) => { let d = from; for (let t = 0; t < secs; t += 0.1) d = settle(d, 0.1, how); return d; };

test('it takes some ten minutes of driving, and never gets worse than that', () => {
  assert.ok(after(60, { speed: 9 }) < 0.12, 'nothing to see after a minute');
  const [some, all] = [after(300, { speed: 9 }), after(660, { speed: 9 })];
  assert.ok(some > 0.4 && some < 0.5 && all > 0.98, `${some}, ${all}`);
  assert.equal(after(3000, { speed: 9 }), 1);
  assert.ok(after(300, { speed: 0 }) < some / 2, 'a cab that stands gathers less');
});
test('rain takes it off, and a sponge at once', () => {
  assert.ok(after(60, { speed: 9, rain: 0.6 }, 1) < 0.1);
  assert.ok(after(4, { foam: true }, 1) < 0.01);
});
test('it is thin where the wipers go, before the eyes of the driver', () => {
  const mean = (x, y) => { let s = 0; for (let k = 0; k < 400; k++) s += dust(x + (k % 20) * 0.004, y + Math.floor(k / 20) * 0.004); return s / 400; };
  const [eyes, corner, above] = [mean(0.2, 0.35), mean(1.28, 0.6), mean(0.6, 0.7)];
  assert.ok(eyes < 0.25 && corner > 0.4 && above > 0.4, `${eyes}, ${corner}, ${above}`);
});
test('it is still there tomorrow, and gone in a new game', () => {
  const glass = { tDirt: {}, dirt: { value: 0 } }, d = new Dirt(glass);
  let most = 0;
  for (let t = 0; t < 400; t += 0.5) d.update(0.5, { speed: 9 }), (most = Math.max(most, glass.dirt.value));
  assert.ok(most > 0.5 && glass.tDirt.value.image.data.some((v) => v > 200));
  assert.ok(Math.abs(new Bought().dirt - bought.dirt) < 0.06);
  bought.clear();
  assert.deepEqual([bought.dirt, new Bought().dirt], [0, 0]);
});
