// Who is in which square of the city, or near it.

const key = (i, j) => i * 100003 + j, FEW = 6, NOBODY = [];
const MOST = 9999; // lists that are kept

/** Lists by square. They stay from step to step and are filled again: new ones for thousands of cars, ten times a second, soon filled the memory of the city's server, and while Node clears that up everybody there stands still. */
export class Squares {
  /** size: of one, in metres. */
  constructor(size) {
    Object.assign(this, { size, time: 0, at: new Map(), open: [], n: 0, few: null });
  }
  /** Nobody is anywhere. */
  clear() {
    for (let k = 0; k < this.n; k++) this.open[k].length = 0;
    (this.n = 0), (this.few = null), this.time++;
    if (this.at.size > MOST) (this.at = new Map()), (this.open = []); // most of them for squares that everybody has left
  }
  /** The list of a square, to write in. */
  list(i, j) {
    const k = key(i, j);
    let l = this.at.get(k);
    if (!l) this.at.set(k, (l = []));
    if (l.time !== this.time) (l.time = this.time), (this.open[this.n++] = l);
    return l;
  }
  /** The same to read, if there is one since the last `clear`. */
  get(i, j) {
    const l = this.at.get(key(i, j));
    return l?.time === this.time ? l : undefined;
  }
  /** Somebody is in this place. */
  put(o) {
    this.list(Math.floor(o.x / this.size), Math.floor(o.z / this.size)).push(o);
  }
  /** Only these are there, for `near`. */
  spread(all) {
    this.clear();
    if (all.length < FEW) return (this.few = all), this;
    for (const o of all) {
      const i = Math.floor(o.x / this.size), j = Math.floor(o.z / this.size);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) this.list(a, b).push(o);
    }
    return this;
  }
  /** Who of them may be nearer to a place than the size of a square: all, if they are few. With a hundred drivers in the city most cars would be compared with 99 for nothing. */
  near(x, z) {
    return this.few || this.get(Math.floor(x / this.size), Math.floor(z / this.size)) || NOBODY;
  }
}
