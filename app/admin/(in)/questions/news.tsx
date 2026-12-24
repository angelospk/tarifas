import type { prompts } from '@/db/schema';
import type { newsroom } from '@/lib/panel';
import type { heard } from '@/lib/spoken';
import type { Asked } from '@/lib/stats';
import { voices as whoSays } from '@/src/game/cast.js';
import { turn } from '../../actions';
import { Hear } from '../hear';
import { Now } from './now';

type Prompt = typeof prompts.$inferSelect;

function Line({ p, s, old, voices = [] }: { p: Prompt; s?: Asked; old?: boolean; voices?: Awaited<ReturnType<typeof heard>>[number] }) {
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

/** What passengers say about today's news: those write themselves. */
export function News({ now, past, voices, does, told }: Awaited<ReturnType<typeof newsroom>>) {
  return (
    <section id="news">
      <div className="head"><h2>Από την επικαιρότητα <span className="soft">{now.filter((p) => p.status === 'on').length}</span></h2><Now /></div>
      <p className="soft" style={{ maxWidth: '76ch', marginTop: 6 }}>Κάθε τρεις ώρες το AI διαβάζει τους τίτλους εννέα ελληνικών σάιτ και γράφει ως τρεις ατάκες, για όσα γράφουν τουλάχιστον τρία από αυτά. Μία στις τρεις κουβέντες ανοίγει με αυτές. Μπαίνουν στο παιχνίδι μόνες τους: όποια δεν σας αρέσει βγάλτε την, και το θέμα της δεν ξαναγράφεται για τρεις μέρες. {told}</p>
      {now.length ? <ul className="list" style={{ marginTop: 12 }}>{now.map((p, i) => <Line key={p.id} p={p} s={does.get(p.id)} voices={voices[i]} />)}</ul> : <p className="soft" style={{ marginTop: 12 }}>Τώρα δεν υπάρχει καμία.</p>}
      {past.length > 0 && <details className="more"><summary>Οι προηγούμενες, από τις τελευταίες τρεις μέρες ({past.length})</summary><ul className="list" style={{ marginTop: 12 }}>{past.map((p) => <Line key={p.id} p={p} s={does.get(p.id)} old />)}</ul></details>}
    </section>
  );
}
