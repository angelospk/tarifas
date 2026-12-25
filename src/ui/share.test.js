// The page with the receipt on a phone, with a stand-in for the page and one for the phone's own list of apps.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const part = () => ({ children: {}, buttons: [], firstChild: { focus() {} }, append(b) { this.buttons.push(b); }, replaceChildren() {}, remove() { this.gone = true; }, querySelector(s) { return (this.children[s] ??= part()); } });
const on = {}, asked = [], copies = [];
let list, back;
Object.assign(globalThis, {
  document: { createElement: part, body: { classList: { add() {} } }, head: { appendChild: (e) => e }, exitFullscreen: async () => void (document.fullscreenElement = null), documentElement: { requestFullscreen: async () => void (document.fullscreenElement = {}) } },
  matchMedia: () => ({ matches: true }), location: new URL('http://localhost/'), Image: class { set src(_) { queueMicrotask(this.onload); } },
  addEventListener: (is, f) => (on[is] = f), removeEventListener: (is, f) => on[is] === f && delete on[is],
  history: { state: null, pushState(s) { this.state = s; } }, fetch: async (at) => (at === 'play/share' ? Response.json({ code: 'abc' }) : new Response('picture')),
});
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { canShare: () => true, clipboard: { writeText: async (t) => void copies.push(t) }, share: (what) => (asked.push([what, !!document.fullscreenElement]), new Promise((ok, no) => (list = { ok, no: (is) => no(new DOMException('', is)) }))) } });
const { receipt } = await import('./share.js');
back = on.popstate;

const soon = (ms = 5) => new Promise((ok) => setTimeout(ok, ms));
/** One receipt, ready to be sent. full: the game fills the screen. */
async function opened({ full = false } = {}) {
  document.fullscreenElement = full ? {} : null;
  asked.length = copies.length = 0;
  const notes = [], hud = { root: { append() {} } };
  await receipt(hud, { ride: 'r', line: 0 }, (...n) => notes.push(n));
  const { card } = hud, [friend, story] = card.box.buttons;
  return { hud, card, notes, friend, story, shut: card.e.children['.shut'] };
}

test('a list of apps that never answers holds nothing up: a touch brings the picture back, and the page closes', async () => {
  const v = await opened();
  void v.friend.onclick();
  assert.deepEqual(asked, [[{ text: 'Η απόδειξη από την τελευταία μου κούρσα.', url: 'http://localhost/r/abc' }, false]], 'in the same moment as the tap, or iPhones refuse');
  assert.equal(v.card.away, true);
  on.pointerdown();
  assert.equal(v.card.away, false);
  v.shut.onclick();
  assert.deepEqual([v.hud.card, v.card.e.gone], [null, true]);
});
test('a game that fills the screen gets smaller before the list comes, and larger once the page is closed', async () => {
  const v = await opened({ full: true });
  void v.friend.onclick();
  assert.equal(asked.length, 0);
  await soon(350);
  assert.equal(asked[0][1], false);
  v.shut.onclick();
  await soon();
  assert.ok(document.fullscreenElement);
});
test('the page closes by itself once the receipt or its picture is sent, and stays when they shut the list', async () => {
  for (const which of ['friend', 'story']) {
    const v = await opened(), over = v[which].onclick();
    list.ok();
    await over;
    assert.deepEqual([v.hud.card, v.notes.at(-1)[1].how], [null, 'sent']);
  }
  const v = await opened(), over = v.friend.onclick();
  list.no('AbortError');
  await over;
  assert.deepEqual([v.hud.card, v.card.away, copies], [v.card, false, []]);
});
test('where the phone refuses, the address is copied', async () => {
  const v = await opened(), over = v.friend.onclick();
  list.no('InvalidStateError');
  await over;
  assert.deepEqual([copies, v.friend.firstChild.textContent, v.hud.card], [['http://localhost/r/abc'], 'Αντιγράφηκε', v.card]);
});
test("the phone's own way back closes the page, every time", async () => {
  for (let i = 0; i < 2; i++) {
    const v = await opened();
    assert.ok(history.state.card);
    history.state = null;
    back();
    assert.equal(v.hud.card, null);
  }
});
