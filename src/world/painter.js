// Has the textures painted by two workers (paint.worker.js), so that the page can build the cab and the city at the same time. Where none starts, or cannot paint, the page does it by itself: slower, but there is a picture.
const HANDS = { grip: 1, facades: 1, photos: 1 }, SILENT = 20e3; // what the second one does, the first has all the rest; ms until one that says nothing counts as none
const hands = [];
let own;

function hire() {
  const h = { asked: new Map() };
  const fire = () => {
    if (h.gone) return;
    h.gone = true;
    clearTimeout(h.late);
    h.W?.terminate();
    for (const a of h.asked.values()) a.ok(alone(a.what, a.how));
    h.asked.clear();
  };
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('nothing to paint on');
    h.W = new Worker(new URL('./paint.worker.js', import.meta.url), { type: 'module' });
    h.W.onerror = h.W.onmessageerror = fire; // it broke, or its answer did not fit into the memory
    h.W.onmessage = ({ data: { up, id, r, error } }) => {
      if (up) return clearTimeout(h.late);
      const a = h.asked.get(id);
      h.asked.delete(id);
      a?.ok(error ? alone(a.what, a.how) : r); // a canvas that cannot be painted on there may do here
    };
    // the page may have been busy all this time, with the answer waiting: one more moment
    h.late = setTimeout(() => (h.late = setTimeout(fire, 1000)), SILENT);
  } catch {
    h.gone = true;
  }
  return h;
}
const alone = async (what, how) => (await (own ??= import('./paint.worker.js'))).work(what, ...how);

let n = 0;
/** what: one of those in paint.worker.js, and how: what it is told. What it is told is copied, so it can be asked again. */
export function ask(what, ...how) {
  const h = (hands[HANDS[what] ?? 0] ??= hire());
  if (h.gone) return alone(what, how);
  return new Promise((ok) => {
    h.asked.set(++n, { what, how, ok });
    h.W.postMessage({ id: n, what, how });
  });
}
/** Everything is painted: they can go, with all they hold. */
export function rest() {
  for (const h of hands) if (h && !h.asked.size) (h.gone = true), clearTimeout(h.late), h.W?.terminate();
}
