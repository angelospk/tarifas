// The whole screen, with nothing of the browser on it. Phones get it with the tap that starts the shift, and sideways. On a computer it is for whoever wants it: a button in the menu, and U.
import { TOUCH, awake } from './touch.js';

/** Whether somebody at a computer can have it. */
export const CAN = !TOUCH && !!document.fullscreenEnabled;
export const whole = () => !!document.fullscreenElement;
const STORE = 'tarifas-whole'; // in this tab: a page that starts over, for what is new or a card that gave up, goes on as it was
const keep = (on) => {
  try {
    on ? sessionStorage.setItem(STORE, 1) : sessionStorage.removeItem(STORE);
  } catch {}
};
let had = false;
try {
  had = CAN && !!sessionStorage.getItem(STORE);
} catch {}

const ask = async () => {
  try {
    // On a computer a short press of Esc comes to us, see `listen`: Safari and Firefox take that wish here, and the browsers made of Chrome after it
    await document.documentElement.requestFullscreen?.(TOUCH ? { navigationUI: 'hide' } : { keyboardLock: 'browser' });
    await (TOUCH ? screen.orientation?.lock?.('landscape') : navigator.keyboard?.lock?.(['Escape']));
  } catch {}
};
let waits;
/** The whole screen, where the browser allows it. */
export async function fill() {
  await ask();
  waits?.abort();
  if (!document.fullscreenEnabled || whole()) return;
  // by the time the microphone has been allowed, the tap that started the shift may be too old for this: then the next one will do, or a key
  const { signal } = (waits = new AbortController()), now = (e) => e.isTrusted && e.key !== 'Escape' && (waits.abort(), void ask()); // to a browser the button of a controller (pad.js) is nobody's wish
  for (const n of TOUCH ? ['pointerup'] : ['pointerup', 'keydown']) addEventListener(n, now, { signal });
}
export const leave = async () => void (whole() && (await document.exitFullscreen().catch(() => {})));
/** On and off. */
export const turn = () => (whole() ? leave() : fill());

/** That, and no dimming: when a shift starts on a phone. */
export async function settle() {
  await fill();
  awake();
}
/** On a computer it comes back only for whoever had it before the page started over. */
export const resume = () => had && !whole() && fill();

/** The key for it, and Esc. note(): somebody has used it. */
export function listen(note) {
  if (!CAN) return;
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyU') note(), void turn(); // far from the keys one drives with
    // Esc closes what is open, and only with nothing open does it give the screen back. Whoever closes something with it says so, with preventDefault: Safari wants to hear it at once, and we ask when all have had their turn
    // The button of a controller that goes back presses Esc as well, often with nothing to go back from: it never costs the screen
    if (e.key === 'Escape' && e.isTrusted) setTimeout(() => e.defaultPrevented || leave());
  });
  let on = false; // as we have last heard
  document.addEventListener('fullscreenchange', () => keep((on = whole())));
  // a new tab takes it, and not the driver: it comes back with them. The page hears of that only once it is in sight again, and after this
  document.addEventListener('visibilitychange', () => !document.hidden && on && !whole() && void fill());
}
