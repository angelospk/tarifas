// An advert on the car's radio. The city server says which one and when, the same moment for everybody who has theirs on (server/adverts.ts):
// within a second the station goes down, the advert plays, and the station comes back.
export const LIMIT = 2_000_000, LONGEST = 60, EVERY = [3, 1440]; // of a recording, bytes and seconds; how often, minutes. For /admin and lib/radio.ts
export const FADE = 1000; // milliseconds, down and up
const WHOLE = 0.8; // so much of it has to be as loud as the station was, or it does not count: the driver may be talking, or somebody else over it
const STEP = 50;

/** What makes a recording as loud as the others: minus 14 decibels where there is something to hear. */
export function gainOf(clip) {
  const n = Math.round(clip.sampleRate / 20), sides = Array.from({ length: clip.numberOfChannels }, (_, i) => clip.getChannelData(i)), power = [];
  for (let i = 0; i + n <= clip.length; i += n) power.push(sides.reduce((sum, d) => sum + d.subarray(i, i + n).reduce((s, v) => s + v * v, 0), 0) / n / sides.length);
  const top = Math.max(...power), loud = power.filter((p) => p > top * 0.04);
  return top > 0 ? 0.2 / Math.sqrt(loud.reduce((s, p) => s + p, 0) / loud.length) : 1;
}

/** How far the station is turned down at a moment, 0 to 1. The advert goes from `from` to `to`. */
export const down = (t, from, to) => Math.min(1, Math.max(0, Math.min((t - from) / FADE + 1, (to - t) / FADE + 1)));

/** A link as people say it: althyna.com */
export const brief = (link) => link.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');

export class OnAir {
  at = null; // the one we have been told of, by its first word on the city's clock
  /** say: to the city; show(on, whose): on the radio's display, and its name and link, if it has one, on the screen. */
  constructor(sound, { say, show, note, now = () => performance.now(), load = (hash) => fetch('/onair/' + hash).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))) }) {
    Object.assign(this, { sound, say, show, note, now, load });
  }
  get on() {
    return this.sound.low > 0;
  }
  /** One is on or about to be: a passenger waits with whatever they were going to bring up. */
  get soon() {
    return this.at !== null;
  }
  async hear({ at, in: ms, hash, secs, gain, name, link }) {
    if (at === this.at) return; // the line was cut, or there is a new city, and it tells us again
    const { sound } = this, start = this.now() + ms;
    this.stop();
    this.at = at;
    this.whose = link ? { name, link } : null;
    let clip;
    try {
      clip = await sound.ctx.decodeAudioData(await this.load(hash));
    } catch (e) {
      this.note('fault', { where: 'onair', why: e.message });
    }
    const t = this.now(), end = start + secs * 1000;
    if (this.at !== at) return;
    if (!clip || t > end - 2 * FADE) return (this.at = null);
    // who comes late, or turns the radio on in the middle, hears the rest together with everybody else
    this.from = Math.max(start, t + FADE);
    this.to = end;
    this.whole = this.from < start + 300;
    this.clear = 0;
    this.then = t;
    this.clip = sound.advert(clip, gain, (this.from - t) / 1000, (this.from - start) / 1000);
    this.timer = setInterval(() => this.step(), STEP); // not with the pictures: those stop when nobody looks at the page
  }
  step() {
    const { sound } = this, t = this.now(), was = sound.low;
    if (!(sound.dialAt >= 0)) return this.stop(); // they have turned it off
    if (t > this.from && t <= this.to && sound.clear) this.clear += t - Math.max(this.then, this.from);
    this.then = t;
    sound.low = down(t, this.from, this.to);
    if (sound.low !== was) sound.mix();
    if (!was !== !sound.low) this.show(sound.low > 0, this.whose);
    if (t > this.to && this.whole !== null) {
      const share = this.clear / (this.to - this.from);
      if (this.whole && share >= WHOLE) this.say({ t: 'heard', at: this.at });
      this.note('advert', { whole: this.whole, share: +share.toFixed(2) });
      this.whole = null;
    }
    if (t > this.to + FADE) this.stop();
  }
  /** They have opened its link: that is counted, for /admin/radio. */
  opened() {
    if (this.at) this.say({ t: 'opened', at: this.at });
  }
  stop() {
    clearInterval(this.timer);
    this.clip?.stop();
    this.clip = this.at = null;
    if (!this.sound.low) return;
    this.sound.low = 0;
    this.sound.mix();
    this.show(false);
  }
}
