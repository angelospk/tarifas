// While an account of ours is empty nobody is answered, and the passes get that time back. ElevenLabs and Claude are played by functions.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';

Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '', SESSION_SECRET: 'x'.repeat(40) });
const { db, rows } = await import('./db'), { look: see } = await import('./dry'), { closed, ranDry, reopened } = await import('./guard'), { held } = await import('./hours'), { passes } = await import('../db/schema');

const MINUTE = 60e3, HOUR = 60 * MINUTE, start = Math.floor(Date.now() / MINUTE) * MINUTE, A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const add = async (id: string, playerId: string | null, until: number | null, more = {}) => void (await (await db()).insert(passes).values({ id, playerId, until: until === null ? null : new Date(until), cents: 120, hours: 4, ...more }));
/** Minutes that this pass was given on top. */
const more = async (id: string, was: number) => (+(await (await db()).select().from(passes).where(eq(passes.id, id)))[0].until! - was) / MINUTE;
let asked = 0, error = '';
const S = {
  ear: async () => ({ token: '', whole: '' }), hello: async () => void asked++,
  voice: () => { const v = { onaudio: null as ((a: string) => void) | null, error: undefined as string | undefined, whole: false, over: Promise.resolve(), write: async () => (asked++, error ? void (v.error = error) : v.onaudio?.('')), end: async () => {}, close() {} }; return v; },
};
const look = (minutes: number) => see(S as never, start + minutes * MINUTE), over = (minutes: number) => reopened(start + minutes * MINUTE);

before(async () => {
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  await migrate((await db()) as never, { migrationsFolder: 'db/migrations' });
  await add('one', A, start + HOUR);
  await add('two', A, start + 5 * HOUR);
  await add('over', B, start - HOUR);
  await add('back', B, start + HOUR, { refundedAt: new Date() });
  await add('new', null, null);
});

test('nothing is asked while all is well', async () => {
  assert.deepEqual([await look(0), asked, await over(0)], [undefined, 0, false]);
});
test('the passes that are good get the time back, once, however many find out', async () => {
  await Promise.all([ranDry('voice', start), ranDry('voice', start), ranDry('claude', start)]);
  assert.deepEqual(await Promise.all([more('one', start + HOUR), more('two', start + 5 * HOUR), more('over', start - HOUR), more('back', start + HOUR)]), [10, 10, 0, 0]);
  assert.equal((await rows(sql`select id from passes where id = 'new' and until is null`)).length, 1, 'who has not begun loses nothing');
  await ranDry('voice', start + 3 * MINUTE);
  assert.deepEqual([await more('one', start + HOUR), await more('two', start + 5 * HOUR)], [13, 13], 'only what is new of it');
  assert.equal(await closed(A, null, await held(A)), 'dry');
});
test('we look before the pause is over, and goes on giving back for as long as it is empty', async () => {
  error = 'quota_exceeded';
  await look(5);
  assert.equal(asked, 0);
  await look(11);
  assert.deepEqual([asked, await more('one', start + HOUR)], [1, 21]);
  await look(12);
  assert.equal(asked, 1);
  await look(19);
  assert.deepEqual([asked, await more('one', start + HOUR), await over(20), await over(29)], [2, 29, false, false]);
});
test('what else may be wrong gives nothing back', async () => {
  error = 'it is raining';
  await assert.rejects(look(28), /raining/);
  assert.equal(await more('one', start + HOUR), 29);
});
test('it is filled: we look once, and the city says so once, when everybody may ask again', async () => {
  asked = 0, error = '';
  for (const at of [28, 29, 30, 31, 60]) await look(at);
  assert.equal(asked, 1);
  assert.deepEqual([await over(29), await over(30), await over(31)], [false, true, false]);
  assert.equal(await more('one', start + HOUR), 29);
  await ranDry('voice', start + 100 * MINUTE);
  assert.equal(await more('one', start + HOUR), 39, 'the next time is another time');
});
