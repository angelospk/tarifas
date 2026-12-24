import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Again } from './talk/again';
import { answer, enough } from './talk/answer';
import { scene, type Question } from './talk/ask';
import { services, type Quick, type Services } from './talk/services';

const said = (...lines: string[]) => lines.map((text, i) => ({ who: i % 2 ? ('p' as const) : ('d' as const), text }));
const q = (more: Partial<Question> = {}): Question => ({
  who: 'anna', english: false, person: { name: 'Μαρίνα', about: 'a yoga teacher', woman: true }, ride: '13:45, dry', talk: said('Χθες είδα έναν πράκτορα.'), asked: [], map: 'Next turns: right', rhythm: 'ask', ...more,
});
const marks = { absurd: 5, real: 5, taxi: 5, mean: false };

/** The services, with nobody behind them. asked: the map of every line that was started. */
function fake(quick: Quick | Error | 'late', words = ['Και πλή', 'ρωσε;']) {
  const asked: (string | undefined)[] = [], can = { hear: true, speak: true, quick: true, think: true };
  const S = {
    can: () => can,
    quick: async () => { if (quick instanceof Error) throw quick; return quick === 'late' ? new Promise(() => {}) : quick; },
    async *think(x: Question, gone: AbortSignal) {
      asked.push(x.map);
      for (const w of words) {
        await new Promise((ok) => setTimeout(ok, 5));
        if (gone.aborted) throw new Error('aborted');
        yield w;
      }
    },
  } as unknown as Services;
  return { S, asked, can };
}
async function run(S: Services, x: Question) {
  const out: Record<string, unknown>[] = [];
  await answer(S, x, (m) => out.push(m), new AbortController().signal, null);
  return { out, line: out.find((m) => m.t === 'words')?.line, reply: out.find((m) => m.t === 'quick')?.reply };
}

test('what was read for the last answer comes first again, word for word', () => {
  const talk = said('Πάμε.', 'Ωραία.', 'Χθες είδα έναν πράκτορα.', 'Πού;', 'Στη Συγγρού.'), a = scene(q({ talk: talk.slice(0, 3) })), b = scene(q({ talk, ride: '13:46, raining', map: 'Next turns: left', rhythm: 'give' }));
  assert.deepEqual(b.kept.slice(0, a.kept.length), a.kept);
  assert.equal(b.kept.length, a.kept.length + 2);
  assert.ok(!b.kept.join('').includes('raining') && b.now.includes('raining') && b.now.includes('Next turns: left'));
  assert.ok(!scene(q({ map: undefined })).now.includes('<map>'));
});
test('the map goes along only when the way is asked for, or when nobody can tell', async () => {
  const story = fake({ marks, reply: true });
  assert.equal((await run(story.S, q())).line, 'Και πλήρωσε;');
  assert.deepEqual(story.asked, [undefined]);
  const way = fake({ way: 'other', marks });
  assert.equal((await run(way.S, q({ talk: said('Αυτό το στενό πού βγάζει;') }))).line, 'Και πλήρωσε;');
  assert.deepEqual(way.asked, [undefined, 'Next turns: right']);
  const down = fake(new Error('Jev 500'));
  await run(down.S, q({ talk: said('Δεξιά ή αριστερά;') }));
  assert.deepEqual(down.asked, [undefined, 'Next turns: right']);
  const story2 = fake(new Error('Jev 500'));
  await run(story2.S, q());
  assert.deepEqual(story2.asked, [undefined]);
  const none = fake({});
  none.can.quick = false;
  assert.equal((await run(none.S, q({ talk: said('Δεξιά ή αριστερά;') }))).line, 'Και πλήρωσε;');
  assert.deepEqual(none.asked, ['Next turns: right']);
});
test('a question about the way that the game answers itself has no line', async () => {
  const f = fake({ way: 'turn', marks });
  assert.deepEqual([(await run(f.S, q())).reply, (await run(f.S, q())).line], [false, undefined]);
});
test('a recorded word is enough in the middle of a story, and once in a while in place of a question', () => {
  const long = said('α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ', 'ι', 'κ', 'Τους είδα.');
  assert.ok(enough(q({ rhythm: 'give' }), { mood: 'wow', reply: false }));
  assert.ok(!enough(q({ rhythm: 'give' }), { mood: null, reply: false }));
  assert.ok(!enough(q({ rhythm: 'give' }), { mood: 'wow', reply: true }));
  assert.ok(!enough(q({ rhythm: 'give', talk: said('Εσείς τι λέτε;') }), { mood: 'wow', reply: false }));
  assert.ok(enough(q(), { follow: 'then', reply: false }));
  assert.ok(enough(q({ talk: long }), { follow: 'behind', sure: true, reply: true }));
  assert.ok(!enough(q({ talk: long, asked: ['And then?', 'Where did this happen?'] }), { follow: 'behind', sure: true, reply: true }));
  assert.ok(!enough(q({ talk: said('Εσείς τι λέτε;') }), { follow: 'behind', sure: true, reply: true }));
  assert.ok(!enough(q({ rhythm: 'rest' }), { follow: 'behind', sure: true, reply: false, mood: 'wow' }));
  assert.ok(!enough(q(), {}));
});
test('the latest lines are kept, up to a limit', () => {
  const a = new Again(10);
  a.put('one', ['aaaa']), a.put('two', ['bb', 'bb']);
  a.get('one');
  a.put('three', ['cccc']);
  assert.deepEqual([a.get('one'), a.get('two'), a.get('three')], [['aaaa'], undefined, ['cccc']]);
  a.put('none', []);
  assert.equal(a.get('none'), undefined);
});
test('«κατέβα» in a longer sentence: asked about only when there is such a word, and the passenger has nothing to say to it', async (t) => {
  const asked: string[][] = [], choice = { choice: 'none', confidence: 0 }, score = { score: 0 };
  let sure = 0.9;
  t.mock.method(globalThis, 'fetch', async (_: string, o: RequestInit) => {
    const { questions } = JSON.parse(o.body as string);
    asked.push(Object.keys(questions));
    return Response.json({ answers: { theme: choice, follow: choice, mood: choice, way: choice, lost: { noul: 0 }, answer: { noul: 1 }, absurd: score, real: score, taxi: score, ...(questions.out && { out: { noul: sure } }) } });
  });
  const S = services(() => 'key'), order = q({ talk: said('Λοιπόν, άκου να δεις, με κούρασες πολύ, κατέβα από το αμάξι μου τώρα') });
  const quick = await S.quick(order);
  assert.equal(quick.way, 'out');
  assert.ok(enough(order, quick));
  sure = 0.1;
  assert.equal((await S.quick(order)).way, null);
  assert.equal((await S.quick(q())).way, null);
  assert.deepEqual(asked.map((a) => a.includes('out')), [true, true, false]);
});
