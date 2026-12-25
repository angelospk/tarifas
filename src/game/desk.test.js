import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { location: new URL('http://localhost/'), localStorage: { getItem: () => null, setItem() {} } });
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: '', vendor: '' } });
const { Desk } = await import('./desk.js');

const soon = () => new Promise((ok) => setImmediate(ok)), PCM = new Int16Array(1600);
/** An admin who listens, with a microphone. said: what goes to the city, a piece of sound as «~». */
function desk({ voice = async () => 'signed', up = true, node = {} } = {}) {
  const said = [], d = Object.create(Desk.prototype);
  Object.assign(d, { on: true, up, theirs: null, voice, held: false, asking: false, mine: false, ears: 0, note: '', A: {}, kept: [], show() {}, speaker: { cut: () => said.push('cut'), fresh() {}, hiss() {} } });
  d.mic = { node, air: null, open() {}, drop() {}, flush: async () => {}, allow: async () => void (d.mic.node = {}) };
  d.line = { say: (m) => said.push(m.t), send: () => said.push('~'), stop() {} };
  return { d, said, speak: (n = 1) => { for (let i = 0; i < n; i++) d.mic.air?.({ pcm: PCM }); } };
}

test('what is said while the city is asked goes out first, and nothing after the button is let go', async () => {
  const { d, said, speak } = desk();
  void d.press(), speak(3);
  await soon();
  assert.deepEqual(said, ['talk']);
  d.hear({ t: 'air', licence: 'Κέντρο' }), d.hear({ t: 'mine', ears: 12 }), speak();
  assert.deepEqual([said.splice(0), d.ears, d.theirs], [['talk', 'cut', '~', '~', '~', '~'], 12, null]);
  await d.release(), speak(2);
  d.hear({ t: 'air', licence: null });
  assert.deepEqual([said, d.mine, d.note], [['over'], false, '']);
});
test('pressed before the line is there it waits for it, and let go before that it says nothing', async () => {
  const { d, said, speak } = desk({ up: false });
  void d.press(), speak(50);
  await soon();
  assert.deepEqual([said, d.kept.length], [[], 30]);
  d.hear({ t: 'up' }), await soon();
  assert.deepEqual(said.splice(0), ['talk']);
  d.drop(), (d.up = false);
  void d.press(), speak(), void d.release();
  d.hear({ t: 'up' }), await soon();
  assert.deepEqual([said, d.asking], [[], false]);
});
test('a short press still ends, although the city has answered after it', async () => {
  const { d, said, speak } = desk();
  void d.press(), speak(), void d.release();
  await soon();
  d.hear({ t: 'mine', ears: 0 });
  await new Promise((ok) => setTimeout(ok, 200));
  assert.deepEqual([said, d.mine], [['talk', 'cut', '~', 'over'], false]);
});
test('whoever cannot speak reads why', async () => {
  const why = async (o, then = () => {}) => { const { d, said } = desk(o); void d.press(), await soon(), then(d); return [d.note, d.asking || !!d.mine, said.includes('over')]; };
  assert.match((await why({ voice: async () => null }))[0], /Φορτώστε ξανά/); // not signed in any more
  assert.match((await why({ voice: async () => { throw new Error('offline'); } }))[0], /Φορτώστε ξανά/);
  assert.deepEqual(await why({}, (d) => d.hear({ t: 'busy' })), ['Μιλάει ήδη άλλος από το κέντρο', false, false]);
  assert.match((await why({}, (d) => (d.hear({ t: 'mine', ears: 1 }), d.hear({ t: 'down' }))))[0], /κόπηκε/);
  assert.match((await why({}, (d) => (d.hear({ t: 'mine', ears: 1 }), (d.mine -= 60_000), d.hear({ t: 'air', licence: null }))))[0], /ένα λεπτό/);
  const { d } = desk({ node: null });
  void d.press(), (d.held = false), await soon();
  assert.match(d.note, /^Έτοιμο/); // the browser has asked, and that took the finger off the button
});
