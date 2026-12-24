import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import BOOK from '../public/voices/voices.json';

// a database of its own, in memory
Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '' });
const { db } = await import('./db'), { players } = await import('../db/schema'), { address, aired, daily, drop, keep, KEPT, length, radioAdverts, recording, spots, turnOn, wasHeard, wasOpened, wentOut } = await import('./radio');

before(async () => {
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  await migrate((await db()) as never, { migrationsFolder: 'db/migrations' });
});
/** 128 kbit at 44100: 417 bytes, 26 milliseconds each. */
const mp3 = (secs: number, fill = 0) => Buffer.concat(Array.from({ length: Math.round((secs * 44100) / 1152) }, () => Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0]), Buffer.alloc(413, fill)])));
const near = (a: number | null, b: number, by = 0.06) => assert.ok(a !== null && Math.abs(a - b) < by, `${a} is not ${b}`);

test('an MP3 is known by its frames, and so is its length', () => {
  near(length(mp3(10)), 10);
  const tag = Buffer.concat([Buffer.from('ID3\x04\0\0', 'latin1'), Buffer.from([0, 0, 7, 104]), Buffer.alloc(1000, 0xff)]); // a cover, for example
  near(length(Buffer.concat([tag, mp3(3), Buffer.from('TAG' + ' '.repeat(125))])), 3);
  near(length(Buffer.concat([mp3(3), mp3(1).subarray(0, 200)])), 3, 0.1); // cut off in the middle
  for (const no of [Buffer.alloc(0), Buffer.from('ID3'), Buffer.alloc(5000, 0xff), Buffer.from('RIFF....WAVEfmt '.repeat(300)), Buffer.from('<svg/>'.repeat(900)), Buffer.concat([mp3(0.5), Buffer.alloc(200_000, 7)])]) assert.equal(length(no), null);
});
test('the same for real ones, as they come from the voice service', () => {
  const [who, sets] = Object.entries(BOOK.secs as Record<string, Record<string, number[]>>)[0], [set, secs] = Object.entries(sets)[0];
  for (const i of [0, 1, 2]) if (secs[i]) near(length(readFileSync(`public/voices/${who}/${set}${i}.mp3`)), secs[i], 0.12);
});
test('what is wrong with one is said, and a good one waits switched off', async () => {
  const good = { name: 'Κουλούρια', every: 15, sound: mp3(8) };
  assert.match((await keep({ ...good, name: '' }))!, /όνομα/);
  for (const every of [0, 2, 2000, 7.5, NaN]) assert.match((await keep({ ...good, every }))!, /λεπτά/);
  assert.match((await keep({ ...good, sound: undefined }))!, /αρχείο/);
  assert.match((await keep({ ...good, sound: Buffer.from('OggS'.repeat(200)) }))!, /MP3/);
  assert.match((await keep({ ...good, sound: mp3(75) }))!, /60 δευτερόλεπτα/);
  assert.match((await keep({ ...good, sound: Buffer.alloc(2_000_001) }))!, /βαρύ/);
  assert.equal(await keep(good), null);
  const [a] = await radioAdverts();
  near(a.secs, 8);
  assert.deepEqual([a.name, a.on, a.every, a.times, a.heard, a.people, a.last, a.gain], ['Κουλούρια', false, 15, 0, 0, 0, null, 1]);
  assert.deepEqual(await recording(a.hash), good.sound);
  assert.equal(await recording('0'.repeat(24)), undefined);
});
test('a link is taken as people type it, and one that does not open is said to be wrong', async () => {
  for (const [typed, full] of [['', ''], ['althyna.com', 'https://althyna.com'], ['HTTP://a.gr/x?y=1#z', 'HTTP://a.gr/x?y=1#z'], ['ταρίφας.gr/δωρεάν', 'https://ταρίφας.gr/δωρεάν']]) assert.equal(address(typed!), full);
  for (const no of ['althyna', 'δύο λέξεις.gr', 'javascript:alert(1)', 'mailto:a@b.gr', 'https://', 'a..', '.gr', 'https://me:pw@a.gr']) assert.equal(address(no), null, no);
  const [{ id, name }] = await radioAdverts();
  assert.match((await keep({ id, name, every: 15, link: 'althyna' }))!, /σύνδεσμος/);
  assert.equal(await keep({ id, name, every: 15, link: 'althyna.com' }), null);
  assert.deepEqual([(await radioAdverts())[0].link, (await spots())[0].link, (await spots())[0].name], ['https://althyna.com', 'https://althyna.com', name]);
  assert.equal(await keep({ id, name, every: 15 }), null);
  assert.equal((await radioAdverts())[0].link, '');
});
test('it is changed with or without another recording, and its address goes with the recording', async () => {
  const [{ id, hash }] = await radioAdverts();
  assert.equal(await keep({ id, name: 'Κουλούρια Θεσσαλονίκης', every: 20 }), null);
  await turnOn(id, true);
  let [a] = await radioAdverts();
  assert.deepEqual([a.name, a.every, a.on, a.hash], ['Κουλούρια Θεσσαλονίκης', 20, true, hash]);
  assert.equal(await keep({ id, name: a.name, every: 20, sound: mp3(5, 1), gain: 99 }), null);
  [a] = await radioAdverts();
  assert.notEqual(a.hash, hash);
  assert.deepEqual([a.on, a.gain], [true, 8]); // a page can send any number
  assert.match((await keep({ id: 'nobody', name: 'Άλλη', every: 20 }))!, /πια/);
});
test('everybody who heard it to the end counts once each time, and the city server reads when it last went out', async () => {
  const d = await db(), [a, b, stranger] = ['a', 'b', 'c'].map((c) => `${c.repeat(8)}-0000-4000-8000-000000000000`), [{ id }] = await radioAdverts(), at = Date.now() - 100_000;
  await d.insert(players).values([{ id: a }, { id: b }]);
  assert.equal((await spots())[0].last, 0);
  await wentOut({ id, at, byHand: false, radios: 5 }), await wentOut({ id, at: at + 60_000, byHand: true, radios: 3 });
  await wasHeard(at, a), await wasHeard(at, a), await wasHeard(at, b), await wasHeard(at, stranger), await wasHeard(at + 60_000, a);
  await wasOpened(at, a), await wasOpened(at, a), await wasOpened(at, stranger), await wasOpened(at + 60_000, a), await wasOpened(at + 60_000, b);
  const [r] = await radioAdverts();
  assert.deepEqual([r.times, r.heard, r.people, r.opened, r.openers, Math.round(r.last!)], [2, 3, 2, 4, 2, at + 60_000]);
  assert.deepEqual((await aired()).map((x) => [Math.round(x.at), x.byHand, x.radios, x.heard, x.opened]), [[at + 60_000, true, 3, 1, 2], [at, false, 5, 2, 2]]);
  assert.deepEqual((await daily()).reduce((n, x) => [n[0] + x.times, n[1] + x.heard, n[2] + x.opened], [0, 0, 0]), [2, 3, 4]);
  for (let i = 0; i < 25; i++) await wasOpened(at, b);
  assert.equal((await radioAdverts())[0].opened, 24); // twenty and no more
  const [s] = await spots();
  assert.deepEqual([s.id, s.on, s.every, s.last], [id, true, 20, at + 60_000]);
  await assert.rejects(wasHeard(at + 1, a)); // nothing went out then
});
test('with an advert goes everything that was counted for it, and there is an end to how many fit', async () => {
  const [{ id }] = await radioAdverts();
  await drop(id);
  assert.deepEqual([await radioAdverts(), await aired(), await daily(), await spots()], [[], [], [], []]);
  for (let i = 0; i < KEPT; i++) assert.equal(await keep({ name: `${i}`, every: 15, sound: mp3(1.2) }), null);
  assert.match((await keep({ name: 'μία ακόμα', every: 15, sound: mp3(1.2) }))!, /Χωράνε/);
});
