import type { Metadata } from 'next';
import { and, desc, eq, sql } from 'drizzle-orm';
import { prompts } from '@/db/schema';
import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { key } from '@/lib/keys';
import { EVERY, latest, state, wanted } from '@/lib/news';
import { heard, trouble } from '@/lib/spoken';
import { questions, type Asked } from '@/lib/stats';
import { voices as whoSays } from '@/src/game/cast.js';
import { turn } from '../../actions';
import { Hear } from '../hear';
import { Now } from './now';

export const metadata: Metadata = { title: 'Επικαιρότητα' };
export const maxDuration = 180; // reading and writing takes a while

type Prompt = typeof prompts.$inferSelect;
const time = (ms: number) => new Date(ms).toLocaleString('el', { timeZone: 'Europe/Athens', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Item({ p, s, old, voices = [] }: { p: Prompt; s?: Asked; old?: boolean; voices?: Awaited<ReturnType<typeof heard>>[number] }) {
  const on = p.status === 'on', facts = [p.old && 'μόνο από μεγάλους', on && !old && voices.length < whoSays(p).length && 'δεν έχει ηχογραφηθεί ακόμα', s && `ειπώθηκε ${s.asked === 1 ? '1 φορά' : s.asked + ' φορές'}`, s?.score != null && `μέση ιστορία ×${s.score.toLocaleString('el', { maximumFractionDigits: 1 })}`].filter(Boolean);
  return (
    <li className={'item' + (on ? '' : ' off')}>
      <div>
        <p className="q">{p.el}</p>
        {p.startEl && <p className="soft">Για αρχή: «{p.startEl}»</p>}
        {p.news?.from.map((h) => <p key={h.link} className="soft small"><a href={h.link} target="_blank" rel="noreferrer">{h.title}</a> {h.outlet}</p>)}
        {facts.length > 0 && <p className="soft small">{facts.join(', ')}</p>}
      </div>
      {!old && <div className="act"><Hear voices={voices} /><form action={turn}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={on ? 'off' : 'on'} /><button className="plain">{on ? 'Βγάλτε την' : 'Βάλτε την στο παιχνίδι'}</button></form></div>}
      {p.news?.about && <details><summary>Τι ξέρει ο πελάτης</summary><p className="soft" style={{ maxWidth: '60ch', marginTop: 6 }}>{p.news.about}</p></details>}
    </li>
  );
}

export default async function Page() {
  await requireAdmin();
  const d = await db(), [now, s, asked, driven, bad] = await Promise.all([latest(), state(), questions(30), wanted(), trouble()]), voices = await heard(now), of = new Map(asked.map((q) => [q.id, q])), since = now[0]?.createdAt;
  const past = await d.select().from(prompts).where(and(eq(prompts.source, 'news'), since ? sql`created_at < ${since.toISOString()}::timestamptz` : sql`true`, sql`created_at > now() - interval '3 days'`)).orderBy(desc(prompts.createdAt), prompts.id);
  const told = !key('ANTHROPIC_API_KEY') ? 'Χρειάζεται το ANTHROPIC_API_KEY: χωρίς αυτό δεν γράφονται.' : !driven ? 'Δεν γράφονται καινούργιες: τις τελευταίες τρεις ώρες δεν οδήγησε κανείς.' : s.error ? `Την τελευταία φορά, ${time(s.at!)}, δεν βγήκαν καινούργιες (${s.error}). Ξαναδοκιμάζει μόνο του.` : s.made ? `Γράφτηκαν ${time(s.made)}. Οι επόμενες μετά τις ${time(s.made + EVERY)}.` : 'Οι πρώτες γράφονται σε λίγα λεπτά.';
  return (
    <>
      <div className="head"><h1>Επικαιρότητα</h1><p className="soft" style={{ maxWidth: '60ch' }}>Κάθε τρεις ώρες το AI διαβάζει τους τίτλους εννέα ελληνικών σάιτ και γράφει τι θα έλεγε ένας πελάτης για τα μεγάλα γεγονότα: ως τρεις ατάκες, μία για το καθένα, και μόνο για όσα γράφουν τουλάχιστον τρία σάιτ. Μία στις τρεις κουβέντες ανοίγει με αυτές. Κάθε ατάκα ηχογραφείται μία φορά, με όλες τις φωνές, και την ακούν και όσοι παίζουν χωρίς κουβέντα. Μπαίνουν στο παιχνίδι μόνες τους: όποια δεν σας αρέσει βγάλτε την, και το θέμα της δεν ξαναγράφεται για τρεις μέρες.</p></div>
      <div className="forms"><Now told={told + (s.failed ? ` Δεν απάντησαν: ${s.failed}.` : '') + (bad ? ` Κάποιες δεν ηχογραφήθηκαν (${bad}). Ξαναδοκιμάζει μόνο του σε μία ώρα.` : '')} /></div>
      <section>
        <h2>Στο παιχνίδι τώρα <span className="soft">{now.filter((p) => p.status === 'on').length}</span></h2>
        {now.length ? <ul className="list" style={{ marginTop: 12 }}>{now.map((p, i) => <Item key={p.id} p={p} s={of.get(p.id)} voices={voices[i]} />)}</ul> : <p className="soft">Καμία. Οι πελάτες ρωτούν μόνο τα υπόλοιπα.</p>}
      </section>
      {past.length > 0 && <section><details><summary>Οι προηγούμενες, από τις τελευταίες τρεις μέρες ({past.length})</summary><ul className="list" style={{ marginTop: 12 }}>{past.map((p) => <Item key={p.id} p={p} s={of.get(p.id)} old />)}</ul></details></section>}
    </>
  );
}
