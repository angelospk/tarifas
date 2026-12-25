// How well the words on the wireless are understood. No real voice is ever kept, so it is measured with made-up lines: a recording of them goes the same way as somebody's words, from the microphone to the text (try_hearing in lib/mcp.ts).
import { Coder, FINE } from '../src/game/adpcm.js';
import { Refused } from './files';
import { sheet, wav } from './moderate';
import type { Services } from './talk/services';
import { why } from './why';

export const HEARD = 12e6; // bytes of such a recording: six minutes
const LINES = 80, AT_ONCE = 5;
const PAUSE = FINE / 2; // samples of complete silence between two lines
const PIECE = FINE / 10;

/** The lines in a recording: WAV, 16 kHz, 16 bits, one channel, as the microphone gives it. */
export function lines(file: Buffer): Int16Array[] {
  const text = (at: number) => file.toString('latin1', at, at + 4);
  let fits = false, sound: Int16Array | null = null;
  if (file.length > 12 && text(0) === 'RIFF' && text(8) === 'WAVE')
    for (let at = 12; at + 8 <= file.length; at += 8 + file.readUInt32LE(at + 4) + (file.readUInt32LE(at + 4) % 2)) {
      if (text(at) === 'fmt ' && at + 24 <= file.length) fits = file.readUInt16LE(at + 10) === 1 && file.readUInt32LE(at + 12) === FINE && file.readUInt16LE(at + 22) === 16;
      if (text(at) === 'data') sound = Int16Array.from({ length: Math.min(file.readUInt32LE(at + 4), file.length - at - 8) >> 1 }, (_, i) => file.readInt16LE(at + 8 + i * 2));
    }
  if (!fits || !sound) throw new Refused('Χρειάζεται αρχείο WAV: 16 kHz, 16 bit, ένα κανάλι.');
  const found: Int16Array[] = [];
  let from = -1, last = 0;
  for (let i = 0; i <= sound.length; i++) {
    if (i < sound.length && sound[i]) (from = from < 0 ? i : from), (last = i);
    else if (from >= 0 && (i === sound.length || i - last > PAUSE)) found.push(sound.slice(from, last + 1)), (from = -1);
  }
  if (!found.length || found.length > LINES) throw new Refused(`Το αρχείο χρειάζεται 1 ως ${LINES} φράσεις, με μισό δευτερόλεπτο απόλυτης ησυχίας ανάμεσα.`);
  return found;
}

/** copy: the one that the other drivers hear, the finer one, or the microphone itself. */
export type Way = { copy: 'heard' | 'fine' | 'microphone'; terms?: string[]; model?: string };
export async function understood(said: Int16Array[], { copy, ...how }: Way, ears: Pick<Services, 'words'>) {
  const out: { secs: number; said: string; trouble?: string }[] = [], rest = said.map((pcm, i) => ({ pcm, i }));
  const one = async () => {
    for (let l; (l = rest.shift()); ) {
      const { pcm, i } = l, coder = new Coder(copy === 'fine'), pieces: Uint8Array[] = [];
      for (let at = 0; copy !== 'microphone' && at < pcm.length; at += PIECE) pieces.push(coder.code(pcm.subarray(at, at + PIECE)));
      const { file, secs } = pieces.length ? wav(pieces) : sheet([Float32Array.from(pcm, (v) => v / 32768)], FINE);
      out[i] = await ears.words(file, secs, how).then((text) => ({ secs, said: text }), (e) => ({ secs, said: '', trouble: why(e) }));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
  return out;
}
