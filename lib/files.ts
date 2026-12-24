// Pictures and recordings that come to us by their address or as base64, for the tools of lib/mcp.ts. In /admin the browser does this: it opens the file, cuts the picture and measures the sound.
// An address may lead anywhere, also to our own machines. So every step is looked at before anybody goes there, and the connection goes to the very address that was looked at.
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { LONGEST, gainOf } from '../src/game/onair.js';
import { H, LIMIT, W } from '../src/world/posters.js';
import { TYPES, look } from './ads';
import { length as lasts } from './radio';

/** Something is wrong with what came, and this is what to say about it. */
export class Refused extends Error {}

const INNER = new BlockList(), WORLD = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]] as const) INNER.addSubnet(net, bits);
WORLD.addSubnet('2000::', 3, 'ipv6'); // of the long ones only those that are given out
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) INNER.addSubnet(net, bits, 'ipv6'); // and not those that lead to a short one, or nowhere
/** Whether an address is out in the world, and not in our own network or on this machine. */
export const outside = (ip: string) => (isIP(ip) === 4 ? !INNER.check(ip) : isIP(ip) === 6 && WORLD.check(ip, 'ipv6') && !INNER.check(ip, 'ipv6'));

const CLOSED = 'Η διεύθυνση δεν ανοίγει. Χρειάζεται ένας δημόσιος σύνδεσμος https, κατευθείαν στο αρχείο.'; // always the same words: what is behind an address is not for whoever asks to find out
const STEPS = 3, PATIENCE = 20_000;
type Got = { status: number; to?: string; body: AsyncIterable<Buffer>; close: () => void };
/** One step, to exactly this address. */
export const visit = (u: URL, ip: string, signal: AbortSignal) => new Promise<Got>((done, fail) => {
  const family = isIP(ip);
  request(u, { agent: false, signal, headers: { 'user-agent': 'fetch', accept: '*/*' }, lookup: (_, o, say) => (o.all ? say(null, [{ address: ip, family }]) : say(null, ip, family)) }, (r) => done({ status: r.statusCode || 0, to: r.headers.location, body: r, close: () => r.destroy() })).on('error', fail).end();
});
/** What is at a public https address, up to so many bytes. steps: how often it may send us on. */
export async function fetched(address: string, most: number, { steps = STEPS, go = visit, find = (host: string) => lookup(host, { all: true }) } = {}): Promise<Buffer> {
  const signal = AbortSignal.timeout(PATIENCE);
  for (let i = 0; i <= steps; i++) {
    const u = URL.canParse(address) ? new URL(address) : null, host = u?.hostname.replace(/^\[|\]$/g, '') || '';
    if (!u || u.protocol !== 'https:' || u.port || u.username || u.password) break;
    const l = isIP(host) ? [{ address: host }] : await find(host).catch(() => []);
    if (!l.length || !l.every((a) => outside(a.address))) break;
    const r = await go(u, l[0].address, signal).catch(() => null);
    if (!r) break;
    if (r.status >= 300 && r.status < 400 && r.to && URL.canParse(r.to, u)) {
      r.close();
      address = new URL(r.to, u).href;
      continue;
    }
    const b = r.status === 200 && (await upTo(r.body, most).catch(() => null));
    r.close();
    if (!b) break;
    if (b.length > most) throw heavy(most);
    return b;
  }
  throw new Refused(CLOSED);
}
const heavy = (most: number) => new Refused(`Το αρχείο είναι πολύ βαρύ: ως ${most / 1e6} MB.`);
/** Reads up to so many bytes, and one more if there are more. */
export async function upTo(body: AsyncIterable<Uint8Array>, most: number) {
  const parts: Uint8Array[] = [];
  let n = 0;
  for await (const p of body) if (parts.push(p), (n += p.length) > most) break;
  return Buffer.concat(parts).subarray(0, most + 1);
}
export type Source = { url?: string; base64?: string };
export async function file({ url, base64 }: Source, most: number): Promise<Buffer> {
  if (!url === !base64) throw new Refused('Δώστε είτε url είτε base64.');
  if (url) return fetched(url, most);
  const text = base64!.replace(/^data:[\w/+.-]*;base64,/, '').replace(/\s+/g, '');
  if (!/^[\w+/-]+={0,2}$/.test(text)) throw new Refused('Αυτό δεν είναι base64.');
  const b = Buffer.from(text, 'base64');
  if (b.length > most) throw heavy(most);
  return b;
}

export const HEAVY = 20e6; // of a picture before it is cut, as in app/admin/(in)/ads/forms.tsx
/** Cuts a picture for the panel of a bus stop, as the page in /admin does it. whole: nothing is cut off, and what is left empty has the colour `back`. */
export async function fit(b: Buffer, { whole = false, back = '#ffffff' } = {}): Promise<Buffer> {
  if (!TYPES.includes(look(b)?.type || '')) throw new Refused('Μόνο εικόνες PNG, JPEG ή WebP.');
  const { default: sharp } = await import('sharp');
  try {
    const { data, info } = await sharp(b, { limitInputPixels: 60e6 }).autoOrient().flatten({ background: back }).resize(W, H, { fit: whole ? 'contain' : 'cover', background: back }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    for (const quality of [90, 80, 65, 50, 30]) {
      const small = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).jpeg({ quality }).toBuffer();
      if (small.length <= LIMIT) return small;
    }
  } catch (e) {
    console.warn('[files]', (e as Error).message);
    throw new Refused('Το αρχείο δεν ανοίγει σαν εικόνα.');
  }
  throw new Refused('Η εικόνα δεν γίνεται αρκετά ελαφριά.');
}
/** What makes an MP3 as loud as the others. 1 if it is too long or cannot be opened: lib/radio.ts says what is wrong with it. */
export async function loudness(b: Buffer): Promise<number> {
  if (!((lasts(b) || Infinity) < LONGEST + 1)) return 1;
  const { MPEGDecoder } = await import('mpg123-decoder'), d = new MPEGDecoder();
  try {
    await d.ready;
    const { channelData, samplesDecoded: length, sampleRate } = d.decode(b);
    return length ? gainOf({ length, sampleRate, numberOfChannels: channelData.length, getChannelData: (i: number) => channelData[i] }) : 1;
  } catch {
    return 1;
  } finally {
    d.free();
  }
}
