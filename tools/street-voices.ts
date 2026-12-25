// The names of the streets in the southern suburbs, recorded: packs what the voice service sent into public/spoken and writes down how long each is (lib/turns-made.json).
// The lines are in lib/turns-south.json (tools/turns.mjs), how they are read and by whom in lib/streets.ts. Nothing here spends credits: record what is missing elsewhere, one file for each, named after its id.
// usage: npx tsx tools/street-voices.ts            what is missing, as [{ id, who, text }]
//        npx tsx tools/street-voices.ts <folder>   takes <id>.mp3 out of it, and drops what is not needed any more
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ways } from '../lib/spoken';
import { SOUTHERN } from '../lib/streets';
import { even } from '../src/game/cast.js';

const run = promisify(execFile), path = (p: string) => fileURLToPath(new URL('../' + p, import.meta.url)), out = path('public/spoken/'), list = path('lib/turns-made.json'), from = process.argv[2], RATE = 24000; // as the live voice
const made: Record<string, number> = JSON.parse(readFileSync(list, 'utf8')), wanted = new Map(SOUTHERN.flatMap(ways).map((w) => [w.id, w]));

/** Silence off both ends, no rumble, as loud as the others, and small: a name that comes too late is not said at all. */
async function pack(id: string) {
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', `${from}/${id}.mp3`, '-af', 'highpass=f=90', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 });
  const a = even(new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~3))), RATE);
  if (!a) throw new Error('silent: ' + wanted.get(id)!.text);
  const p = run('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '40k', `${out}${id}.mp3`]);
  p.child.stdin!.end(Buffer.from(a.buffer));
  await p;
  made[id] = Math.round((a.length / RATE) * 100) / 100;
}
if (from) {
  mkdirSync(out, { recursive: true });
  const queue = [...wanted.keys()].filter((id) => existsSync(`${from}/${id}.mp3`));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let id; (id = queue.shift()); ) await pack(id); }));
  for (const f of readdirSync(out)) if (!wanted.has(f.slice(0, -4))) rmSync(out + f);
  writeFileSync(list, JSON.stringify(Object.fromEntries(Object.entries(made).filter(([id]) => wanted.has(id)).sort()), null, 1) + '\n');
}
const missing = [...wanted.values()].filter((w) => !made[w.id]);
if (!from) console.log(JSON.stringify(missing.map(({ id, who, text, aloud }) => ({ id, who, text: aloud ?? text })), null, 1));
console.error(`${missing.length} of ${wanted.size} recordings are missing, ${missing.reduce((s, w) => s + (w.aloud ?? w.text).length, 0)} letters`);
