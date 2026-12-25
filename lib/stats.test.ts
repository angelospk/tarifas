// The rides that count as brought to their end, by day and by player.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '' });
const { db } = await import('./db'), { daily, done, stats } = await import('./stats'), { players, rides, sessions } = await import('../db/schema');
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, [A, B, C] = [1, 2, 3].map(id), DAY = 86400e3;

before(async () => {
  const d = await db(), { migrate } = await import('drizzle-orm/pglite/migrator'), now = Date.now();
  await migrate(d as never, { migrationsFolder: 'db/migrations' });
  await d.insert(players).values([A, B, C].map((p) => ({ id: p })));
  // A was here yesterday, and today in two shifts: the day has more than one shift, and that must not count a ride twice
  await d.insert(sessions).values([[10, A, 1], [11, A, 0], [12, A, 0], [13, B, 0], [14, C, 9]].map(([n, p, ago]) => ({ id: id(n as number), playerId: p as string, seconds: 60, startedAt: new Date(now - (ago as number) * DAY) })));
  const list: [shift: number, player: string, ago: number, outcome: 'paid' | 'left' | 'riding'][] = [[10, A, 1, 'paid'], [10, A, 1, 'left'], [11, A, 0, 'paid'], [12, A, 0, 'paid'], [12, A, 0, 'riding'], [13, B, 0, 'left'], [14, C, 9, 'paid']];
  await d.insert(rides).values(list.map(([s, p, ago, outcome], i) => ({ id: id(100 + i), sessionId: id(s), playerId: p, outcome, startedAt: new Date(now - ago * DAY) })));
});

test('only a ride that was paid is one, and it counts once however many shifts there were that day', async () => {
  assert.deepEqual((await daily(3)).map((d) => [d.players, d.rides]), [[0, 0], [1, 1], [2, 2]]);
});
test('the days together are the number for all of them', async () => {
  const { now, daily: list } = await stats(30);
  assert.deepEqual([now.paid, list.reduce((n, d) => n + d.rides, 0)], [4, 4]);
});
test('how many each player has, ever and today', async () => {
  const all = await done([A, B, C]);
  assert.deepEqual([all.get(A), all.get(B), all.get(C)], [{ all: 3, today: 2 }, undefined, { all: 1, today: 0 }]);
  assert.equal((await done([])).size, 0);
});
