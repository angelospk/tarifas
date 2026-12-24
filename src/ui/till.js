// Paying on a page of ours, over whatever is open: the menu, the queue or the street. The form on it is Stripe's, and only Stripe sees what is typed into it.
// Whatever keeps it from coming up, Stripe's own page is there in its place, as it always was. Only downloaded when somebody pays.
import { esc } from './bits.js';
import { fetchPass, go, leave, start, till as until } from './pay.js';
import { TOUCH, Touch } from './touch.js';

const FROM = 'https://js.stripe.com/endive/stripe.js'; // it has to come from there
const SLOW = 12e3, UP = 160; // milliseconds without a form, and we say what else there is. Pixels: as high as that it is one
const AGAIN = [0, 1500, 3000, 6000]; // milliseconds before each time we ask for what they have paid for

const LOOKS = `
.sheet.till { --edge: min(100vw, 600px); background: #fffdf4; color: var(--ink); clip-path: polygon(0 0, var(--edge) 0, var(--edge) 100%, 0 100%); }
.touch .sheet.till { --edge: 100vw; }
.sheet.till > :not(.back) { width: var(--edge); }
.sheet.till .page { --out: var(--in); padding-bottom: max(26px, env(safe-area-inset-bottom)); }
.sheet.till h2 { max-width: 560px; color: var(--red); }
.sheet.till .page > * { max-width: 560px; margin-inline: auto; }
.sheet.till .form { margin-top: 16px; }
.sheet.till .form iframe { display: block; }
.sheet.till .page > [role=status]:empty { display: none; }
.sheet.till .page > .else { margin-top: 18px; font-size: 13.5px; }
.till .else button { padding: 8px 0; border: 0; background: none; color: inherit; font: 700 13.5px var(--text); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.till .code { display: grid; gap: 2px; margin-top: 20px; padding: 14px 18px 15px; background: var(--cab); font-size: 14px; font-weight: 600; }
.till .code strong { font-size: 30px; line-height: 1.1; font-weight: 900; letter-spacing: .01em; user-select: text; -webkit-user-select: text; }
.till .on { display: block; width: 100%; min-height: 60px; margin-top: 22px; border: 0; background: var(--ink); color: var(--cab); font: 900 22px var(--text); letter-spacing: -.02em; cursor: pointer; }
.till .on:hover { background: var(--red); color: #fff; }
`;
let looks, script;

const stripe = () => (script ??= new Promise((ok, no) => {
  const e = Object.assign(document.createElement('script'), { src: FROM, onload: () => (window.Stripe ? ok(window.Stripe) : no(new Error('empty'))), onerror: () => (e.remove(), no(new Error('blocked'))) });
  document.head.append(e);
}).catch((e) => ((script = null), Promise.reject(e))));

/** what: as in pay.js. from: the button it grows out of. on: what the button says that leads back, and then(can) what it does.
    note(is, more): writes down how far they have come. paid(): the pass is in this browser, and gets what the server says of it now. late(): the same, but the page was closed by then.
    Resolves when it is over: to nothing, or to why nobody can pay. */
export async function till(what, from, sheets, { on = 'Εντάξει', then, note, paid, late }) {
  const [at, Stripe] = await Promise.all([start(what, true), stripe().catch((e) => note('blocked', { why: e.message }))]);
  if (at.wrong) return at.wrong;
  if (at.url) return note('away'), go(at.url), new Promise(() => {});
  if (!Stripe) return leave(what);

  looks ??= document.head.appendChild(Object.assign(document.createElement('style'), { textContent: LOOKS }));
  const e = sheets.show('till', from, '<div class="page"><h2>Πληρωμή</h2><p role="status">Ανοίγει…</p><div class="form"></div><p class="else">Δεν ανοίγει, ή κάτι δεν πάει καλά; <button>Πληρώστε στη σελίδα της Stripe</button></p></div>');
  const [page, form, says, other] = ['.page', '.form', '[role=status]', '.else button'].map((s) => e.querySelector(s)), began = performance.now(), secs = () => Math.round((performance.now() - began) / 100) / 10;
  const wide = TOUCH && !!document.fullscreenElement; // the keyboard and the bank's own page need the phone as it is
  if (wide) document.exitFullscreen().catch(() => {});
  let form_, up = false, done = false, open = true;
  note('open');
  const drop = () => (form_?.destroy(), (form_ = null));
  const slow = setTimeout(() => (note('slow'), (says.textContent = 'Αργεί να ανοίξει. Μπορείτε να πληρώσετε και στη σελίδα της Stripe.')), SLOW);
  const tall = new ResizeObserver(() => {
    if (up || form.offsetHeight < UP) return;
    up = true;
    clearTimeout(slow), tall.disconnect();
    says.textContent = '';
    note('ready', { secs: secs() });
  });
  tall.observe(form);
  const away = async () => {
    note('away', { ready: up });
    other.disabled = true;
    says.textContent = 'Ανοίγει η σελίδα της Stripe…';
    says.textContent = await leave(what);
    other.disabled = false;
  };
  other.onclick = away;

  /** Stripe has the money: now the pass. */
  const complete = async () => {
    if (done) return;
    done = true;
    note('paid', { secs: secs() });
    clearTimeout(slow), tall.disconnect(), drop();
    page.innerHTML = '<h2>Πληρώθηκε.</h2><p role="status">Μια στιγμή, βγαίνει το πάσο σας…</p>';
    let got;
    for (const wait of AGAIN) {
      await new Promise((ok) => setTimeout(ok, wait));
      if (!/^(wait|failed)$/.test((got = await fetchPass(at.id)).is)) break;
    }
    const can = got.is === 'ok' && (await paid()), { until: end, code } = (can && can.paid) || {};
    note('pass', { is: got.is });
    if (!open) return can && late?.(can);
    page.innerHTML = `<h2>Πληρώθηκε.</h2><p role="status">${can ? `Το πάσο είναι δικό σας${end ? `, ως ${until(end)}` : ''}.` : esc(got.says)}</p>
      ${code ? `<div class="code"><span>Κωδικός για άλλη συσκευή</span><strong>${esc(code)}</strong></div>` : ''}<button class="on">${esc(can ? on : 'Πίσω')}</button>`;
    page.querySelector('.on').onclick = () => (sheets.back(), can && then?.(can));
  };

  return new Promise((over) => {
    sheets.gone = async () => {
      open = false;
      clearTimeout(slow), tall.disconnect(), drop();
      if (wide) void Touch.wide();
      over('');
      if (done) return;
      note('closed', { ready: up, secs: secs() });
      if (up && (await fetchPass(at.id)).is === 'ok') late?.(await paid()); // paid, and the word of it got lost
    };
    Promise.resolve(Stripe(at.key).createEmbeddedCheckoutPage({ fetchClientSecret: async () => at.secret, onComplete: complete })).then((f) => {
      form_ = f;
      open ? f.mount(form) : drop();
    }).catch((err) => (note('failed', { why: String(err?.message || err).slice(0, 200) }), open && away()));
  });
}
