// Whether this browser can write a film at all. Asked once, when the game starts: without it nothing of a ride is kept, and its receipt says nothing of a film.
import { LEAN, LEVEL } from '../level.js';
import { TOUCH, sends } from '../ui/touch.js';

export const FPS = 30;
/** H.264, which every phone and every app plays: the best kind first. */
const KINDS = LEAN ? ['avc1.64001f', 'avc1.4d001f', 'avc1.42e01f', 'avc1.42001f'] : ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028'];

/** What the encoder is to be set to, or null. kinds and size: others, for a test in a browser without H.264. */
export async function able(kinds = KINDS, [width, height] = LEAN ? [720, 1280] : [1080, 1920]) {
  // iPhones have it since iOS 16.4. On the least of all levels the passenger is a plain figure, and there is no memory for more
  if (LEVEL === 'least' || !globalThis.VideoEncoder || !globalThis.VideoFrame || !globalThis.OfflineAudioContext) return null;
  // a phone has to be able to hand the file on: inside other apps (Instagram, Facebook) there is neither that nor a way to save it
  if (TOUCH && !sends(new File([], 'tarifas.mp4', { type: 'video/mp4' }))) return null;
  for (const codec of kinds) for (const more of [{ hardwareAcceleration: 'prefer-hardware' }, {}]) {
    const config = { codec, width, height, framerate: FPS, bitrate: Math.round(width * height * FPS * (width > 720 ? 0.11 : 0.15)), ...(codec.startsWith('avc') && { avc: { format: 'avc' } }), ...more };
    if (await VideoEncoder.isConfigSupported(config).then((r) => r.supported, () => false)) return config;
  }
  return null;
}
