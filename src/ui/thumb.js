// How a thumb turns the wheel. All of it in pixels across the screen.
const LOCK = 90, HUB = 31; // from straight ahead to full lock, and half the round knob in the middle
const EDGE = 6, LEAST = 40; // nobody gets a thumb closer to the edge of the glass than that, and no turn is sharper than this

/**
 * Where straight ahead is, for a thumb that comes down at x. mid: the middle of the wheel as it is drawn, if that is what was touched.
 * On the knob, or on the glass above the wheel, it is under the thumb. On an end of the wheel it is at the knob: whoever presses there wants to turn.
 */
export function ahead(x, mid = null) {
  const off = mid === null ? 0 : x - mid;
  return Math.abs(off) <= HUB ? x : mid + Math.sign(off) * HUB;
}
/** How far the wheel is turned, from -1 to 1. Close to the left edge there may be no 90 pixels to go, so it takes what there is. */
export function turned(x, from) {
  const far = x < from ? Math.min(LOCK, Math.max(LEAST, from - EDGE)) : LOCK;
  return Math.max(-1, Math.min(1, (x - from) / far));
}
/** What the cab makes of it: gentle around the middle. */
export const gentle = (v) => Math.sign(v) * Math.abs(v) ** 1.35;
