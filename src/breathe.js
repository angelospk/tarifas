// The city takes many seconds to make, and the page has only one thread for all of it. So it is made in pieces, and between two of them
// the page answers whoever presses something in the menu.
const SLICE = 12; // ms of work in a row
const HUSH = 550; // and none for this long after a press, so that what it opens moves without a hitch ...
let since = 0, hush = 0, port, spare = 4000; // ... but all these together no longer than this, or whoever goes on pressing never gets in
const waiting = [];

/** Somebody has just pressed something: whatever can wait does. */
export const hushed = () => performance.now() < hush;
function press() {
  const now = performance.now(), more = Math.min(now + HUSH - Math.max(now, hush), spare);
  spare -= more;
  hush = Math.max(now, hush) + more;
}
if (globalThis.window?.addEventListener) for (const n of ['pointerdown', 'keydown']) window.addEventListener(n, press, true);

/** To be awaited in long work, as often as one likes: it only stops when there has been enough of it. */
export async function breathe() {
  if (performance.now() - since < SLICE || !globalThis.window) return; // the tests have no page, and nobody waits
  if (!port) { // and no timer: those crawl in a background tab
    const c = new MessageChannel();
    c.port1.onmessage = () => waiting.shift()();
    port = c.port2;
  }
  do {
    if (hushed()) await new Promise((go) => setTimeout(go, hush - performance.now()));
    await new Promise((go) => (waiting.push(go), port.postMessage(0)));
  } while (hushed());
  since = performance.now();
}

/** Work written in steps, as a generator: with the page answering in between ... */
export async function inSteps(work) {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    await breathe();
  }
}
/** ... or while somebody drives: only so many ms of it in each picture ... */
export async function gently(work, ms = () => 2) {
  for (;;) {
    const from = performance.now();
    do {
      const { done, value } = work.next();
      if (done) return value;
    } while (performance.now() - from < ms());
    await new Promise((go) => { const t = setTimeout(go, 100); requestAnimationFrame(() => (clearTimeout(t), go())); }); // in the background there are no pictures
  }
}
/** ... or in one go, where nobody waits. */
export function atOnce(work) {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
