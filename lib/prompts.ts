import { and, eq, ne } from 'drizzle-orm';
import { prompts } from '../db/schema';
import { db } from './db';
import { key } from './keys';
import { latest, refresh, wanted } from './news';
import { record, recordings } from './spoken';

/** What passengers may bring up now: today's news first, then the questions that are switched on. */
async function on() {
  const list = await (await db()).select().from(prompts).where(and(eq(prompts.status, 'on'), ne(prompts.source, 'news')));
  return [...(await latest()).filter((p) => p.status === 'on'), ...list];
}
/** The same for the game, the way src/game/tales.js writes them. say: the recordings that the game did not come with. */
export async function playing() {
  const list = await on(), said = await recordings(list);
  const as = (f: (p: (typeof list)[number]) => boolean) => list.flatMap((p, i) => (!f(p) ? [] : [{
    id: p.id, el: p.el, en: p.en, ...(p.startEl && { go: [p.startEl, p.startEn] }), ...(p.moment !== 'any' && { when: p.moment }), ...(p.old && { old: true }), ...(Object.keys(said[i]).length && { say: said[i] }),
  }]));
  return { greek: as((p) => !p.tourist && p.source !== 'news'), tourist: as((p) => p.tourist && p.source !== 'news'), news: as((p) => p.source === 'news') };
}
/** Has everything recorded that may be said now and has no recording yet. */
export const voiced = (how?: Parameters<typeof record>[1]) => record(on, how);

/** Looks every ten minutes: whether it is time for the news, and whether something waits for its recording. */
export function keepUp() {
  const look = async () => {
    // without a key for Claude there is nobody to write them
    if (key('ANTHROPIC_API_KEY') && (await wanted())) await refresh();
    await voiced();
  }, now = () => void look().catch((e) => console.warn('[prompts]', (e as Error).message));
  setTimeout(now, 20_000).unref();
  setInterval(now, 600_000).unref();
}
