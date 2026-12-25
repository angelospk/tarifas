// The whole screen on a computer, with a stand-in for the browser. young: whether it still takes a press for the driver's wish.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const on = {}, kept = {}, asked = [];
let young = true;
const hear = (is, f, { signal } = {}) => { (on[is] ??= new Set()).add(f); signal?.addEventListener('abort', () => on[is].delete(f)); };
const tell = (is, e = {}) => { e.isTrusted ??= true; for (const f of [...(on[is] || [])]) f(e); };
const screen = (e) => ((document.fullscreenElement = e), tell('fullscreenchange'));
Object.assign(globalThis, {
  document: { fullscreenEnabled: true, fullscreenElement: null, hidden: false, body: { classList: { add() {} } }, addEventListener: hear, exitFullscreen: async () => screen(null), documentElement: { requestFullscreen: async (o) => { asked.push(o); if (!young) throw new TypeError('no gesture'); screen({}); } } },
  matchMedia: () => ({ matches: false }), location: new URL('http://localhost/'), addEventListener: hear,
  sessionStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = String(v)), removeItem: (k) => void delete kept[k] },
});
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { keyboard: { lock: async (keys) => void asked.push(keys) } } });
const { fill, leave, listen, resume, whole } = await import('./whole.js');
let used = 0;
listen(() => used++);
const soon = () => new Promise((ok) => setTimeout(ok, 5));
const press = async (code, more = {}) => { tell('keydown', { code, key: code, ...more }); await soon(); };
const fresh = async () => { young = true; await leave(); asked.length = 0; };

test('U fills the screen and gives it back, and Esc is ours while it is full', async () => {
  await fresh();
  await press('KeyU');
  assert.deepEqual([whole(), asked, kept], [true, [{ keyboardLock: 'browser' }, ['Escape']], { 'tarifas-whole': '1' }]);
  await press('KeyU', { repeat: true }), await press('KeyU', { metaKey: true });
  assert.equal(whole(), true);
  await press('KeyU');
  assert.deepEqual([whole(), used, kept], [false, 2, {}]);
});
test('Esc closes what is open first, and only then the screen, whoever hears of it first', async () => {
  await fresh();
  await fill();
  const e = { defaultPrevented: false };
  tell('keydown', Object.assign(e, { code: 'Escape', key: 'Escape' }));
  e.defaultPrevented = true; // by a page that listens after us
  await soon();
  assert.equal(whole(), true);
  await press('Escape');
  assert.equal(whole(), false);
});
test('a controller goes back with Esc too, but never gives up the screen, and cannot ask for it', async () => {
  await fresh();
  await fill();
  await press('Escape', { isTrusted: false });
  assert.equal(whole(), true);
  await leave();
  young = false;
  await fill();
  young = true;
  await press('Digit1', { isTrusted: false });
  assert.equal(whole(), false);
  await press('KeyW');
  assert.equal(whole(), true);
});
test('a press that is too old is made up for by the next one, once, and not by Esc', async () => {
  await fresh();
  young = false;
  await fill();
  assert.equal(whole(), false);
  young = true;
  await press('Escape');
  assert.equal(whole(), false);
  await press('KeyW');
  assert.equal(whole(), true);
  await leave();
  tell('pointerup'), await press('KeyW');
  assert.equal(whole(), false, 'they have left it, and nothing brings it back');
});
test('it comes back with a driver who was in another tab, and not for one who has left it', async () => {
  await fresh();
  await fill();
  document.hidden = true, tell('visibilitychange');
  document.fullscreenElement = null; // the browser has taken it, and says so only in sight
  young = false;
  document.hidden = false, tell('visibilitychange'), tell('fullscreenchange');
  await soon();
  young = true;
  await press('KeyW');
  assert.equal(whole(), true);
  await leave();
  document.hidden = true, tell('visibilitychange'), (document.hidden = false), tell('visibilitychange');
  await press('KeyW');
  assert.equal(whole(), false);
});
test('a shift does not begin with it unless this tab had it before the page started over', async () => {
  await fresh();
  await resume();
  assert.equal(whole(), false);
  kept['tarifas-whole'] = '1';
  await (await import('./whole.js?again')).resume();
  assert.equal(whole(), true);
});
