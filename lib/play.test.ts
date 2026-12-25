import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EDGE } from './city';
import { Beat } from './play';

test('a report keeps the place it comes from, also from the far end of the southern suburbs', () => {
  const from = (x?: number, z?: number) => { const b = Beat.parse({ session: '00000000-0000-4000-8000-000000000001', seconds: 30, km: 0.2, frameMs: 33, x, z }); return [b.x, b.z]; };
  assert.deepEqual(from(-11_255.5, 15_152.3), [-11_255, 15_152]);
  assert.deepEqual(from(1e9, -1e9), [EDGE, -EDGE]);
  assert.deepEqual(from(), [undefined, undefined]); // a page from before places were sent
});
