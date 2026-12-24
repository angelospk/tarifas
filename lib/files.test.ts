import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import BOOK from '../public/voices/voices.json';
import { H, LIMIT, W } from '../src/world/posters.js';

Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '' });
const { Refused, fetched, file, fit, loudness, outside } = await import('./files');

async function* some(...parts: string[]) { for (const p of parts) yield Buffer.from(p); }
type Got = { status: number; to?: string; body: AsyncIterable<Buffer>; close: () => void };
/** A world of a few pages, and where we went in it. */
const world = (pages: Record<string, Partial<Got>>, names: Record<string, string[]> = {}) => {
  const seen: string[] = [];
  return { seen, find: async (host: string) => (names[host] || ['93.184.215.14']).map((address) => ({ address, family: address.includes(':') ? 6 : 4 })), go: async (u: URL, ip: string) => (seen.push(`${u.href} ${ip}`), { status: 200, body: some('file'), close() {}, ...pages[u.href] }) };
};
const closed = (address: string, w: ReturnType<typeof world>) => assert.rejects(fetched(address, 100, w), (e) => e instanceof Refused && /δεν ανοίγει/.test(e.message), address);

test('what is inside is not outside', () => {
  for (const ip of ['127.0.0.1', '127.9.9.9', '0.0.0.0', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '192.0.0.1', '198.18.0.1', '224.0.0.1', '255.255.255.255', '::1', '::', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', 'fe80::1', 'fc00::1', 'fd12::1', 'ff02::1', '2002:7f00:1::', '2001::1', '2001:db8::1', 'localhost', '']) assert.ok(!outside(ip), ip);
  for (const ip of ['93.184.215.14', '172.15.0.1', '172.32.0.1', '100.128.0.1', '2606:4700::1111', '2a00:1450:4017:80e::200e']) assert.ok(outside(ip), ip);
});
test('only public https addresses are opened, at the very address that was looked at', async () => {
  const w = world({});
  assert.equal((await fetched('https://a.example/x', 100, w)).toString(), 'file');
  assert.deepEqual(w.seen, ['https://a.example/x 93.184.215.14']);
  const inner = world({}, { 'in.example': ['10.0.0.5'], 'both.example': ['93.184.215.14', '127.0.0.1'], 'none.example': [], localhost: ['127.0.0.1'] });
  for (const no of ['http://a.example/', 'https://a.example:8443/', 'https://me@a.example/', 'file:///etc/passwd', 'https://127.0.0.1/', 'https://[::1]/', 'https://[::ffff:169.254.169.254]/', 'https://2130706433/', 'https://0x7f.1/', 'https://localhost/', 'https://in.example/', 'https://both.example/', 'https://none.example/', 'x']) await closed(no, inner);
  assert.deepEqual(inner.seen, []);
});
test('it is sent on three times at most, and every step is looked at', async () => {
  const on = (to: string) => ({ status: 302, to }), w = world({ 'https://a.example/': on('/b'), 'https://a.example/b': on('https://c.example/'), 'https://bad.example/': on('https://in.example/'), 'https://down.example/': on('http://a.example/'), 'https://round.example/': on('https://round.example/'), 'https://gone.example/': { status: 404 } }, { 'in.example': ['192.168.0.1'] });
  assert.equal((await fetched('https://a.example/', 100, w)).toString(), 'file');
  assert.equal(w.seen.length, 3);
  for (const no of ['https://bad.example/', 'https://down.example/', 'https://round.example/', 'https://gone.example/']) await closed(no, w);
  assert.ok(!w.seen.some((s) => /in\.example|http:/.test(s)));
  assert.equal(w.seen.filter((s) => s.includes('round')).length, 4);
  await assert.rejects(fetched('https://a.example/', 100, { ...w, steps: 0 }), Refused);
});
test('no more is read than may come', async () => {
  let read = 0;
  async function* endless() { for (;;) yield Buffer.alloc(10, ++read); }
  await assert.rejects(fetched('https://a.example/', 100, world({ 'https://a.example/': { body: endless() } })), /πολύ βαρύ/);
  assert.equal(read, 11);
});
test('a file also comes as base64', async () => {
  assert.equal((await file({ base64: 'data:text/plain;base64,Zmls\nZQ==' }, 4)).toString(), 'file');
  for (const no of [{}, { url: 'https://a.example', base64: 'Zg==' }, { base64: 'δ' }, { base64: '====' }, { base64: 'ZmlsZWQ=' }]) await assert.rejects(file(no, 4), Refused);
});
test('a picture is cut for the panel, and light enough', async () => {
  const noise = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#888', noise: { type: 'gaussian', mean: 128, sigma: 90 } } }).png().toBuffer();
  const b = await fit(noise), { width, height, format } = await sharp(b).metadata();
  assert.deepEqual([width, height, format, b.length <= LIMIT], [W, H, 'jpeg', true]);
  const at = async (o: object) => [...(await sharp(await fit(await sharp({ create: { width: 800, height: 200, channels: 3, background: '#ff0000' } }).webp().toBuffer(), o)).raw().toBuffer()).subarray(0, 3)].map((c) => (c > 200 ? 1 : 0));
  assert.deepEqual([await at({}), await at({ whole: true }), await at({ whole: true, back: '#0000ff' })], [[1, 0, 0], [1, 1, 1], [0, 0, 1]]);
  for (const no of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), noise.subarray(0, 300), Buffer.alloc(0)]) await assert.rejects(fit(no), Refused);
});
test('the loudness of an MP3 is measured, as the page in /admin does', async () => {
  const [who, set] = Object.entries(BOOK.secs as Record<string, object>).map(([k, v]) => [k, Object.keys(v)[0]])[0], gain = await loudness(readFileSync(`public/voices/${who}/${set}0.mp3`));
  assert.ok(gain > 0.1 && gain < 10 && gain !== 1, `${gain}`);
  assert.equal(await loudness(Buffer.alloc(3000, 0xff)), 1);
});
