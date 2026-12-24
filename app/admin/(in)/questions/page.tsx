import type { Metadata } from 'next';
import { asc, desc, ne } from 'drizzle-orm';
import { prompts } from '@/db/schema';
import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { heard, trouble } from '@/lib/spoken';
import { questions, type Asked } from '@/lib/stats';
import { voices as whoSays } from '@/src/game/cast.js';
import { MOMENTS } from '@/src/game/moments.js';
import { drop, turn } from '../../actions';
import { Hear } from '../hear';
import { Add, Edit, Invent } from './forms';

export const metadata: Metadata = { title: 'Ερωτήσεις' };
export const maxDuration = 120; // writing new ones takes a while

type Prompt = typeof prompts.$inferSelect;
const FROM = { game: '', ai: 'από AI', own: 'δική σας', news: '' };

function Item({ p, s, voices }: { p: Prompt; s?: Asked; voices: Awaited<ReturnType<typeof heard>>[number] }) {
  const facts = [FROM[p.source], p.status === 'on' && voices.length < whoSays(p).length && 'δεν έχει ηχογραφηθεί ακόμα', p.moment !== 'any' && MOMENTS[p.moment as keyof typeof MOMENTS]?.el.toLocaleLowerCase('el'), p.old && 'μόνο από μεγάλους', s && `ειπώθηκε ${s.asked === 1 ? '1 φορά' : s.asked + ' φορές'}`, s?.score != null && `μέση ιστορία ×${s.score.toLocaleString('el', { maximumFractionDigits: 1 })}`].filter(Boolean);
  const draft = p.status === 'draft', on = p.status === 'on';
  return (
    <li className={'item' + (p.status === 'off' ? ' off' : '')}>
      <div>
        <p className="q">{p.tourist ? p.en : p.el}</p>
        {p.tourist && <p className="soft">{p.el}</p>}
        {p.startEl && <p className="soft">Για αρχή: «{p.tourist ? p.startEn || p.startEl : p.startEl}»</p>}
        {facts.length > 0 && <p className="soft small">{facts.join(', ')}</p>}
      </div>
      <div className="act">
        <Hear voices={voices} />
        <form action={turn}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={on ? 'off' : 'on'} /><button className="plain">{on ? 'Βγάλτε την' : 'Βάλτε την στο παιχνίδι'}</button></form>
        {p.source !== 'game' && !on && <form action={drop}><input type="hidden" name="id" value={p.id} /><button className="plain danger">{draft ? 'Πετάξτε την' : 'Σβήστε την'}</button></form>}
      </div>
      <details><summary>Διορθώστε την</summary><Edit p={p} /></details>
    </li>
  );
}

export default async function Page() {
  await requireAdmin();
  const [all, asked, bad] = await Promise.all([(await db()).select().from(prompts).where(ne(prompts.source, 'news')).orderBy(desc(prompts.createdAt), asc(prompts.id)), questions(3650), trouble()]);
  const s = new Map(asked.map((q) => [q.id, q])), said = await heard(all), voices = new Map(all.map((p, i) => [p.id, said[i]])), of = (f: (p: Prompt) => boolean) => all.filter(f);
  const groups: [string, Prompt[], string?][] = [
    ['Περιμένουν να τις διαβάσετε', of((p) => p.status === 'draft')],
    ['Στο παιχνίδι', of((p) => p.status === 'on' && !p.tourist)],
    ['Στο παιχνίδι, από τουρίστες', of((p) => p.status === 'on' && p.tourist), 'Οι τουρίστες μιλάνε αγγλικά. Τα ελληνικά φαίνονται από κάτω, σαν υπότιτλοι.'],
    ['Εκτός παιχνιδιού', of((p) => p.status === 'off')],
  ];
  return (
    <>
      <div className="head"><h1>Ερωτήσεις πελατών</h1><p className="soft" style={{ maxWidth: '60ch' }}>Με αυτές ανοίγουν κουβέντα οι πελάτες. Όποιος παίζει χωρίς κουβέντα ακούει μία σε κάθε κούρσα. Οι αλλαγές ηχογραφούνται μία φορά και φτάνουν στους παίκτες σε ένα λεπτό, όταν ανοίξουν το παιχνίδι.{bad && ` Κάποιες δεν ηχογραφήθηκαν (${bad}). Ξαναδοκιμάζει μόνο του σε μία ώρα.`}</p></div>
      <div className="forms"><Invent /><Add /></div>
      {groups.map(([name, list, sub]) => list.length > 0 && (
        <section key={name}>
          <h2>{name} <span className="soft">{list.length}</span></h2>
          {sub && <p className="soft">{sub}</p>}
          <ul className="list" style={{ marginTop: 12 }}>{list.map((p) => <Item key={p.id} p={p} s={s.get(p.id)} voices={voices.get(p.id)!} />)}</ul>
        </section>
      ))}
    </>
  );
}
