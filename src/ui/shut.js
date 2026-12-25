// X and Instagram show pages in a browser of their own. On 24 and 25 Dec 2026 a fifth of the new players in the one of X got their first fare paid,
// and half of all others. So the owner wants both closed: whoever comes from there is asked to go on in the phone's own browser. Nothing of the game loads for this page.
import { el } from './bits.js';
import { APP, outside } from './where.js';

const IN = { Twitter: 'στο X', Instagram: 'στο Instagram' };
/** Counted, and nothing else: no visit is written down for a page that is no game. pressed: open or copy. */
const tell = (pressed) => void fetch('play/shut', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ app: APP, pressed }) }).catch(() => {});

const TRIED = new URLSearchParams(location.search).has('browser'); // the address to try this page at shows it to everybody
/** Who has something in here that would not come along: fares that they have earned, or a payment that they are just coming back from. */
function stays() {
  try {
    return new URLSearchParams(location.search).has('pay') || JSON.parse(localStorage.getItem('tarifas'))?.done > 0;
  } catch {
    return false;
  }
}
let once;
/** Shows the page. True if it stays there, false if this one may play in here after all. */
export const shut = () => (once ??= close());
async function close() {
  if (!TRIED && stays()) return false;
  const { plain, to, name } = outside(APP), root = document.getElementById('ui');
  const page = el('div', 'menu shut', `
    <div class="panel">
      <div class="about"><h1 aria-label="Ταρίφας"><span>ΤΑΡΙ</span><span>ΦΑΣ</span></h1>
      <p class="lead">Μέσα ${IN[APP]} δεν περνάει ταξί. Ανοίξτε το παιχνίδι στον browser του κινητού σας.</p></div>
      <div class="set"><button class="chrome">Άνοιγμα ${name}</button>
      <p class="need">Δεν άνοιξε; Βρείτε το «Άνοιγμα στον browser» στο μενού της εφαρμογής, ή <button class="copy">αντιγράψτε τη διεύθυνση</button>.</p></div>
    </div>`);
  root.replaceChildren(page);
  page.querySelector('.chrome').onclick = () => (tell('open'), (location.href = to));
  page.querySelector('.copy').onclick = async ({ target }) => {
    tell('copy');
    target.textContent = (await navigator.clipboard?.writeText(plain).then(() => true, () => false)) ? 'η διεύθυνση αντιγράφηκε' : 'γράψτε tarifas.cab στον browser σας';
  };
  // a pass is a cookie, and that stays in here as well
  const can = !TRIED && await fetch('talk/status').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (can?.think) return page.remove(), false;
  tell();
  return true;
}
