import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Box, look, meter, swapped, worries } from './box';

const fine: Box = { memory: 1500, memoryOf: 3900, swap: 100, swapOf: 4096, disk: 20_000, diskOf: 78_000, processors: 2, hours: 30 }, now = Date.now(), copy = { at: now - 20 * 3600e3, mb: 5, trouble: '' };

test('swap in megabytes, and none where nobody says anything about it', () => {
  assert.deepEqual(swapped('MemTotal:        4015000 kB\nSwapCached:        900 kB\nSwapTotal:       4194304 kB\nSwapFree:        4091904 kB\n'), [100, 4096]);
  assert.deepEqual(swapped(''), [0, 0]);
});
test('it only speaks up when something runs short', () => {
  assert.deepEqual(worries(fine, 0.2, copy), []);
  assert.deepEqual(worries({ ...fine, swap: 0, swapOf: 0 }, null, copy), []);
  assert.match(worries({ ...fine, memory: 3500 }, 0.2, copy).join(), /^memory is 90% full$/);
  assert.match(worries({ ...fine, swap: 3000 }, 0.2, copy).join(), /^73% of the swap/);
  assert.match(worries({ ...fine, disk: 70_000 }, 0.2, copy).join(), /^the disk is 90% full$/);
  assert.match(worries(fine, 0.8, copy).join(), /^the processors were 80% busy/);
  assert.match(worries(fine, 0.2, {}).join(), /^there is no copy of the database outside this machine$/);
  assert.match(worries(fine, 0.2, { ...copy, at: now - 40 * 3600e3, trouble: 'it went wrong' }).join(), /^the last copy .* is 40 hours old: it went wrong$/);
  assert.deepEqual(worries(fine, 0.2, { ...copy, trouble: 'it went wrong' }), [], 'it is tried again every hour');
  assert.match(worries(fine, 0.2, { ...copy, mb: 80 }).join(), /^the copy of the database has 80 MB/);
});
test('the machine that this runs on', async () => {
  const b = await look(), busy = meter();
  assert.ok(b.memory > 0 && b.memory < b.memoryOf && b.disk > 0 && b.disk < b.diskOf && b.processors > 0 && b.hours > 0, JSON.stringify(b));
  for (const until = Date.now() + 300; Date.now() < until; );
  const share = busy();
  assert.ok(share > 0 && share <= 1, `${share}`); // one of them had something to do just now
});
