import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { KEEP, OFF, SPAN, STRIKES, type Kind, type Talk, wireless } from '@/lib/moderate';
import { forgive, moderate, silence } from '../../actions';
import { Fresh } from '../fresh';
import { CLOCK, at } from '../say';

export const metadata: Metadata = { title: 'Ασύρματος' };
const KIND: Record<Kind, string> = { attack: 'Επίθεση σε παίκτη', hate: 'Μίσος', filth: 'Χυδαιότητα' };
const when = (t: number) => at(t, { day: 'numeric', month: 'short', ...CLOCK });
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';

/** Something that somebody said. In the transcript the number of the cab leads to all that this player said. */
function Said({ t, all }: { t: Talk; all?: boolean }) {
  return (
    <li className="item cab">
      <Link className="plate free" href={`/admin/wireless?player=${t.player}#said`} title="Μόνο όσα είπε αυτός ο παίκτης">{t.licence}</Link>
      <div>
        <p className={t.text ? 'q' : 'soft'}>{t.text || (all ? 'Δεν γράφτηκε.' : 'Το κείμενο έχει σβηστεί.')}</p>
        <p className="soft small">{[when(t.at), `${Math.max(1, Math.round(t.secs))}″`, t.trouble && (t.text ? `δεν ελέγχθηκε: ${t.trouble}` : t.trouble)].filter(Boolean).join(' · ')}</p>
        {t.strike && <p className="small"><b className={t.counts ? 'danger' : 'soft'}>{KIND[t.strike]}</b>{t.why && <> {t.why}</>}{!t.counts && <span className="soft"> Δεν μετράει.</span>}</p>}
      </div>
      <div className="act">{t.strike && t.counts && <form action={forgive}><input type="hidden" name="id" value={t.id} /><button className="plain">Πάρτε την πίσω</button></form>}</div>
    </li>
  );
}

export default async function Page({ searchParams }: PageProps<'/admin/wireless'>) {
  await requireAdmin();
  const p = await searchParams, asked = one(p.player), player = /^[\da-f-]{36}$/.test(asked) ? asked : '', page = Math.max(0, Math.floor(+one(p.page)) || 0);
  const w = await wireless({ page, player }), to = (o: Record<string, string>) => `/admin/wireless?${new URLSearchParams(Object.entries({ player, page: '', ...o }).filter(([, v]) => v))}#said`;
  return (
    <>
      {w.on && !page && <Fresh every={10} />}
      <div className="head">
        <h1>Ασύρματος</h1>
        <p className={w.on ? 'live' : 'live none'} role="status">{!w.radio ? 'Ο ασύρματος είναι κλειστός' : w.on ? 'Ελέγχεται' : 'Δεν ελέγχεται'}</p>
      </div>
      <div className="forms">
        <form className="form" action={moderate}>
          <h2>Έλεγχος με AI <span className="soft">{w.moderate ? 'ενεργός' : 'ανενεργός'}</span></h2>
          <p className="soft">{w.moderate ? '' : 'Αν τον ενεργοποιήσετε: '}Ό,τι λένε οι οδηγοί γράφεται σε κείμενο και το ελέγχει AI. Οι βρισιές περνάνε. Προειδοποίηση φέρνουν μόνο η επίθεση σε παίκτη, το μίσος και οι ακραίες χυδαιότητες. Στην {STRIKES}η μέσα σε {SPAN} μέρες ο οδηγός δεν μιλάει για {OFF} μέρες, αλλά ακούει. Το κείμενο σβήνεται σε {KEEP} ώρες. Ήχος δεν κρατιέται.</p>
          <input type="hidden" name="to" value={w.moderate ? 'off' : 'on'} />
          <button className={w.moderate ? 'plain' : 'go'}>{w.moderate ? 'Απενεργοποίηση ελέγχου' : 'Ενεργοποίηση ελέγχου'}</button>
        </form>
      </div>
      {w.off.length > 0 && (
        <section>
          <h2>Δεν μιλάνε τώρα <span className="soft">{w.off.length}</span></h2>
          <ul className="list">{w.off.map((o) => (
            <li key={o.player} className="item cab">
              <Link className="plate" href={to({ player: o.player })} title="Μόνο όσα είπε αυτός ο παίκτης">{o.licence ?? '–'}</Link>
              <p>Ως {when(o.until)}<span className="soft small"> {o.strikes >= STRIKES ? `για ${o.strikes} προειδοποιήσεις` : 'από διαχειριστή'}</span></p>
              <div className="act"><form action={silence}><input type="hidden" name="id" value={o.player} /><input type="hidden" name="to" value="on" /><button className="plain">Να ξαναμιλάει</button></form></div>
            </li>
          ))}</ul>
        </section>
      )}
      <section>
        <h2>Προειδοποιήσεις <span className="soft">τις τελευταίες {SPAN} μέρες</span></h2>
        {w.strikes.length ? <ul className="list">{w.strikes.map((t) => <Said key={t.id} t={t} />)}</ul> : <p className="soft">Καμία.</p>}
      </section>
      <section id="said">
        <h2>Τι ειπώθηκε <span className="soft">τις τελευταίες {KEEP} ώρες</span></h2>
        {player && <p>Μόνο όσα είπε ένας παίκτης. <Link href="/admin/wireless#said">Δείξτε όλα</Link></p>}
        {w.talks.length ? <ul className="list">{w.talks.map((t) => <Said key={t.id} t={t} all />)}</ul> : <p className="soft">{w.on ? 'Τίποτα ακόμα.' : 'Τίποτα. Γράφεται μόνο όσο ο έλεγχος είναι ενεργός.'}</p>}
      </section>
      {(page > 0 || w.further) && <nav className="pick">{page > 0 && <Link href={to({ page: page > 1 ? String(page - 1) : '' })}>Νεότερα</Link>}{w.further && <Link href={to({ page: String(page + 1) })}>Παλιότερα</Link>}</nav>}
    </>
  );
}
