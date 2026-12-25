import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Driver, count } from './city';

const driver = (o: Partial<Driver>): Driver => ({ id: 'a', licence: 1, since: 0, at: null, h: 0, v: 0, ride: false, trip: null, idle: false, away: false, paid: false, radio: false, quiet: false, ...o });
test('who has left the game open holds a licence, but does not count as driving', () => {
  const n = count({ licences: 35, offered: 1, waiting: 0, drivers: [driver({ at: [10, 20] }), driver({ at: [5, 5], idle: true }), driver({ at: [7, 7], away: true, paid: true }), driver({}), driver({ idle: true })] });
  assert.deepEqual(n, { free: 4, paid: 1, licences: 35, waiting: 0, offered: 1, left: 3, cabs: [[10, 20]], parked: [[5, 5], [7, 7]] });
});
