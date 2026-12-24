// thin.js, off the main thread.
import { ready, thinner } from './thin.js';

self.onmessage = async ({ data: { id, all, index, errors, near } }) => {
  try {
    await ready;
    const out = thinner(all, index, errors, near);
    self.postMessage({ id, out }, out.map((a) => a.buffer));
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
