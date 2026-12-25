// Paints textures, opens photographs and makes the flesh of a hand beside the page, which builds the cab and the city meanwhile. painter.js asks for them.
import { facades, noise, props, surfaces } from './paint.js';
import { grains } from './paint-grain.js';
import { photos } from './paint-photos.js';
import { grip } from '../cab/grip.js';

const WORK = { grip, noise, grain: grains, surfaces, facades, props, photos };
export const work = (what, ...how) => WORK[what](...how);

/** The dots in an answer: they are handed over and not copied. */
const along = (r) => Object.values(r).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer] : v && typeof v === 'object' ? along(v) : []));
// Where no worker starts, the page calls work() by itself.
if (typeof WorkerGlobalScope !== 'undefined') {
  self.onmessage = async ({ data: { id, what, how } }) => {
    try {
      const r = await work(what, ...how);
      self.postMessage({ id, r }, along(r));
    } catch (e) {
      self.postMessage({ id, error: `${what}: ${e?.message || e}` });
    }
  };
  self.postMessage({ up: true });
}
