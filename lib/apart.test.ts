// Conversations only for those with a pass: everybody else drives for nothing, whatever the hour, and costs nothing.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '', SESSION_SECRET: 'x'.repeat(40), STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '', DAILY_ANSWERS: '3' });
const { db, rows } = await import('./db'), { closed, gate, limited, ranDry, shut } = await import('./guard'), { wanted } = await import('./news'), { settle } = await import('./settings'), { sql } = await import('drizzle-orm');

before(async () => {
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  await migrate((await db()) as never, { migrationsFolder: 'db/migrations' });
});
const A = '00000000-0000-4000-8000-00000000000a', from = new Headers({ 'x-forwarded-for': '1.2.3.4' }), KINDS = ['turn', 'ear', 'speak', 'judge'] as const;
const pass = (id = 'p1', free = false) => ({ id, code: 'AEHK3479', until: Date.now() + 1e6, free, at: Date.now(), pots: [{ id, day: new Date().toISOString().slice(0, 10), free }] });

test('nobody without a pass is answered, and nothing of it is counted', async () => {
  for (const k of KINDS) assert.equal(await limited(k, A, from, {}), 'off', k);
  assert.equal(await closed(A, null), 'off');
  assert.deepEqual(await rows(sql`select key from usage`), []);
  assert.equal(await limited('ride', A, from, {}), null, 'their rides are written down');
  assert.equal(await wanted(), false, 'nobody would hear the news');
  await rows(sql`insert into players (id) values (${A}) returning id`);
  await rows(sql`insert into sessions (player_id, seen_at) values (${A}, now() - interval '4 hours') returning id`);
  assert.equal(await wanted(), false, 'and the last ones will do for whoever comes next');
  await rows(sql`update sessions set seen_at = now() - interval '1 hour' returning id`);
  assert.equal(await wanted(), true, 'passengers bring them up to those who cannot answer, too');
});
test('the game is open to everybody, also when the day was used up or closed before', async () => {
  await shut(true);
  assert.equal(await gate(), 'open');
  assert.equal(await closed(null, null), 'off', 'the city closes for «all» only');
  await shut(false);
});
test("a pass, a friend's link and keys of their own go on as before", async () => {
  for (const who of [{ paid: pass() }, { paid: pass('p2', true) }, { friend: 'f1' }, { own: true }]) for (const k of KINDS) assert.equal(await limited(k, A, from, who), null, `${k} ${Object.keys(who)}`);
  assert.deepEqual([await closed(A, null, pass()), await closed(A, 'f1')], [null, null]);
});
test('it can be switched on for everybody, and off again', async () => {
  await settle({ talk: true });
  assert.deepEqual([await closed(A, null), await limited('turn', A, from, {})], [null, null]);
  await settle({ talk: false });
  assert.deepEqual([await closed(A, null), await limited('turn', A, from, {})], ['off', 'off']);
});
test('while our account is empty nobody is offered what we cannot give', async () => {
  await ranDry('claude');
  assert.equal(await closed(A, null), 'dry');
  assert.equal(await gate(), 'open');
});
