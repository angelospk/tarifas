import assert from 'node:assert/strict';
import { test } from 'node:test';
import { euros, till } from './pay.js';

test('until when a pass is good, in words', () => {
  const now = new Date(2026, 11, 24, 23, 30), on = (day, h, m) => till(+new Date(2026, 11, day, h, m), +now);
  assert.equal(on(24, 23, 59), 'σήμερα στις 23:59');
  assert.equal(on(25, 0, 5), 'αύριο στις 0:05');
  assert.equal(on(26, 1, 20), 'μεθαύριο στη 1:20'); // the usual end of 48 hours
  assert.equal(on(27, 9, 0), 'τις 27 Δεκεμβρίου στις 9:00');
  assert.equal(till(+new Date(2027, 2, 29, 23, 0), +new Date(2027, 2, 27, 23, 0)), 'μεθαύριο στις 23:00'); // also over the night that is an hour shorter
});
test('prices with cents and without', () => assert.deepEqual([270, 550, 300].map(euros), ['2,70\u00a0€', '5,50\u00a0€', '3\u00a0€']));
