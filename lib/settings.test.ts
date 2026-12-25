import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, MOST, Settings } from './settings';

test('there are 20 free licences until an admin says otherwise, and never more than 80', () => {
  assert.deepEqual([DEFAULTS.licences, MOST], [20, 80]);
  assert.deepEqual([12, 20, 80, 81, 0, 'x'].map((licences) => Settings.parse({ licences }).licences), [12, 20, 80, 20, 20, 20]);
});
