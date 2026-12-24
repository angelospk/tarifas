// An account of ours has nothing left (ranDry in lib/guard.ts), and nobody is answered. The city server finds out whether it has been filled (server/index.ts), so that no player has to run into it again and again,
// and as long as it has not, the passes go on getting back the time in which they are good for nothing.
import { sql } from 'drizzle-orm';
import { rows } from './db';
import { REST, count, ranDry, today } from './guard';
import { key } from './keys';
import { late } from './talk/answer';
import { DRY, services, type Services } from './talk/services';

const SOON = 2, LOST = 60; // minutes: so long before everybody may ask again, and when we have not looked for so long, players find out by themselves
const LINE = 'Λοιπόν, για να δούμε αν ακούγομαι, γιατί μου είπαν ότι σήμερα έχετε πολλή ησυχία εδώ μέσα.'; // as long as an answer: for a word there may still be enough

/** Says something, and throws what came instead if nothing was heard. */
export async function speaks(S: Pick<Services, 'ear' | 'voice'>, text: string) {
  await S.ear();
  const v = S.voice('anna', false);
  let heard = false;
  v.onaudio = () => (heard = true);
  await v.write(text);
  await v.end();
  await Promise.race([v.over, late(8000)]);
  v.close();
  if (!heard || (v.error && DRY.test(v.error))) throw new Error(v.error || 'silence');
}

const ours = () => services(key, (what, n) => void count({ ['used:' + what]: n }).catch(() => {}));
let good = 0, told = 0; // the last refusal after which we were answered, and of which somebody was told
/** Once a minute. True, once: it was empty, there is something in it again, and the pause of everybody who had noticed is over. */
export async function filled(S: Pick<Services, 'ear' | 'voice' | 'hello'> = ours(), now = Date.now()) {
  const [r] = await rows<{ what: string; n: number }>(sql`select substr(key, 5) as what, n from usage where key like 'dry:%' and day >= ${today} - 1 order by n desc limit 1`), ago = now / 60e3 - (r?.n || 0);
  if (ago < REST - SOON || ago > LOST) return false;
  if (good !== r.n) try {
    await (r.what === 'claude' ? S.hello() : speaks(S, LINE));
    good = r.n;
  } catch (e) {
    if (!DRY.test((e as Error).message)) throw e; // something else is wrong: once more in a minute
    await ranDry(r.what as 'claude' | 'voice', now);
    return false;
  }
  if (told === r.n || ago < REST + 1) return false; // it was written down in whole minutes
  told = r.n;
  return true;
}
