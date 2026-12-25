// Whether this browser can write a film at all. Asked once, when the game starts: without it nothing of a ride is kept, and its receipt says nothing of a film.
import { LEAN, LEVEL } from '../level.js';
import { TOUCH, sends } from '../ui/touch.js';

export const FPS = 30;
/** By the width of the film: H.264, which every phone and every app plays, the best kind first. */
const KINDS = { 1080: ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028'], 720: ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f', 'avc1.42001f'] };

/** What the encoder is to be set to, the larger film first: film.js sees which one this card draws in good time. Null if there is none. kinds: others, for a test in a browser without H.264. */
export async function able(kinds = KINDS) {
  // iPhones have it since iOS 16.4. On the least of all levels the passenger is a plain figure, and there is no memory for more
  if (LEVEL === 'least' || !globalThis.VideoEncoder || !globalThis.VideoFrame || !globalThis.OfflineAudioContext) return null;
  // a phone has to be able to hand the file on: inside other apps (Instagram, Facebook) there is neither that nor a way to save it
  if (TOUCH && !sends(new File([], 'tarifas.mp4', { type: 'video/mp4' }))) return null;
  const widths = Object.keys(kinds).map(Number).filter((w) => !LEAN || w < 1080).sort((a, b) => b - a), found = await Promise.all(widths.map((width) => best(width, kinds[width])));
  return found.some(Boolean) ? found.filter(Boolean) : null;
}
async function best(width, kinds) {
  const height = (width * 16) / 9;
  for (const codec of kinds) for (const more of [{ hardwareAcceleration: 'prefer-hardware' }, {}]) {
    const config = { codec, width, height, framerate: FPS, bitrate: Math.round(width * height * FPS * (width > 720 ? 0.11 : 0.15)), ...(codec.startsWith('avc') && { avc: { format: 'avc' } }), ...more };
    if (await VideoEncoder.isConfigSupported(config).then((r) => r.supported, () => false)) return config;
  }
}
