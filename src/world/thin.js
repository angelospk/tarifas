// The same shape with fewer triangles. A phone's card works on every one of them, however small it is on the screen: three million
// for each picture kept iPhones at fifteen pictures a second, and it did not help to draw the picture itself more coarsely.
import { MeshoptSimplifier as simplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const FINE = { position: 1e4, normal: 40 }, REST = 500; // two values are the same if they are equal after this many steps to the unit
const value = ({ array, normalized }) => (normalized ? { Int8Array: 1 / 127, Uint8Array: 1 / 255, Int16Array: 1 / 32767, Uint16Array: 1 / 65535 }[array.constructor.name] ?? 1 : 1);

/** For every corner the first one that looks the same in every respect: models are put together from pieces, and each brings its own corners.
    all: { position, normal, ... } as three.js has them, each with array, itemSize and normalized. */
export function weld(all) {
  const n = all.position.array.length / all.position.itemSize, words = Object.values(all).reduce((s, a) => s + a.itemSize, 0), v = new Int32Array(n * words);
  let at = 0;
  for (const [name, a] of Object.entries(all)) {
    const k = (FINE[name] ?? REST) * value(a);
    for (let c = 0; c < a.itemSize; c++, at++) for (let i = 0; i < n; i++) v[i * words + at] = Math.round(a.array[i * a.itemSize + c] * k);
  }
  const size = 1 << (32 - Math.clz32(n * 2)), slots = new Int32Array(size).fill(-1), first = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let h = 0x811c9dc5;
    for (let o = i * words, e = o + words; o < e; o++) h = Math.imul(h ^ v[o], 0x01000193), (h ^= h >>> 15);
    for (h = (h >>> 0) & (size - 1); ; h = (h + 1) & (size - 1)) {
      const j = slots[h];
      if (j < 0) { slots[h] = first[i] = i; break; }
      let k = 0;
      while (k < words && v[i * words + k] === v[j * words + k]) k++;
      if (k === words) { first[i] = j; break; }
    }
  }
  return first;
}

/** How much a value may change where a corner goes away. */
const NEAR = { normal: 0.25, color: 0.12, uv: 0.02 }, OTHER = 0.2;

export const ready = simplifier.ready;
/** For each of the errors, in metres, the corners of what is left when nothing moves by more than that. index: the corners as they are, or null if they simply follow one another. */
export function thinner(all, index, errors, near = NEAR) {
  const first = weld(all), n = index ? index.length : first.length, count = first.length;
  let last = new Uint32Array(n);
  for (let i = 0; i < n; i++) last[i] = first[index ? index[i] : i];
  const more = Object.entries(all).filter(([k]) => k !== 'position'), wide = more.reduce((s, [, a]) => s + a.itemSize, 0);
  const at = new Float32Array(count * 3), rest = new Float32Array(count * wide), room = [];
  const lay = (a, to, from, step) => { const k = value(a); for (let c = 0; c < a.itemSize; c++) for (let i = 0; i < count; i++) to[i * step + from + c] = a.array[i * a.itemSize + c] * k; };
  lay(all.position, at, 0, 3);
  for (const [k, a] of more) lay(a, rest, room.length, wide), room.push(...Array(a.itemSize).fill(near[k] ?? OTHER));
  return errors.map((e) => (last = simplifier.simplifyWithAttributes(last, at, 3, rest, wide, room.map((r) => e / r), null, 0, e, ['ErrorAbsolute', 'Permissive', 'Prune'])[0]));
}

/** The same corners without those that none of the lists names any more. Changes the lists. */
export function pack(all, lists) {
  const to = new Int32Array(all.position.array.length / all.position.itemSize).fill(-1), from = [];
  for (const l of lists) for (let i = 0; i < l.length; i++) l[i] = to[l[i]] < 0 ? (to[l[i]] = from.push(l[i]) - 1) : to[l[i]];
  return Object.fromEntries(Object.entries(all).map(([k, { array, itemSize: n, normalized }]) => {
    const a = new array.constructor(from.length * n);
    for (let i = 0; i < from.length; i++) for (let c = 0; c < n; c++) a[i * n + c] = array[from[i] * n + c];
    return [k, { array: a, itemSize: n, normalized }];
  }));
}
