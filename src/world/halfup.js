// Cars with two wheels up on the pavement, in streets too narrow for them. Where they stand is worked out by tools/halfup.mjs, and they come with the other parked cars of the map.
export const UP = 2000; // added to the number that says which make and colour a parked car is: its right-hand wheels are up
export const IN = 0.35; // metres from the edge of the pavement to the middle of the car, over the road
export const FAR = 0.6; // the same where the houses leave it no more than that
export const HALF = 0.89; // and from there to its side
export const TAKES = 1.3; // metres of the road that they take
export const FOOT = 0.9; // metres from the edge of the pavement to the middle of whoever walks past them, on the side of the houses
const TRACK = 1.58, KERB = 0.14; // from the wheels on one side to those on the other, and how much higher the pavement is

/** Does this one stand like that? The police cars of grounds.js have a far larger number. */
export const up = (v) => v >= UP && v < UP + 1000;
/** How it leans. h: where it looks, n: which way is up from the ground there. Its middle is half a kerb higher, see `RISE`. */
export function leaning(h, n) {
  const k = KERB / TRACK, v = [n[0] + Math.sin(h) * k, n[1], n[2] - Math.cos(h) * k], l = Math.hypot(...v);
  return v.map((q) => q / l);
}
export const RISE = KERB / 2;
