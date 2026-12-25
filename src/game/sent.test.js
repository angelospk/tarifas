import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { momentOf } from './clock.js';
import { Nav } from './nav.js';
import { send, sent, stand } from './sent.js';
import { MARKETS, plan } from './shut.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/map/${f}.json`, import.meta.url), 'utf8'));
test('an admin starts by the kerb of the street they point at, and never in a closed one', () => {
  const nav = new Nav().read(read('graph'), read('places')), spot = stand(nav, 73, 40);
  assert.ok(Math.hypot(spot.x - 73, spot.z - 40) < 30 && !nav.offRoad(spot.x, spot.z) && spot.street);
  assert.equal(stand(nav, 90_000, 0), null);
  assert.deepEqual([nav.called(spot.x, spot.z), nav.called(90_000, 0)], [spot.street, '']);
  const [, , ax, az, bx, bz] = MARKETS[plan(1)[0][1]], x = (ax + bx) / 2, z = (az + bz) / 2, on = (h) => (nav.shut.set(momentOf(1, h)), stand(nav, x, z)), where = (s) => nav.nearest(s.x, s.z, 20, (e) => e.main).e;
  const [before, during] = [on(3), on(11)];
  assert.ok(nav.shut.has(where(before)) && !nav.shut.has(where(during)));
});
test('the place is taken once, and only by a game that opens right away', () => {
  const kept = new Map(), { now } = Date;
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  try {
    assert.equal(sent(), null);
    send({ x: 1, z: 2, h: 3, street: 'Σταδίου' });
    assert.deepEqual([sent()?.x, sent()], [1, null]);
    send({ x: 1, z: 2, h: 3 });
    Date.now = () => now() + 61_000;
    assert.equal(sent(), null);
    kept.set('tarifas-sent', 'nonsense');
    assert.equal(sent(), null);
  } finally {
    Date.now = now;
    delete globalThis.localStorage;
  }
});
