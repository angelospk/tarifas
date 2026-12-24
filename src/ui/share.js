// Something to send to a friend: the receipt of a ride, as a link with a picture of its own (app/(text)/r), or a card with what stands in front of the cab. Only downloaded when somebody asks for one.
import { TOUCH } from './touch.js';
import { el, esc } from './bits.js';
import { cardOf } from './card.js';

const LOOKS = `
.send { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; padding: 20px; background: rgba(10,12,18,.72); pointer-events: auto; cursor: pointer; animation: show .2s; }
@keyframes show { from { opacity: 0; } }
.send > div { --text: Commissioner, "Avenir Next", "Helvetica Neue", Arial, sans-serif; position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 270px; gap: 24px; width: min(940px, 100%); max-height: 100%; overflow-y: auto; padding: 22px; background: #fffdf4; color: var(--ink); font-family: var(--text); cursor: default; box-shadow: 0 24px 80px rgba(0,0,0,.55); }
.send figure { display: grid; place-items: center; align-self: center; margin: 0; aspect-ratio: var(--shape); background: #ece6d3; font-size: 14px; font-weight: 600; }
.send figure > * { grid-area: 1 / 1; }
.send img { display: block; width: 100%; -webkit-touch-callout: default; user-select: auto; -webkit-user-select: auto; pointer-events: auto; }
.send h2 { margin: 0 34px 6px 0; font: 900 27px/1.08 var(--text); letter-spacing: -.02em; }
.send p { margin: 0; font-size: 14px; line-height: 1.42; font-weight: 500; text-wrap: pretty; }
.send .do { display: grid; align-content: start; gap: 9px; }
.send .do p { margin-bottom: 8px; }
.send .do button { min-height: 46px; padding: 10px 16px; border: 0; box-shadow: inset 0 0 0 2px var(--ink); background: none; color: inherit; font: 700 16px/1.2 var(--text); text-align: left; cursor: pointer; }
.send .do button:first-of-type { background: var(--ink); color: var(--cab); font-weight: 900; font-size: 19px; min-height: 56px; }
.send .do button:hover:not(:disabled) { background: #d8301a; color: #fff; box-shadow: none; }
.send .do button:disabled { opacity: .45; cursor: default; }
.send > div:focus { outline: none; }
.send button:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.send .shut { position: absolute; right: 6px; top: 5px; z-index: 1; width: 44px; height: 44px; border: 0; background: none; color: inherit; font: 400 27px/1 var(--text); cursor: pointer; }
@media (max-width: 720px) and (min-height: 521px) { .send > div { grid-template-columns: 1fr; gap: 16px; padding: 50px 16px 16px; } }
@media (max-height: 520px) { .send { padding: 8px; } .send > div { grid-template-columns: minmax(0, 1fr) 236px; gap: 16px; padding: 12px; } .send h2 { font-size: 21px; } .send p { font-size: 12.5px; } .send .do { gap: 7px; } .send .do p { margin-bottom: 3px; } .send .do button { min-height: 42px; font-size: 14.5px; } .send .do button:first-of-type { min-height: 48px; font-size: 17px; } }
@media (prefers-reduced-motion: reduce) { .send { animation: none; } }
`;
let looks;

/** The page over the street. While it is open the cab drives itself nowhere: whoever steps on the gas has seen enough of it. todo: [label, what it does, how it is counted], the first one is the one that is meant. */
function lay(hud, { head, says, alt, shape, todo }, note) {
  looks ??= document.head.appendChild(Object.assign(document.createElement('style'), { textContent: LOOKS }));
  const e = el('div', 'send', `<div role="dialog" tabindex="-1" aria-modal="true" aria-label="${esc(head)}"><button class="shut" aria-label="Κλείσιμο">×</button><figure style="--shape:${shape}"><span>Τυπώνεται…</span></figure><div class="do"><h2>${esc(head)}</h2><p>${esc(says)}</p></div></div>`);
  const figure = e.querySelector('figure'), box = e.querySelector('.do'), card = {
    rested: false,
    close() {
      if (hud.card !== card) return;
      hud.card = null;
      e.remove();
      card.onClose?.();
    },
    /** What was held down when it opened does not count. */
    free(driving) {
      if (!driving) card.rested = true;
      else if (card.rested) card.close();
    },
    show(src) {
      return new Promise((ok, no) => {
        const i = Object.assign(new Image(), { alt, onload: () => (figure.replaceChildren(i), ok()), onerror: () => no(new Error('no picture')) });
        i.src = src;
      });
    },
    ready: () => buttons.forEach((b) => (b.disabled = false)),
    fail: (why) => (figure.firstChild.textContent = why),
  };
  const buttons = todo.map(([label, act, id]) => {
    const b = el('button', '', esc(label));
    b.disabled = true;
    b.onclick = async () => {
      note('sent', id);
      const done = await act().catch((err) => (err.name === 'AbortError' ? '' : 'Δεν έγινε. Δοκιμάστε αλλιώς.')); // closed the phone's own list
      if (!done) return;
      b.textContent = done;
      setTimeout(() => (b.textContent = label), 2500);
    };
    box.append(b);
    return b;
  });
  e.onclick = (ev) => ev.target === e && card.close();
  e.querySelector('.shut').onclick = card.close;
  hud.root.append((hud.card = card).e = e);
  e.firstChild.focus({ preventScroll: true });
  return card;
}

const copy = (text) => navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);
function save(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
const sends = (file) => TOUCH && !!navigator.canShare?.({ files: [file] });
const get = (url) => fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status))));

/** Where a receipt can be seen from now on. The ride may be on its way to the server still. */
async function address(ride, line) {
  for (const pause of [0, 700, 2000]) {
    await new Promise((ok) => setTimeout(ok, pause));
    const { code } = await fetch('play/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ride, line }) }).then((r) => r.json()).catch(() => ({}));
    if (code) return code;
  }
  throw new Error('no address');
}
/** slip: { ride, line }. note(what, more) writes it down. */
export async function receipt(hud, { ride, line }, note) {
  const text = 'Η απόδειξη από την τελευταία μου κούρσα.', name = 'tarifas-apodeixi.png';
  let link, wide, tall;
  const copied = async () => ((await copy(link)) ? 'Αντιγράφηκε' : (prompt('Ο σύνδεσμος:', link), ''));
  const story = async () => void (await navigator.share({ files: [tall] }));
  const card = lay(hud, {
    head: 'Στείλτε την απόδειξη', says: 'Όποιος έχει τον σύνδεσμο βλέπει αυτή την εικόνα και τίποτε άλλο.', alt: 'Η απόδειξη της κούρσας', shape: '1200 / 630',
    todo: TOUCH
      ? [[navigator.share ? 'Στείλτε την' : 'Αντιγραφή συνδέσμου', () => (navigator.share ? navigator.share({ text, url: link }).then(() => '') : copied()), navigator.share ? 'share' : 'link'], ...(sends(new File([], name, { type: 'image/png' })) ? [['Εικόνα για story', story, 'story']] : [])]
      : [['Αντιγραφή συνδέσμου', copied, 'link'], ['Ανάρτηση στο X', async () => void open(`https://x.com/intent/post?${new URLSearchParams({ text, url: link })}`, '_blank', 'noopener'), 'x'], ['Κατεβάστε την εικόνα', async () => (save(wide, name), 'Κατέβηκε'), 'picture']],
  }, note);
  try {
    const code = await address(ride, line);
    link = `${location.origin}/r/${code}`;
    wide = await get(`/r/${code}/picture`);
    const src = URL.createObjectURL(wide);
    card.onClose = () => URL.revokeObjectURL(src);
    await card.show(src);
    if (TOUCH && navigator.share) tall = new File([await get(`/r/${code}/picture?tall`)], name, { type: 'image/png' }); // before anybody asks: afterwards it would be too late for the phone, which wants it in the same moment as the tap
    card.ready();
  } catch (e) {
    console.warn('[share]', e.message);
    card.fail('Ο εκτυπωτής μάσησε το χαρτί. Δοκιμάστε στην επόμενη κούρσα.');
  }
}

/** street: the picture, on a canvas. at: { place, date, hour } for what is written on it. */
export async function postcard(hud, street, at, note) {
  const name = 'tarifas-karta.jpg', c = await cardOf(street, at), blob = (type) => new Promise((ok) => c.toBlob(ok, type, 0.9));
  let file;
  const text = `Χαιρετίσματα από ${at.place}. https://www.tarifas.cab`;
  const keep = ['Κατεβάστε την', async () => (save(file, name), 'Κατέβηκε'), 'picture'];
  const card = lay(hud, {
    head: 'Κάρτα από την Αθήνα', says: TOUCH ? 'Στείλτε την σε όποιον δεν πιστεύει ότι δουλεύετε.' : 'Για όποιον δεν πιστεύει ότι δουλεύετε. Με επικόλληση μπαίνει σε μήνυμα ή ανάρτηση.', alt: `Κάρτα: χαιρετίσματα από ${at.place}`, shape: `${c.width} / ${c.height}`,
    todo: sends(new File([], name, { type: 'image/jpeg' })) ? [['Στείλτε την', async () => void (await navigator.share({ files: [file], text })), 'share']]
      : [...(!TOUCH && globalThis.ClipboardItem && navigator.clipboard?.write ? [['Αντιγραφή εικόνας', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob('image/png') })]).then(() => 'Αντιγράφηκε'), 'copy']] : []), keep],
  }, note);
  file = new File([await blob('image/jpeg')], name, { type: 'image/jpeg' });
  const src = URL.createObjectURL(file);
  card.onClose = () => URL.revokeObjectURL(src);
  await card.show(src);
  card.ready();
}
