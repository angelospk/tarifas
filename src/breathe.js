// The city takes many seconds to make, and the page has only one thread for all of it. So it is made in pieces, and between two of them
// the page answers whoever presses something in the menu.
const SLICE = 12; // ms of work in a row
const HUSH = 550; // and none for this long after a press, so that what it opens moves without a hitch ...
const SIP = 4; // ms, while somebody drives, and then the next picture first
let since = 0, soft = false, hush = 0, port, spare = 4000; // ... but all these together no longer than this, or whoever goes on pressing never gets in
const waiting = [];

/** Somebody has just pressed something: whatever can wait does. */
export const hushed = () => performance.now() < hush;
function press() {
  const now = performance.now(), more = Math.min(now + HUSH - Math.max(now, hush), spare);
  spare -= more;
  hush = Math.max(now, hush) + more;
}
if (globalThis.window?.addEventListener) for (const n of ['pointerdown', 'keydown']) window.addEventListener(n, press, true);

/** Somebody drives now, or no longer. */
export const gently = (on) => void (soft = on);

/** To be awaited in long work, as often as one likes: it only stops when there has been enough of it. */
export async function breathe() {
  if (performance.now() - since < (soft ? SIP : SLICE)) return;
  if (soft) await new Promise((go) => { const t = setTimeout(go, 100); requestAnimationFrame(() => (clearTimeout(t), setTimeout(go))); }); // in the background there are no pictures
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
/** ... or in one go, where nobody waits. */
export function atOnce(work) {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
