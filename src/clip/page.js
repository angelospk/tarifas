// The page with the film of a ride: made on the driver's own phone, while they watch, and sent by nobody but them.
import { lay, sends } from '../ui/share.js';
import { TOUCH } from '../ui/touch.js';
import { el } from '../ui/bits.js';
import { join, shoot } from './film.js';
import { mix } from './mix.js';
import { Road, plan } from './plan.js';

const LOOKS = `
.send.clip { background: #0b0d12; }
.send.clip > div { grid-template-columns: auto 290px; width: auto; }
.send.clip figure { height: min(78vh, 700px); aspect-ratio: 9 / 16; justify-self: center; background: #17181c; color: #fff; overflow: hidden; text-align: center; }
.send.clip :is(canvas, video) { width: 100%; height: 100%; object-fit: cover; }
.send.clip .own { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: center; margin-bottom: 6px; padding: 11px 0; border-top: 1px solid rgba(27,26,23,.2); border-bottom: 1px solid rgba(27,26,23,.2); font-size: 15px; font-weight: 700; cursor: pointer; }
.send.clip .own small { font-size: 12.5px; font-weight: 500; }
.send.clip .own input { grid-area: 1 / 2 / 3 / 3; appearance: none; display: flex; align-items: center; padding: 0 3px; width: 46px; height: 27px; margin: 0; border-radius: 14px; background: #b9b3a2; cursor: pointer; transition: background .15s; }
.send.clip .own input::before { content: ''; width: 21px; height: 21px; border-radius: 50%; background: #fff; transition: translate .15s; }
.send.clip .own input:checked { background: var(--ink); }
.send.clip .own input:checked::before { translate: 19px 0; background: var(--cab); }
.send.clip .own input:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.send.clip .do button:first-of-type { font-variant-numeric: tabular-nums; }
@media (max-width: 720px) and (min-height: 521px) { .send.clip { padding: 10px; } .send.clip > div { width: min(420px, 100%); grid-template-columns: 1fr; gap: 12px; padding: 14px 16px 16px; } .send.clip figure { height: calc(100dvh - 360px); min-height: 140px; } }
@media (max-height: 520px) { .send.clip figure { height: calc(100dvh - 40px); } .send.clip .own { margin: 0; padding: 6px 0; } }
`;
const WRITTEN = 'Τώρα τα λόγια σας είναι μόνο γραμμένα.', HEARD = 'Ακούγεται ό,τι είπατε στον πελάτη.';
let looks;

/** set: the game's (main.js). clip: see arrive in fares.js. note(what, more) writes it down; what was said is never in it. paper: the page with the receipt. */
export async function page(set, clip, { note, paper }) {
  looks ??= document.head.appendChild(Object.assign(document.createElement('style'), { textContent: LOOKS }));
  const film = plan(clip), off = new AbortController(), { signal } = off, { hud, config, weather, car } = set, codec = config.codec.startsWith('avc') ? 'avc' : 'vp9';
  const phone = sends(new File([], 'tarifas.mp4', { type: 'video/mp4' })), url = { now: '' };
  let file = null, made = null, awake = null, turn = 0, busy = true;
  const save = () => Object.assign(document.createElement('a'), { href: url.now, download: 'tarifas.mp4' }).click();
  const card = lay(hud, {
    head: 'Η κουβέντα σας', says: `Φτιάχτηκε στ${TOUCH ? 'ο κινητό' : 'ον υπολογιστή'} σας. Δεν το έχει κανείς άλλος, ώσπου να το στείλετε.`, alt: '', shape: '9 / 16',
    todo: [
      [phone ? 'Στείλτε το' : 'Αποθήκευση', async () => (phone ? void (await navigator.share({ files: [file] })) : (save(), 'Αποθηκεύτηκε')), phone ? 'clip' : 'clip saved'],
      ['Μόνο την απόδειξη', async () => (card.close(), void paper()), 'paper'],
    ],
  }, (what, more) => more !== 'paper' && note(what, more)); // that is counted there
  card.e.classList.add('clip');
  card.ready('paper');
  const [send] = card.box.querySelectorAll('button'), label = send.textContent, own = el('label', 'own', `<span>Να ακούγεται και η φωνή σας</span><small>${WRITTEN}</small><input type="checkbox" role="switch">`), mine = own.querySelector('input');
  send.before(own);
  card.onClose = () => {
    off.abort();
    if (!busy) set.hold(false);
    URL.revokeObjectURL(url.now);
    awake?.release().catch(() => {});
  };
  /** The sound may be another one, and the pictures stay. */
  const finish = async () => {
    const mark = ++turn, sound = await mix(film, new Road(clip.road), { mine: mine.checked, rain: weather.rain, wet: weather.wet, tune: car.tune }), whole = await join(made.packets, sound, codec);
    if (signal.aborted || mark !== turn) return;
    file = whole;
    URL.revokeObjectURL(url.now);
    const old = card.figure.querySelector('video'), at = old?.currentTime || 0, v = Object.assign(document.createElement('video'), { src: (url.now = URL.createObjectURL(file)), controls: true, loop: true, playsInline: true, currentTime: at });
    card.figure.replaceChildren(v);
    v.play().catch(() => {}); // without a fresh tap a phone may want one
    send.textContent = label;
    card.ready(phone ? 'clip' : 'clip saved');
  };
  mine.onchange = () => {
    own.querySelector('small').textContent = mine.checked ? HEARD : WRITTEN;
    note('own voice', mine.checked);
    if (made) (send.disabled = true), finish().catch(broken);
  };
  const broken = (e) => {
    if (signal.aborted) return;
    console.warn('[clip]', e);
    note('clip', { why: `${e.name}: ${e.message}`.slice(0, 200), at: made ? 'sound' : 'pictures' });
    send.textContent = label;
    card.fail('Το φιλμ κάηκε. Σας μένει η απόδειξη.');
  };
  set.hold(true);
  try {
    awake = await navigator.wakeLock?.request('screen').catch(() => null); // nobody touches the phone meanwhile
    made = await shoot(set, film, clip, { config, signal, show: (canvas) => card.figure.replaceChildren(canvas), done: (share) => (send.textContent = `Φτιάχνεται, ${Math.floor(share * 99)}%`) });
    busy = false;
    const from = performance.now();
    await finish();
    if (!signal.aborted) note('clip', { ms: made.ms, sound: Math.round(performance.now() - from), secs: +film.secs.toFixed(1), pictures: made.pictures, size: `${config.width}x${config.height}`, mb: +(file.size / 1e6).toFixed(1), codec: config.codec });
  } catch (e) {
    broken(e);
  }
  busy = false;
  if (signal.aborted) set.hold(false); // closed while it was being made: now the game has its cab back
}
