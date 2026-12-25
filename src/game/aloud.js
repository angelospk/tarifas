// An iPhone takes a page that makes its own sounds for a game: with the silent switch on nothing of it is heard, while the car's radio, which is a stream,
// plays on. And that is turned down as soon as a colleague speaks. So whoever has switched on the radio or the wireless hears them, whatever the switch says.
// Not everybody: a phone on silent does not start to hum by itself. Only Safari knows the word, 16.4 and later (bugs.webkit.org/show_bug.cgi?id=237322).
/** How loud a microphone is that is open and gives nothing, not even the noise of a room. */
export const NOTHING = 0.001;
const wanted = new Set();
let mic = false;
function tell() {
  const set = globalThis.navigator?.audioSession, type = wanted.size && !mic && !globalThis.document?.hidden ? 'playback' : 'auto';
  if (set && set.type !== type) set.type = type;
}
/** what: the radio or the wireless. on: somebody wants to hear it. */
export function aloud(what, on) {
  wanted[on ? 'add' : 'delete'](what);
  tell();
}
/** While a page says 'playback' it gets no microphone, and loses one that it has. With one open the switch does not count anyway. So: on BEFORE it is asked for. */
export function hears(on) {
  mic = on;
  tell();
}
globalThis.document?.addEventListener?.('visibilitychange', tell); // in a pocket it is as quiet as it was
