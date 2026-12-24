// Adverts on the car's radio. The city server says which ones and when, the same moment for everybody who has theirs on (server/adverts.ts):
// within a second the station goes down, they play one after the other, and the station comes back.
export const LIMIT = 2_000_000, LONGEST = 60, EVERY = [3, 1440]; // of a recording, bytes and seconds; minutes of music between two breaks. For /admin, lib/radio.ts and lib/settings.ts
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
  list = []; // one break: every advert that we have been told of and that is not over, in their order
  timer = null;
  playing = null; // the one of them that is on
  /** say: to the city; show(on, whose): on the radio's display, and its name and link, if it has one, on the screen. */
  constructor(sound, { say, show, note, now = () => performance.now(), load = (hash) => fetch('/onair/' + hash).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))) }) {
    Object.assign(this, { sound, say, show, note, now, load });
  }
  get on() {
    return this.sound.low > 0;
  }
  /** One is on or about to be: a passenger waits with whatever they were going to bring up. */
  get soon() {
    return this.list.length > 0;
  }
  /** The first one, and those that come after it. at: its first word on the city's clock, and what we call it by. */
  async hear({ then = [], ...first }) {
    const { sound } = this, t = this.now(), all = [first, ...then];
    if (all.some((m) => this.list.some((p) => p.at === m.at))) return; // the line was cut, or there is a new city, and it tells us again
    this.stop();
    const list = (this.list = all.map(({ at, in: ms, hash, secs, gain, name, link }) => ({ at, hash, gain, start: t + ms, to: t + ms + secs * 1000, whose: link ? { name, link } : null })));
    for (const p of [...list]) { // one after the other: what comes first is needed first
      let clip;
      try {
        clip = await sound.ctx.decodeAudioData(await this.load(p.hash));
      } catch (e) {
        this.note('fault', { where: 'onair', why: e.message });
      }
      if (this.list !== list) return;
      const t = this.now();
      if (!clip || t > p.to - 2 * FADE) {
        list.splice(list.indexOf(p), 1);
        continue;
      }
      // who comes late, or turns the radio on in the middle, hears the rest together with everybody else
      p.from = Math.max(p.start, t + FADE);
      p.whole = p.from < p.start + 300;
      p.clear = 0;
      p.clip = sound.advert(clip, p.gain, (p.from - t) / 1000, (p.from - p.start) / 1000);
      if (!this.timer) (this.then = t), (this.timer = setInterval(() => this.step(), STEP)); // not with the pictures: those stop when nobody looks at the page
    }
    if (!list.length) this.stop();
  }
  step() {
    const { sound, list } = this, t = this.now(), was = sound.low, ready = list.filter((p) => p.clip);
    if (!sound.tuned) return this.stop(); // they have turned it off, or all the way down
    sound.low = 0;
    for (const [i, p] of ready.entries()) {
      const next = ready[i + 1]?.from;
      p.end = next < p.to + 2 * FADE ? next : p.to; // the station does not come back for the moment between two
      sound.low = Math.max(sound.low, down(t, p.from, p.end));
      if (t > p.from && t <= p.to && sound.clear) p.clear += t - Math.max(this.then, p.from);
      if (t > p.to && !p.done) {
        const share = p.clear / (p.to - p.from);
        if (p.whole && share >= WHOLE) this.say({ t: 'heard', at: p.at });
        this.note('advert', { whole: p.whole, share: +share.toFixed(2) });
        p.done = true;
      }
    }
    this.then = t;
    if (sound.low !== was) sound.mix();
    const playing = sound.low ? ready.filter((p) => t >= p.from).at(-1) || ready[0] : null;
    if (playing !== this.playing) (this.playing = playing), this.show(!!playing, playing?.whose);
    for (const p of ready) if (t > p.end + FADE) p.clip.stop(), list.splice(list.indexOf(p), 1);
    if (!list.length) this.stop();
  }
  /** They have opened its link: that is counted, for /admin/radio. */
  opened() {
    if (this.playing) this.say({ t: 'opened', at: this.playing.at });
  }
  stop() {
    clearInterval(this.timer);
    for (const p of this.list) p.clip?.stop();
    this.timer = null;
    this.list = [];
    if (this.sound.low) (this.sound.low = 0), this.sound.mix();
    if (this.playing) (this.playing = null), this.show(false);
  }
}
