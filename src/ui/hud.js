import { dots } from './cabs.js';
import { codeForm } from './code.js';
import { DRUMS, show } from './drums.js';
import { restarted } from '../level.js';
import { TICKET, finer } from './finer.js';
import { euros, pay, till } from './pay.js';
import { hold } from './touch.js';
import { CHROME, DEAF, beforehand } from './where.js';

const el = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const bare = (to) => to.replace(/^(στ[ηο]ν?|στους|στις|στα) /, ''); // a place without its article
const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';

const BROKEN = {
  much: 'Η συσκευή σας δεν τα βγάζει πέρα με τα γραφικά. Κλείστε άλλες καρτέλες και εφαρμογές και ξαναδοκιμάστε, ή παίξτε από υπολογιστή.',
  flat: 'Ο browser σας δεν δείχνει τρισδιάστατα γραφικά. Ανοίξτε την «επιτάχυνση υλικού» (hardware acceleration) στις ρυθμίσεις του και ξαναδοκιμάστε, ή παίξτε από άλλον browser.',
  net: 'Η πόλη δεν φορτώνει. Δείτε αν έχετε σύνδεση και ξαναδοκιμάστε.',
};
const KEYS = [['W A S D', 'Οδήγηση'], ['Κλικ', 'Κοιτάτε γύρω'], ['Space', 'Μιλάτε'], ['T', 'Βέλος, με μισή κούρσα'], ['R', 'Ξανά η διεύθυνση'], ['M', 'Χάρτης'], ['N', 'Ραδιόφωνο, άλλος σταθμός'], ['F', 'Τσιγάρο, και το πετάτε'], ['K', 'Με ή χωρίς φωνές'], ['H', 'Κόρνα'], ['Q E', 'Ματιά στο πλάι'], ['Shift', 'Χειρόφρενο'], ['?', 'Αυτή η λίστα']];
/** Whose game it is, at the foot of the menu. */
const MAIL = 'christos.porios@gmail.com', TWITTER = 'christosporios';
const keyList = () => KEYS.map(([a, b]) => `<span${a === 'Space' ? ' class="with-talk"' : ''}><kbd>${a}</kbd>${b}</span>`).join('');

/** What is wrong with a key, and what to do about it. */
function wrongKey({ error, why }) {
  const name = { anthropic: 'της Anthropic', eleven: 'της ElevenLabs' }[error];
  if (!name) return error === 'enough' ? 'Πολλές δοκιμές για σήμερα. Ξαναδοκιμάστε αύριο.' : 'Δεν μπορέσαμε να τα δοκιμάσουμε. Ξαναπροσπαθήστε σε λίγο.';
  if (why === 'credit') return `Ο λογαριασμός ${name} δεν έχει credits.`;
  if (why === 'plan') return `Η συνδρομή ${name} δεν επιτρέπει τις φωνές των πελατών.`;
  return `Το κλειδί ${name} δεν δουλεύει. Δείτε αν το αντιγράψατε ολόκληρο${error === 'eleven' ? ' και αν επιτρέπει Text to Speech και Speech to Text' : ''}.`;
}

const LOADS = (was) => (was ? 'Φορτώνει' : 'Φορτώνει η Αθήνα'); // next to the button for a new game there is less room

export class Hud {
  constructor(root) {
    this.root = root;
    this.heard = new Promise((ok) => (this.hears = ok)); // the menu is up long before the game listens to it (main.js)
    root.innerHTML = '';
    this.sub = el('div', 'sub');
    this.pr = el('div', 'prompt');
    this.st = el('div', 'stats');
    this.rc = el('div', 'receipt');
    this.kb = el('div', 'keys', '<button class="help" aria-expanded="false"><kbd>?</kbd>Πλήκτρα</button><div class="hint"></div>');
    this.hint = this.kb.lastChild;
    this.hp = el('div', 'allkeys', keyList());
    this.kb.firstChild.onclick = () => (this.kb.firstChild.blur(), this.help());
    this.hp.onclick = () => this.help(false);
    this.credit = el('div', 'credit', 'Χάρτης © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>');
    this.jb = el('div', 'job'); // the passenger's note: where to, and the button for the lost
    this.ar = el('div', 'arrow', '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 5 93 51H67V95H33V51H7Z"/></svg>');
    this.note = el('button', 'note');
    this.new = el('button', 'new', '<kbd>T</kbd><span><b>Βέλος ως εκεί</b><i>μισή κούρσα</i></span>');
    this.ch = el('div', 'choices');
    this.plate = el('div', 'plate');
    this.fl = el('div', 'flag', '<i>Ταξί!</i>');
    this.step = el('div', 'first');
    this.new.onclick = () => (this.new.blur(), this.onArrow?.());
    this.tk = el('div', 'talkbar', '<button class="hold"><kbd></kbd><b></b><em aria-label="Τι αξίζει η κουβέντα ως τώρα"></em></button><button class="off" hidden>Οι φωνές είναι κλειστές. <u>Ανοίξτε τες</u></button>');
    this.tk.lastChild.onclick = () => (this.tk.lastChild.blur(), this.onVoices?.());
    this.ad = el('div', 'advice');
    root.append(this.fl, this.tk, this.ad, this.sub, this.pr, this.st, this.rc, this.kb, this.hp, this.credit, this.jb, this.ar, this.ch, this.plate, this.step);
    this.jb.append(this.note, this.new);
  }
  subtitle(text, who, secs) {
    this.sub.dataset.who = who || '';
    this.sub.textContent = text;
    this.sub.classList.add('on');
    clearTimeout(this.subT);
    this.subT = setTimeout(() => this.sub.classList.remove('on'), secs ? secs * 1000 : 3200 + text.length * 55);
  }
  // ---- talking
  /** Nobody answers the passengers: whatever has to do with talking to them is gone from the page, .with-talk and .no-talk in style.css. */
  plain(on) {
    this.root.classList.toggle('plain', on);
  }
  /** What the talk key does now. key: Space, or Tap on a phone. */
  mic(state, key, loud = 0) {
    this.tk.classList.toggle('on', !!state);
    if (!state) return (this.micOn = null);
    if (state === 'listening') this.tk.style.setProperty('--loud', loud.toFixed(2));
    if (this.micOn === state + key) return;
    this.micOn = state + key;
    this.tk.dataset.state = state;
    const tap = key === 'Tap', new_ = !this.spoken; // spelled out until it has been done once
    this.spoken ||= state === 'answering';
    const say = { quiet: 'Δώστε μικρόφωνο', listening: new_ ? (tap ? 'Σας ακούει, πατήστε στο τέλος' : 'Σας ακούει, αφήστε το στο τέλος') : 'Σας ακούει', thinking: '…' }[state] || (!new_ || tap ? 'Μιλήστε' : 'Κρατήστε και μιλήστε');
    this.tk.querySelector('kbd').textContent = key;
    this.tk.querySelector('.hold b').textContent = say;
  }
  /** While the voices are off it says so for as long as there is somebody to talk to. */
  voices(on) {
    this.tk.querySelector('.off').hidden = on;
  }
  /** How many times the fare the conversation is worth so far. */
  thirst(times) {
    const e = this.tk.querySelector('em');
    e.textContent = times ? `×${times.toFixed(1).replace('.', ',')}` : '';
    e.classList.toggle('top', times >= 2.5);
  }
  /** A word from an older driver. go: a way to begin. */
  advice(line, go) {
    clearTimeout(this.adT);
    this.ad.classList.toggle('on', !!(line || go));
    if (!line && !go) return;
    this.ad.innerHTML = `${line ? `<b>${esc(line[0])}</b>` : ''}${go ? `<p>«${esc(go[0])}»</p>` : ''}`;
    this.adT = setTimeout(() => this.ad.classList.remove('on'), go ? 16000 : 9000);
  }
  /** For the menu: whether anybody can talk now, why not and for how long, and with whose keys. cents: what it costs to be in at once. fine: the dearer pass, if they can have it (finer.js). paid: { until, code, link, free, and of the dearer one fine (until when) and name }. told: what went wrong with a payment or a code.
      apart: only those with a pass, a friend's link or keys of their own talk. The others drive for nothing, and the menu offers them the rest. */
  talks({ think, full, own, friend, stale, opens, wait, cents, fine, paid, told, air, apart }) {
    const m = this.root.querySelector('.menu'), plain = !!apart && !think;
    this.plain(plain);
    if (!m) return;
    m.classList.add('told');
    this.says(plain, !!paid);
    this.onAir?.(air, m);
    clearInterval(this.waitT);
    m.classList.toggle('mute', !think && !full && !plain);
    m.classList.toggle('shut', !!full);
    m.classList.toggle('mine', !!own);
    m.classList.toggle('sale', !!cents && !DEAF);
    m.classList.toggle('two', !!fine && !!cents && plain && !DEAF); // both passes are on offer
    m.classList.toggle('up', !!fine && !cents && !DEAF); // they have a plain pass, and can have the dearer one
    finer(m, !DEAF && fine, !!paid);
    if (cents) for (const e of m.querySelectorAll('.price')) e.textContent = euros(cents);
    m.querySelector('.stub').hidden = !paid?.code;
    m.querySelector('.stub b').textContent = paid?.code || '';
    m.querySelector('.code').hidden = !!paid || DEAF;
    this.pass = paid;
    let pal = '';
    if (paid?.name && paid.until - paid.fine > 60e3) pal = `Έχετε το ${paid.name} ως ${till(paid.fine)}, και παίζετε ως ${till(paid.until)}.`; // a plain one goes on after it
    else if (paid) pal = `${paid.name ? `Έχετε το ${paid.name}` : paid.free ? 'Ο κωδικός σας ισχύει' : 'Έχετε πληρώσει'}: παίζετε ως ${till(paid.until)}, ${think ? 'με κουβέντα και ' : ''}χωρίς ουρά.`;
    else if (told) pal = told;
    else if (friend && think) pal = apart ? 'Έχετε κλειδί φίλου: οι πελάτες σάς ακούν και απαντούν.' : 'Έχετε κλειδί φίλου: παίζετε και όταν είναι κλειστά.';
    else if (stale) pal = 'Το κλειδί του συνδέσμου δεν ισχύει πια.';
    m.querySelector('.pal').textContent = pal;
    m.querySelector('.own summary').textContent = own ? 'Παίζετε με δικά σας κλειδιά' : full ? 'Παίξτε τώρα, με δικά σας κλειδιά' : 'Δικά σας κλειδιά';
    if (full) this.shut(m, full, opens, wait);
  }
  /** Closed: why, until when, and a clock that counts down to it. wait: in seconds, by the server's clock, or null if nobody knows. */
  shut(m, full, opens, wait) {
    const [head, why] = m.querySelectorAll('.shutter h2, .shutter p'), clock = m.querySelector('.clock'), known = wait != null;
    clock.hidden = !known;
    if (!known) {
      head.textContent = full === 'dry' ? 'Κλείσαμε για λίγο' : 'Κλειστά προς το παρόν';
      why.textContent = full === 'dry' ? 'Τα credits μας για τις κουβέντες τελείωσαν. Δοκιμάστε ξανά αργότερα.' : 'Οι κουβέντες με τους πελάτες είναι κλειστές.';
      return;
    }
    const end = Date.now() + wait * 1000, hour = `στις ${opens > 12 ? opens - 12 : opens}`, part = opens > 12 ? 'το απόγευμα' : 'το πρωί';
    const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' });
    const time = (timeZone) => new Date(end).toLocaleTimeString('el', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }), here = time();
    why.textContent = {
      you: `Για σήμερα τα είπατε όλα. ${hour[0].toUpperCase() + hour.slice(1)} έχετε νέες κουβέντες.`,
    }[full] || `Κάθε μέρα ${hour} ανοίγουν δωρεάν κουβέντες, κοινές για όλους τους ταρίφες, μέχρι να τελειώσουν.`;
    if (here !== time('Europe/Athens')) why.textContent += ` Στη δική σας ώρα: ${here}.`;
    const tick = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      const says = left ? `Ανοίγει ξανά ${day(Date.now()) === day(end) ? 'σήμερα' : 'αύριο'} ${hour} ${part}` : 'Ανοίγουμε…';
      if (head.textContent !== says) head.textContent = says;
      show(clock, left);
      clock.setAttribute('aria-label', `Ανοίγει σε ${Math.floor(left / 3600)} ώρες και ${Math.floor((left / 60) % 60)} λεπτά`);
      if (left) return;
      clearInterval(this.waitT);
      setTimeout(open, Math.random() * 3000); // not everybody in the same instant
    };
    const open = async () => {
      if (!m.isConnected || !m.classList.contains('shut')) return; // with keys of their own they did not wait
      const can = await this.onOpen?.();
      if (can?.think || can?.full) this.talks(can);
      else setTimeout(open, 15_000); // no answer: the page stays as it is and asks again
    };
    this.waitT = setInterval(tick, 1000);
    clearInterval(this.earlyT);
    this.earlyT = setInterval(async () => { // it may open before its time
      if (!m.isConnected || !m.classList.contains('shut')) return clearInterval(this.earlyT);
      if (document.hidden || Date.now() > end - 90_000) return;
      const can = await this.onOpen?.();
      if (can?.think) this.talks(can);
      else this.onAir?.(can?.air, m);
    }, 60_000);
    tick();
  }
  /** The buttons for paying, and the code that one gets for it. */
  till(m) {
    for (const b of m.querySelectorAll('.pay')) b.onclick = async () => {
      b.disabled = true;
      const wrong = await pay(b.classList.contains('fine'));
      for (const e of m.querySelectorAll('.wrong')) e.textContent = wrong;
      if (wrong) b.disabled = false;
    };
    const c = m.querySelector('.stub button'), says = c.textContent;
    c.onclick = async () => {
      const ok = await navigator.clipboard?.writeText(this.pass.code).then(() => true, () => false);
      if (!ok) return void prompt('Ο κωδικός σας:', this.pass.code);
      c.textContent = 'Αντιγράφηκε';
      setTimeout(() => (c.textContent = says), 3000);
    };
    m.querySelector('.fast').after(codeForm(async (text) => {
      await this.heard;
      const wrong = await this.onCode(text);
      return wrong || void m.querySelector('.stub').scrollIntoView({ block: 'nearest' });
    }));
  }
  /** The form for the driver's own keys. */
  own(m) {
    const f = m.querySelector('.own form'), says = f.querySelector('[role=status]'), b = f.querySelector('.save');
    const send = async (keys, button) => {
      const was = button.textContent;
      button.disabled = true;
      button.textContent = keys ? 'Δοκιμάζονται…' : 'Βγαίνουν…';
      await this.heard;
      const wrong = await this.onKeys(keys);
      button.disabled = false;
      button.textContent = was;
      says.textContent = wrong ? wrongKey(wrong) : '';
      if (wrong) return f.elements[wrong.error]?.focus();
      f.reset();
      m.querySelector('.own').open = false;
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      send({ anthropic: f.anthropic.value.trim(), eleven: f.eleven.value.trim() }, b);
    };
    f.querySelector('.drop').onclick = (e) => send(null, e.currentTarget);
  }
  /** Where the passenger wants to go, on a sticky note, with the button for the lost. */
  job(dest, lost, free) {
    this.jb.classList.toggle('on', !!dest);
    if (!dest) return;
    this.note.innerHTML = `<b>${esc(bare(dest.el))}</b>`;
    this.new.hidden = !lost;
    this.new.querySelector('i').textContent = free ? 'δωρεάν στην πρώτη' : 'μισή κούρσα';
  }
  /** Points at the destination. angle: from straight ahead, to the right, or null for no arrow. */
  arrow(angle) {
    const on = angle !== null;
    if (on !== this.arOn) this.ar.classList.toggle('on', (this.arOn = on));
    if (on) this.ar.firstChild.style.rotate = `${angle.toFixed(3)}rad`;
  }
  /** Over somebody's head. x and y: where on the screen, from -1 to 1. At the edges it stays in view, to say which way to look. */
  flag(x, y) {
    const on = x !== null;
    if (on !== this.flOn) this.fl.classList.toggle('on', (this.flOn = on));
    if (!on) return;
    const k = Math.max(-0.94, Math.min(0.94, x)), j = Math.max(-0.2, Math.min(0.62, y));
    this.fl.style.transform = `translate(${((k + 1) * 50).toFixed(2)}vw, ${((1 - j) * 50).toFixed(2)}vh)`;
  }
  /** The step of the first shift that is on now, or null. ok: it has just been done. */
  first(step) {
    this.step.classList.toggle('on', !!step);
    if (!step) return;
    this.step.classList.toggle('ok', !!step.ok);
    this.step.innerHTML = `<b>${esc(step.title)}</b><p>${step.key ? `<kbd>${step.key}</kbd>` : ''}${esc(step.how)}</p><i>${step.n} από ${step.of}</i>`;
  }
  /** Two things the driver could answer. */
  choices(list) {
    this.ch.classList.toggle('on', !!list);
    if (!list) return;
    this.ch.innerHTML = '';
    list.forEach(([text], i) => {
      const b = el('button', '', `<kbd>${i + 1}</kbd><b>${esc(text)}</b>`);
      b.onclick = () => (b.blur(), this.onAnswer?.(i));
      this.ch.append(b);
    });
  }
  /** The blue street plate, shown when you turn into a street. */
  street(name) {
    if (name === this.on) return;
    this.on = name;
    this.plate.classList.toggle('on', !!name);
    if (!name) return;
    this.plate.innerHTML = `<b>${esc(name[0])}</b>`;
  }
  /** The year turns: the last ten seconds one after the other, 0 for the wish, null for nothing. */
  turn(n) {
    this.tn ??= this.root.appendChild(el('div', 'turn'));
    if (n !== null) (this.tn.textContent = n || 'Καλή χρονιά!'), this.tn.classList.toggle('wish', !n);
    this.tn.classList.toggle('on', n !== null);
  }
  toast(text, secs = 2.6) {
    this.to ??= this.root.appendChild(el('div', 'toast'));
    this.to.textContent = text;
    this.to.classList.add('on');
    clearTimeout(this.toT);
    this.toT = setTimeout(() => {
      this.to.classList.remove('on');
      this.toT = setTimeout(() => (this.to.textContent = ''), 600);
    }, secs * 1000);
  }
  /** Nobody has touched anything and others wait: secs until the licence is gone, or null. */
  warn(secs) {
    clearInterval(this.warnT);
    this.wn ??= this.root.appendChild(el('div', 'warn'));
    this.wn.classList.toggle('on', secs !== null);
    if (secs === null) return;
    const end = performance.now() + secs * 1000, tick = () => (this.wn.innerHTML = `<b>Είστε εκεί;</b> Περιμένει κόσμος. Αν δεν αγγίξετε κάτι, σε ${Math.max(0, Math.round((end - performance.now()) / 1000))}″ η άδεια περνάει στον επόμενο.`);
    this.warnT = setInterval(tick, 500);
    tick();
  }
  /** The line to the city is cut: one drives on, alone. */
  cut(on) {
    if (!on && !this.lone) return;
    this.lone = on;
    this.toast(on ? 'Χάθηκαν οι άλλοι οδηγοί. Ξανασυνδεόμαστε…' : 'Οι άλλοι οδηγοί είναι ξανά εδώ.', on ? 6 : 2.6);
  }
  prompt(t) {
    if (t === this.last) return;
    this.last = t;
    if (t) this.pr.innerHTML = `<b>${esc(t)}</b>`;
    this.pr.classList.toggle('on', !!t);
  }
  stats(f) {
    this.st.innerHTML = `<b>${euro(f.money)}</b><span>★ ${f.rating.toFixed(1).replace('.', ',')}</span>`;
  }
  /** The first keys to know. The one for the whole list stays on screen. */
  keys() {
    if (!document.body.classList.contains('touch')) this.say(KEYS.slice(0, 2), 9);
  }
  /** Something worth knowing, under the key for the list. */
  tip(key, text) {
    this.say([[key, text]], 9);
  }
  say(rows, secs) {
    this.hint.innerHTML = rows.map(([a, b]) => `<span>${a ? `<kbd>${a}</kbd>` : ''}${b}</span>`).join('');
    this.hint.classList.add('on');
    clearTimeout(this.hintT);
    this.hintT = setTimeout(() => this.hint.classList.remove('on'), secs * 1000);
  }
  /** Every key, over the road, until the same key or Esc. */
  help(on = !this.hp.classList.contains('on')) {
    const m = this.root.querySelector('.menu:not(.off) details');
    if (m) return void (m.open = on === false ? false : !m.open);
    this.hp.classList.toggle('on', on);
    this.kb.firstChild.setAttribute('aria-expanded', on);
  }
  /** Something else is there to be read. */
  get busy() {
    return [this.hint, this.hp, this.ad, this.ch].some((e) => e.classList.contains('on')) || !!this.wr;
  }
  receipt(r) {
    this.rc.classList.toggle('on', !!r);
    if (!r) return;
    const row = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`;
    const { story } = r, x = (n) => '×' + n.toFixed(1).replace('.', ',');
    this.rc.innerHTML = `<h2>ΑΠΟΔΕΙΞΗ</h2><p>${esc(r.to)}</p><hr>
      ${row(r.tour ? 'Κούρσα, χωρίς τις βόλτες' : 'Κούρσα', euro(r.fare))}${r.tip ? row('Τιπ', euro(r.tip)) : ''}${story?.sum ? row(`Ιστορίες ${x(story.times)}`, euro(story.sum)) : ''}${r.cut ? row('Ρωτήσατε τον δρόμο', '−' + euro(r.cut)) : ''}${r.half ? row('Το βέλος', '−' + euro(r.half)) : ''}
      <div class="total"><span>ΣΥΝΟΛΟ</span><span>${euro(r.fare + r.tip + (story?.sum || 0) - r.cut - r.half)}</span></div>
      <p class="stars" aria-label="${r.stars} στα 5">${'★'.repeat(Math.floor(r.stars))}${r.stars % 1 ? '½' : ''}</p>
      ${story?.el ? `<div class="tale"><b>«${esc(story.el)}»</b>${story.remark ? `<i>${esc(story.remark)}</i>` : ''}</div>` : ''}
      ${r.rank ? `<p class="rank"><b>${r.rank.el}</b><br>${r.rank.what}</p>` : ''}${!r.rank && r.next ? `<p class="next">${r.next.fares === 1 ? 'Μία καλή κούρσα' : `${r.next.fares} καλές κούρσες`} ακόμη για «${r.next.el}»</p>` : ''}`;
  }

  /** The last shift in the menu: what was earned, and where it stopped. */
  old({ money, stars, rank, spot }) {
    const mean = stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : 5, { ride } = spot || {};
    const where = spot?.street ? `${spot.street}.` : '';
    const rider = ride ? ` Μέσα περιμένει ${ride.p.woman ? 'μια πελάτισσα' : 'ένας πελάτης'} για ${bare(ride.dest.el)}.` : '';
    return `<div class="old"><p><b>Η βάρδια σας</b><strong>${euro(money)}</strong><span>★ ${mean.toFixed(1).replace('.', ',')}</span><span>${esc(rank)}</span></p>
      ${where || rider ? `<p>${esc((where + rider).trim())}</p>` : ''}
      <p class="wipe">Ξεκινάτε από την αρχή. Η παλιά βάρδια σβήνεται μόλις πατήσετε το κουμπί.</p></div>`;
  }
  /** was: the shift to go back to, or null. start(again). */
  menu(start, was) {
    const m = el('div', 'menu', `
      <div class="panel">
        <div class="about"><h1 aria-label="Ταρίφας"><span>ΤΑΡΙ</span><span>ΦΑΣ</span></h1>
        <p class="lead">Οδηγείτε ταξί στην αληθινή Αθήνα, χωρίς GPS. <span class="with-talk">Οι πελάτες διψάνε για τη γνώση σας: όσο πιο τρελή η ιστορία, τόσο μεγαλύτερο το τιπ.</span><span class="no-talk">Τα άλλα ταξί τα οδηγούν παίκτες.</span></p>
        <ul class="tales with-talk"><li><q>Δεν ξέρω, δεν ασχολούμαι.</q><b>×0</b></li><li><q>Χθες ένας μουστακαλής μού έπιασε το μπούτι!</q><b>×3</b></li></ul></div>
        <div class="set">
        <p class="pal" role="status"></p>
        <div class="stub" hidden><span>Κωδικός για άλλη συσκευή</span><b></b><button>Αντιγραφή</button></div>
        <section class="shutter"><div role="status"><h2></h2><p></p></div><div class="clock" role="timer">${DRUMS}</div>
          <div class="now"><button class="pay">Παίξτε τώρα, με <span class="price"></span></button><p>Μπαίνετε αμέσως και παίζετε όσο θέλετε, για 24 ώρες. <a href="/oroi" target="_blank">Όροι</a></p>${TICKET}<p class="wrong" role="status"></p></div></section>
        ${was ? this.old(was) : ''}
        ${DEAF ? `<a class="go with-talk" href="${esc(CHROME)}">Άνοιγμα στον Chrome</a>` : ''}
        <div class="begin"><button class="go start" disabled>${LOADS(was)}…</button>${was ? '<button class="other" disabled></button>' : ''}</div>
        <button class="other dumb" hidden disabled>Οδηγήστε χωρίς κουβέντα</button>
        <p class="need" role="status"></p>
        <p class="nokeys">Η κουβέντα είναι κλειστή προς το παρόν. Μπορείτε όμως να οδηγήσετε.</p>
        <section class="offer"><button class="pay ticket"><span><b>Οδηγήστε με κουβέντα</b><i><span>Μιλάτε στο μικρόφωνο και οι πελάτες απαντούν. </span>Όσο πιο τρελή η ιστορία, τόσο μεγαλύτερο το τιπ.</i></span><em><span class="price"></span><small>24 ώρες</small><small>χωρίς ουρά</small></em>
          <span class="tells"><span><q>Δεν ξέρω, δεν ασχολούμαι.</q><strong><span>τιπ </span>×0</strong></span><span><q>Ένας μουστακαλής μού έπιασε το μπούτι!</q><strong><span>τιπ </span>×3</strong></span></span></button>${TICKET}<p class="wrong" role="status"></p></section>
        <div class="more"><details class="how"><summary>Πώς παίζεται</summary>
          <p>Κάποιος σηκώνει το χέρι στο πεζοδρόμιο; Σταματήστε κοντά του και θα μπει.</p>
          <p class="with-talk"><span class="for-keys">Κρατήστε το <kbd>Space</kbd></span><span class="for-touch">Πατήστε «Μιλήστε»</span> και πείτε του μια ιστορία.</p>
          <p>Χαθήκατε; <span class="with-talk">Ρωτήστε τον πελάτη, ή πατήστε</span><span class="no-talk">Πατήστε</span> <span class="for-keys"><kbd>T</kbd></span><span class="for-touch">«Βέλος ως εκεί»</span> και ακολουθήστε το βέλος, με μισή κούρσα. Στην πρώτη είναι δωρεάν.</p>
          <p class="all for-keys">${keyList()}</p></details>
        <details class="fast with-talk"><summary>Χωρίς ουρά, με <span class="price"></span></summary>
          <p>Μπαίνετε αμέσως, όσοι κι αν περιμένουν. Η άδεια μένει δική σας και αν λείψετε, και οι κουβέντες σας δεν σταματούν όταν τελειώνουν οι δωρεάν της ημέρας. <a href="/oroi" target="_blank">Όροι</a></p>
          <button class="pay">Πληρωμή <span class="price"></span> για 24 ώρες</button>${TICKET}<p class="wrong" role="status"></p></details>
        <details class="own"><summary>Δικά σας κλειδιά</summary><form method="post" action="/talk/keys">
          <div class="enter"><p>Θέλει λογαριασμό με credits στην Anthropic και στην ElevenLabs. Πληρώνετε εκεί όσα λέτε: γύρω στο 1,5 σεντ η απάντηση, συν τη φωνή.</p>
          <label for="k-anthropic">Κλειδί Anthropic</label> <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">Πού το βρίσκω</a>
          <input id="k-anthropic" name="anthropic" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" required>
          <label for="k-eleven">Κλειδί ElevenLabs</label> <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noreferrer">Πού το βρίσκω</a>
          <input id="k-eleven" name="eleven" type="password" autocomplete="off" spellcheck="false" placeholder="sk_…" required>
          <button class="save">Αποθήκευση</button></div>
          <button type="button" class="drop">Βγάλτε τα κλειδιά μου</button>
          <p role="status"></p>
          <p class="small">Μένουν κρυπτογραφημένα στον browser σας για 30 μέρες. Εμείς δεν τα κρατάμε.</p></form></details></div>
        <p class="kept"><span class="with-talk">Όσα λέτε στους πελάτες γράφονται σε κείμενο και τα κρατάμε. </span><a href="/aporrito" target="_blank">Τι κρατάμε</a> <a class="no-talk" href="/oroi" target="_blank">Όροι</a></p>
        <p class="me"><a href="mailto:${MAIL}">${MAIL}</a> <a href="https://x.com/${TWITTER}" target="_blank" rel="me noopener">Twitter</a></p></div>
      </div>
      <figure class="others" hidden><figcaption></figcaption><div class="athens"></div></figure>`);
    this.root.append(m);
    this.others(m);
    this.own(m);
    this.till(m);
    const b = m.querySelector('.start'), need = m.querySelector('.need'), other = was && m.querySelector('.other'), dumb = m.querySelector('.dumb');
    if (DEAF) m.querySelector('.lead').after(need); // the first thing to know
    let again = !!was, go = '', free = false;
    const choose = () => {
      m.classList.toggle('again', again);
      go = again ? 'Συνέχεια' : free ? 'Οδηγήστε δωρεάν' : 'Ξεκινήστε τη βάρδια';
      if (other) other.textContent = again ? 'Νέο παιχνίδι' : 'Παλιά βάρδια';
    };
    choose();
    /** Whether they will talk decides what the button promises, and whether there is a word about the microphone. */
    this.says = (plain, paid) => {
      free = plain && !paid;
      choose();
      if (fit && !b.disabled) b.textContent = go;
      if (!need.classList.contains('no')) need.textContent = [restarted && 'Τα γραφικά ζορίστηκαν και ξαναφόρτωσαν πιο ελαφριά.', !plain && beforehand()].filter(Boolean).join(' ');
    };
    let fit = false; // there is a game to go to. Nobody leaves the menu before: they would sit in the dark, with buttons that work
    const off = () => {
      if (!fit) return;
      m.classList.add('off');
      setTimeout(() => m.remove(), 700);
      this.root.classList.add('playing');
      start(again);
    };
    b.onclick = async () => {
      b.disabled = true;
      if (other) other.disabled = true;
      b.textContent = this.root.classList.contains('plain') ? 'Μια στιγμή…' : 'Περιμένει το μικρόφωνο…';
      const why = await this.onAllow?.();
      if (why) {
        need.textContent = why;
        need.classList.add('no');
        dumb.hidden = false;
        b.disabled = false;
        if (other) other.disabled = false;
        b.textContent = go;
        return;
      }
      off();
    };
    dumb.onclick = () => (this.onQuiet?.(), off());
    if (other) other.onclick = () => {
      again = !again;
      choose();
      b.disabled = dumb.disabled = true;
      fit = false;
      this.progress(0);
      this.onAgain?.(again);
    };
    this.ready = () => {
      this.readyAt ??= Math.round(performance.now());
      if (other) other.disabled = false;
      b.disabled = dumb.disabled = false;
      fit = true;
      b.textContent = go;
      b.focus({ preventScroll: true });
    };
    this.progress = (p) => {
      if (!b.disabled) return;
      b.textContent = `${LOADS(was)}… ${Math.round(p * 100)}%`;
      b.style.setProperty('--done', `${Math.round(p * 100)}%`);
    };
  }
  /** The microphone gives no sound: a card with room for the bar that shows it. Null when it is over. shut: they close it themselves. */
  deaf(shut) {
    this.df?.remove();
    this.df = null;
    if (!shut) return;
    this.df = el('div', 'deaf', '<button aria-label="Κλείσιμο">×</button><b>Το μικρόφωνο δεν δίνει ήχο</b><div></div><p>Δείτε αν είναι κλειστό, στο ίδιο, στο πληκτρολόγιο ή στις ρυθμίσεις ήχου.</p>');
    this.df.firstChild.onclick = () => (shut(), this.deaf(null));
    document.pointerLockElement && document.exitPointerLock(); // the mouse is needed here
    this.root.append(this.df);
    return this.df.children[2];
  }
  /** The game cannot go on. why: too much for the machine, not even the lightest way, or no 3D graphics at all, or no city. */
  broken(why = 'much') {
    const b = el('div', 'broken', `<p>${BROKEN[why]}</p><button class="go">Ξανά</button>`);
    b.lastChild.onclick = () => location.reload();
    this.root.append(b);
  }
  /** Loading stands still. It may still get on, so this only says what may help. */
  slow(on) {
    const b = this.root.querySelector('.menu .start');
    if (!on || !b) return void this.held?.remove();
    b.parentElement.after((this.held ??= el('p', 'held', 'Κάτι κρατάει τη φόρτωση. Αν δεν προχωρήσει, κλείστε VPN και ad blocker για αυτή τη σελίδα ή δοκιμάστε από άλλο δίκτυο, και ξαναφορτώστε την.')));
  }
  /** Who else is driving, as long as the menu is there. The server keeps it to itself while they are only one or two. */
  async others(m) {
    if (!document.hidden) {
      const { n, cabs, now } = await fetch('live').then((r) => r.json()).catch(() => ({ n: 0, cabs: [] })), f = m.querySelector('.others');
      if (now) this.onTime?.(now);
      f.hidden = !n;
      f.firstChild.textContent = `Παίζουν τώρα ${n} ταρίφες`;
      f.lastChild.innerHTML = dots(cabs).map((d) => `<i style="left:${d.x}%;top:${d.y}%">${d.n > 1 ? d.n : ''}</i>`).join('');
    }
    setTimeout(() => m.isConnected && this.others(m), 30_000);
  }
}

/** A fold-out paper map. It shows where the others are, and the two ends of a ride. Where you are it says only once, when a shift begins.
    from: { x, z, el }, mark: { x, z, el } where the passenger goes, here: { x, z, h } you, as long as the first page is open. */
export class PaperMap {
  constructor(root, nav) {
    this.nav = nav;
    this.c = el('canvas', 'map');
    this.spot = el('div', 'spot', '<p></p><b></b><p></p><button>Πάμε</button>');
    this.spot.setAttribute('role', 'dialog');
    this.shut = el('button', 'fold', '✕ Κλείσιμο<kbd class="for-keys">M</kbd>');
    // at the touch: with another finger on the pedals phones never make a click of it
    for (const b of [this.spot.lastChild, this.shut]) b.onclick = b.onpointerdown = () => this.toggle(false);
    root.append(this.c, this.spot, this.shut);
    this.view = null;
    this.cabsAt = 0;
    const down = (this.fingers = new Map()); // or the mouse
    const grip = () => {
      const [a, b = a] = [...down.values()];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])];
    };
    this.c.addEventListener('pointerdown', (e) => (down.set(e.pointerId, [e.clientX, e.clientY]), hold(this.c, e)));
    this.c.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId)) return;
      const [x, y, far] = grip();
      down.set(e.pointerId, [e.clientX, e.clientY]);
      const [u, v, now] = grip(), { view } = this, box = this.c.getBoundingClientRect(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      // what was under the fingers stays under them
      const wx = view.x + (x - cx) / view.k, wz = view.z + (y - cy) / view.k;
      if (far > 20 && now > 20) view.k = Math.min(1.6, Math.max(0.07, (view.k * now) / far));
      view.x = wx - (u - cx) / view.k;
      view.z = wz - (v - cy) / view.k;
      this.moved();
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.c.addEventListener(n, (e) => down.delete(e.pointerId));
    this.c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.view.k = Math.min(1.6, Math.max(0.07, this.view.k * Math.exp(-e.deltaY * 0.0014)));
      this.moved();
    }, { passive: false });
  }
  toggle(on = !this.open) {
    this.open = on;
    this.rested = false; // see free
    this.fingers.clear();
    clearTimeout(this.later);
    this.c.classList.toggle('on', on);
    if (!on && this.here) (this.here = null), this.spot.classList.remove('on');
    if (!on) return;
    this.view ??= this.mark ? this.both() : { x: 250, z: -900, k: Math.min(innerWidth, innerHeight) / 6200 };
    this.draw();
    this.onOpen?.();
  }
  /** Whoever steps on the gas, or steers, has seen enough of the map. What was already held down when it opened does not count. */
  free(driving) {
    if (!driving) this.rested = true;
    else if (this.rested) this.toggle(false);
  }
  /** Dragged or resized. Drawing all the streets takes a phone a tenth of a second: until the fingers rest, the paper moves as it is. */
  moved() {
    if (this.asked) return;
    this.asked = requestAnimationFrame(() => {
      this.asked = 0;
      if (!this.open) return;
      clearTimeout(this.later);
      if (this.cost < 10) return this.draw();
      this.over();
      this.later = setTimeout(() => this.draw(), 140);
    });
  }
  /** The first thing of a shift: the map lies open and says where the cab stands. */
  begin(here, [head, place, more]) {
    this.here = here;
    if (!this.from) this.from = { ...here, el: 'Ξεκινήσατε εδώ' };
    const [a, b, c, go] = this.spot.children;
    (a.textContent = head), (b.textContent = place), (c.textContent = more);
    this.spot.classList.add('on');
    this.view = { x: here.x, z: here.z, k: Math.max(0.24, Math.min(innerWidth, innerHeight) / 2600) };
    this.toggle(true);
    go.focus({ preventScroll: true });
  }
  /** A ride: its two ends. The next time the map opens, both are on it. */
  ride(from, mark) {
    Object.assign(this, { from: from && { ...from, el: 'Αφετηρία' }, mark: mark && { ...mark, el: 'Προορισμός' } });
    if (mark) this.view = null;
    if (this.open) this.toggle(true);
  }
  both() {
    const { from: a, mark: b } = this, W = (this.c.clientWidth || innerWidth * 0.86) - 150, H = (this.c.clientHeight || innerHeight * 0.86) - 150;
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, k: Math.min(0.7, Math.max(0.07, Math.min(W / Math.abs(a.x - b.x || 1), H / Math.abs(a.z - b.z || 1)))) };
  }
  /** A word on the map that has to be read before the street names around it. */
  label(g, t, a, b, ink) {
    g.font = '800 15px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    const w = g.measureText(t).width + 18;
    g.fillStyle = ink;
    g.beginPath();
    g.roundRect(a - w / 2, b - 13, w, 26, 4);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(t, a, b + 1);
  }
  /** The other players' cabs, a few times a second while the map is open. */
  update(cabs) {
    const now = performance.now();
    if (!this.open || now - this.cabsAt < 300) return;
    this.cabsAt = now;
    this.cabs = cabs;
    if (this.turned !== this.nav.shut.turn) this.draw(); // a street has closed or opened meanwhile
    this.over();
  }
  over() {
    const g = this.c.getContext('2d'), { x, z, k } = this.view, W = this.c.width / this.pr, H = this.c.height / this.pr, { drawn } = this, by = k / drawn.k;
    if (x !== drawn.x || z !== drawn.z || k !== drawn.k) (g.fillStyle = '#efe6cf'), g.fillRect(0, 0, W, H);
    g.drawImage(this.paper, (drawn.x - x) * k + (W / 2) * (1 - by), (drawn.z - z) * k + (H / 2) * (1 - by), W * by, H * by);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 13px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    for (const c of this.cabs?.values() || []) {
      const a = (c.x - x) * k + W / 2, b = (c.z - z) * k + H / 2;
      g.fillStyle = '#ffc400';
      g.strokeStyle = '#16150f';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(a - 13, b - 10, 26, 20, 5);
      g.fill();
      g.stroke();
      g.fillStyle = '#16150f';
      g.fillText(c.licence, a, b + 1);
    }
  }
  draw() {
    const began = performance.now(), pr = (this.pr = Math.min(devicePixelRatio, 2)), W = this.c.clientWidth || innerWidth * 0.86, H = this.c.clientHeight || innerHeight * 0.86;
    this.c.width = W * pr;
    this.c.height = H * pr;
    const g = this.c.getContext('2d'), { x, z, k } = this.view;
    g.scale(pr, pr);
    g.fillStyle = '#efe6cf';
    g.fillRect(0, 0, W, H);
    const X = (a) => (a - x) * k + W / 2, Z = (b) => (b - z) * k + H / 2;
    g.beginPath();
    this.nav.boundary.forEach(([a, b], i) => (i ? g.lineTo(X(a), Z(b)) : g.moveTo(X(a), Z(b))));
    g.closePath();
    g.fillStyle = '#f7f1e1';
    g.fill();
    g.strokeStyle = '#b06a5a';
    g.setLineDash([9, 5]);
    g.lineWidth = 1.5;
    g.stroke();
    g.setLineDash([]);
    g.lineJoin = g.lineCap = 'round';
    const max = k > 0.55 ? 6 : k > 0.17 ? 5 : 4;
    const seen = (e) => e.pts.some(([a, b]) => X(a) > -80 && X(a) < W + 80 && Z(b) > -80 && Z(b) < H + 80);
    const list = this.nav.edges.filter((e) => e.cls < max && seen(e)).sort((a, b) => b.cls - a.cls);
    const width = (e) => Math.max([5.5, 5, 3.8, 2.8, 1.1, 0.8, 0.6][e.cls], e.hw * 2 * k * 0.8);
    for (const pass of [0, 1])
      for (const e of list) {
        if (!pass && e.cls > 3) continue;
        g.beginPath();
        e.pts.forEach(([a, b], i) => (i ? g.lineTo(X(a), Z(b)) : g.moveTo(X(a), Z(b))));
        g.lineWidth = width(e) + (pass ? 0 : 1.6);
        g.strokeStyle = pass ? ['#e2934a', '#eeb055', '#f5d27a', '#fffbe9', '#cfc4a8', '#d8cfb8', '#ddd5c0'][e.cls] : '#a58e63';
        g.stroke();
      }
    // closed streets, as they are on a real one: red and white, with the reason
    this.turned = this.nav.shut.turn;
    for (const o of this.nav.shut.on) for (const [ink, dash, more] of [['#b3261e', [], 3], ['#fff', [7, 9], 0]]) {
      g.beginPath();
      for (const { e, dir } of o.way) (dir > 0 ? e.pts : [...e.pts].reverse()).forEach(([a, b]) => g.lineTo(X(a), Z(b)));
      g.strokeStyle = ink;
      g.lineCap = 'butt';
      g.setLineDash(dash);
      g.lineWidth = Math.max(5, width(o.way[0].e)) + more;
      g.stroke();
      g.setLineDash([]);
    }
    // street names along their longest visible piece, important ones first
    const best = new Map();
    for (const e of list) if (e.name && (e.cls < 4 || k > 0.32)) {
      const b = best.get(e.name);
      if (!b || e.len > b.len) best.set(e.name, e);
    }
    const boxes = [];
    for (const { mid, title } of this.nav.shut.on) boxes.push([X(mid.x), Z(mid.z) - 24, title.length * 4.5]); // see below
    const free = (cx, cy, r) => boxes.every((b) => Math.hypot(b[0] - cx, b[1] - cy) > b[2] + r) && boxes.push([cx, cy, r]);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 13px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    for (const f of this.nav.places.famous) {
      const a = X(f[5] / 10), b = Z(f[6] / 10), t = f[0].replace(/^(στ[ηο]ν?|στους|στα) /, '').split(',')[0], w = g.measureText(t).width;
      if (a < 0 || a > W || b < 0 || b > H || !free(a, b, w * 0.42)) continue;
      g.fillStyle = '#a02c22';
      g.beginPath();
      g.arc(a, b, 3.4, 0, 7);
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#f7f1e1';
      g.strokeText(t, a, b - 11);
      g.fillText(t, a, b - 11);
    }
    g.font = '600 11.5px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    for (const e of [...best.values()].sort((a, b) => a.cls - b.cls || b.len - a.len)) {
      const [mx, mz, dx, dz] = this.nav.at(e, e.len / 2, 1), a = X(mx), b = Z(mz), t = this.nav.names[e.name][0], w = g.measureText(t).width;
      if (a < 10 || a > W - 10 || b < 10 || b > H - 10 || !free(a, b, w * 0.42)) continue;
      let r = Math.atan2(dz, dx);
      if (Math.abs(r) > Math.PI / 2) r += Math.PI;
      g.save();
      g.translate(a, b);
      g.rotate(r);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(247,241,225,.85)';
      g.strokeText(t, 0, 0);
      g.fillStyle = '#3d3423';
      g.fillText(t, 0, 0);
      g.restore();
    }
    for (const { mid, title } of this.nav.shut.on) this.label(g, title, X(mid.x), Z(mid.z) - 24, '#b3261e');
    if (this.mark) {
      // the passenger circles the place in pen
      const a = X(this.mark.x), b = Z(this.mark.z);
      g.strokeStyle = '#1d3fae';
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i <= 44; i++) {
        const t = (i / 44) * 7.1, q = 20 + Math.sin(t * 1.7) * 1.6 + i * 0.09;
        g.lineTo(a + Math.cos(t) * q * 1.12, b + Math.sin(t) * q);
      }
      g.stroke();
      this.label(g, this.mark.el, a, b - 42, '#1d3fae');
    }
    if (this.from && !this.here) {
      const a = X(this.from.x), b = Z(this.from.z), under = this.mark && Math.abs(X(this.mark.x) - a) < 130 && Math.abs(Z(this.mark.z) - b) < 80; // two ends close together
      g.fillStyle = '#fff';
      g.strokeStyle = '#16150f';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(a, b, 7.5, 0, 7);
      g.fill();
      g.stroke();
      this.label(g, this.from.el, a, b + (under ? 30 : -28), '#16150f');
    }
    if (this.here) {
      // the cab, larger than life, the way it is standing
      const a = X(this.here.x), b = Z(this.here.z);
      g.save();
      g.translate(a, b);
      g.fillStyle = 'rgba(218,46,28,.18)';
      g.beginPath();
      g.arc(0, 0, 46, 0, 7);
      g.fill();
      g.rotate(this.here.h);
      g.fillStyle = '#da2e1c';
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(21, 0), g.lineTo(-13, 14), g.lineTo(-7, 0), g.lineTo(-13, -14);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
      this.label(g, 'Είστε εδώ', a, b + 38, '#da2e1c'); // below: the name of the place is above
    }
    // folds
    for (let i = 1; i < 6; i++) {
      const fx = (W * i) / 6, gr = g.createLinearGradient(fx - 14, 0, fx + 14, 0);
      gr.addColorStop(0, 'rgba(90,70,30,0)');
      gr.addColorStop(0.5, `rgba(90,70,30,${i % 2 ? 0.16 : 0.09})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(fx - 14, 0, 28, H);
    }
    g.fillStyle = 'rgba(61,52,35,.7)';
    g.textAlign = 'left';
    g.font = '500 12px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    g.fillText(`Σύρετε για να μετακινηθείτε, ${document.body.classList.contains('touch') ? 'δύο δάχτυλα' : 'ροδέλα'} για μεγέθυνση. Ο βορράς είναι πάνω. © OpenStreetMap contributors`, 16, H - 16);
    // the map stays as it is until it is moved; the cabs on top of it do not
    const { paper } = (this.paper ??= document.createElement('canvas'), this);
    paper.width = this.c.width;
    paper.height = this.c.height;
    paper.getContext('2d').drawImage(this.c, 0, 0);
    this.drawn = { x, z, k };
    this.cost = performance.now() - began;
    this.over();
  }
}
