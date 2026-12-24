// Rain as heard inside a car. Recorded, as nothing we could compute sounded like it: a loop of light rain and one of heavy rain (tools/rain.py).
import { whole } from '../files.js';

const LIGHT = new URL('./rain/light.mp3', import.meta.url), HEAVY = new URL('./rain/heavy.mp3', import.meta.url);
const FROM = 0.15, LONG = 14; // seconds. The files hold a bit more than one round, because a decoder may add silence at the ends
const AGAIN = 20e3; // milliseconds until we ask again for a loop that did not come

export class Rain {
  constructor(A, out) {
    this.A = A;
    [this.light, this.heavy] = [LIGHT, HEAVY].map((url) => {
      const g = A.createGain();
      g.gain.value = 0;
      g.connect(out);
      return { url, g, next: 0 };
    });
  }
  /** Fetched when the first drops fall: whoever drives in the sun needs none of it. */
  async play(loop) {
    if (loop.on || performance.now() < loop.next) return;
    loop.next = Infinity;
    try {
      const { A } = this, buffer = await A.decodeAudioData(await (await whole(loop.url)).arrayBuffer()), s = A.createBufferSource();
      Object.assign(s, { buffer, loop: true, loopStart: FROM, loopEnd: FROM + LONG });
      s.connect(loop.g);
      s.start(0, FROM + Math.random() * LONG);
      loop.on = true;
    } catch {
      loop.next = performance.now() + AGAIN;
    }
  }
  /** amt: 0-1; talk: someone in the cab is speaking. */
  update(set, amt, talk) {
    if (amt > 0.01) this.play(this.light), this.play(this.heavy);
    const k = talk ? 0.45 : 1, much = Math.min(1, Math.max(0, (amt - 0.2) / 0.6));
    set(this.light.g.gain, Math.min(1, amt * 3) * (1 - 0.7 * much) * 0.11 * k);
    set(this.heavy.g.gain, much * 0.25 * k);
  }
}
