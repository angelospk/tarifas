import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { search: '?q=low' } });
const { after, byCard, byChip } = await import('../level.js');

test('weak phones begin with less to draw, the others do not', () => {
  for (const name of ['ANGLE (Qualcomm, Adreno (TM) 618, OpenGL ES 3.2)', 'Adreno (TM) 540, or similar', 'ANGLE (ARM, Mali-G68, OpenGL ES 3.2)', 'Mali-G57 MC2', 'Mali-G615 MC2', 'Mali-T880', 'PowerVR Rogue GE8320']) assert.equal(byChip(name), 'light', name);
  for (const name of ['ANGLE (Qualcomm, Adreno (TM) 750, OpenGL ES 3.2)', 'Adreno (TM) 650', 'Adreno (TM) 830', 'Mali-G715 MC7', 'Mali-G710', 'Mali-G610 MC6', 'ANGLE (Samsung Electronics Co. Ltd., ANGLE (Samsung Xclipse 920) on Vulkan 1.3.231, OpenGL', 'Brave', null]) assert.equal(byChip(name), 'phone', String(name));
});
test('and computers go by their card', () => {
  assert.equal(byCard('ANGLE (Intel, Mesa Intel(R) UHD Graphics 770 (ADL-S GT1), OpenGL ES 3.2)'), 'low');
  assert.equal(byCard('ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)'), 'high');
  assert.equal(byCard(null), 'high');
});
test('a phone that closed the game for want of memory comes back with less, a computer does not', () => {
  const now = { after: 137, ago: 7 };
  assert.deepEqual(['phone', 'light', 'least', 'high', 'low'].map((l) => after(l, now)), ['light', 'least', 'least', 'high', 'low']);
  assert.equal(after('phone', null), 'phone');
  assert.equal(after('phone', { after: 137, ago: 9000 }), 'phone', 'the battery was empty, perhaps');
});
test('half of the players are in a trial, always the same ones, also where the browser keeps nothing', async () => {
  let n = 0, kept = {};
  const calm = async (search = '') => {
    location.search = '?q=low' + search;
    return (await import('../level.js?calm' + n++)).CALM;
  };
  try {
    globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v) };
    const first = await calm();
    assert.equal(kept['tarifas-calm'], first ? '1' : '0');
    for (let k = 0; k < 5; k++) assert.equal(await calm(), first);
    assert.deepEqual([await calm('&calm'), await calm(), await calm('&calm=0'), await calm()], [true, true, false, false]);
    for (const store of [globalThis.localStorage, { getItem: () => { throw new Error('not allowed'); } }]) {
      globalThis.localStorage = store;
      const seen = new Set();
      for (let k = 0; k < 40; k++) (kept = {}), seen.add(await calm());
      assert.equal(seen.size, 2);
    }
  } finally {
    delete globalThis.localStorage;
    location.search = '?q=low';
  }
});
