/** The address of a file in public/: the map, the pictures, the voices. When the game is built each folder gets a version (next.config.ts), so that
    browsers can keep them for good. NEXT_PUBLIC_FILES can point to a copy of the three folders somewhere else. */
const versions = JSON.parse(process.env.FILE_VERSIONS || '{}');
export const file = (path) => {
  const v = versions[path.split('/')[0]];
  return `${process.env.NEXT_PUBLIC_FILES || ''}/${path}${v ? '?v=' + v : ''}`;
};

/** All of what is at an address. A connection can also go silent without breaking, and fetch would wait for ever: after so many ms without a byte we give up.
    On a slow line the files wait for one another, sixty of them at the start of the game, and one that has not had its turn is not silent: as long as something
    comes, whatever it belongs to, we wait. Not for ever: a file can also be stuck alone. */
let heard = 0; // when a byte last came, of anything
export async function whole(url, how = {}, silence = 15e3) {
  const stop = new AbortController(), parts = [];
  let t, own = performance.now();
  const wait = (ms) => {
    const due = performance.now() + ms;
    t = setTimeout(() => {
      const now = performance.now();
      if (now - due > 1000) return wait(silence); // the page was asleep or busy, and what has come meanwhile has not been looked at
      const left = Math.min(Math.max(own, heard) + silence, own + 4 * silence) - now;
      if (left > 0) wait(left);
      else stop.abort();
    }, ms);
  };
  try {
    wait(silence);
    const r = await fetch(url, { ...how, signal: stop.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    for (const from = r.body.getReader(); ; ) {
      const { done, value } = await from.read();
      if (done) return new Blob(parts, { type: r.headers.get('content-type') || '' });
      parts.push(value), (own = heard = performance.now());
    }
  } catch (e) {
    throw stop.signal.aborted ? new Error(`silent for ${silence / 1000} s`) : e;
  } finally {
    clearTimeout(t);
  }
}

/** How it goes: when a byte last came, and how much of what was asked for ahead is here, 0 to 1. */
export const arriving = { get at() { return heard; }, get share() { return sent ? come / sent : 1; } };

const ahead = new Map(), line = [], MOST = 10; // at a time, so that on a slow line the first ones do come first
let busy = 0, sent = 0, come = 0;
/** Asks for files before anybody needs them, the first ones first. load() then finds them on their way, or here. now: before all that is still waiting. */
export function early(paths, now) {
  for (const path of now ? [...paths].reverse() : paths) if (!ahead.has(path)) {
    const got = new Promise((ok, no) => line[now ? 'unshift' : 'push'](() => whole(file(path)).then(ok, no).finally(() => (busy--, come++, more()))));
    sent++;
    got.catch(() => {}); // load() hears of it, and tries again
    ahead.set(path, got);
  }
  more();
}
function more() {
  while (busy < MOST && line.length) busy++, line.shift()();
}

const AS = { blob: (b) => b, arrayBuffer: (b) => b.arrayBuffer(), json: async (b) => JSON.parse(await b.text()) };
/** One of those files, read. A connection that breaks for a moment is no reason to wait for ever: three tries, further apart each time. as: arrayBuffer, json or blob.
    open: makes something of it. If it cannot, the file is broken, and the browser may have kept it like that: after the first try we go past what it has kept. */
export async function load(path, as = 'arrayBuffer', open = (v) => v) {
  const coming = ahead.get(path);
  ahead.delete(path);
  for (let k = 0; ; k++) {
    try {
      return await open(await AS[as](await (!k && coming ? coming : whole(file(path), k ? { cache: 'reload' } : {}))));
    } catch (e) {
      if (k === 2) throw new Error(`${path}: ${e.message}`);
      await new Promise((ok) => setTimeout(ok, 700 * 3 ** k));
    }
  }
}
