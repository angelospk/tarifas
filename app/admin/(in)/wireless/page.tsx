import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import { requireAdmin } from '@/lib/admin';
import { moment } from '@/lib/crowd';
import { found } from '@/lib/find';
import { KEEP, OFF, SPAN, STRIKES, type Kind, type Talk, transcript, wireless } from '@/lib/moderate';
import { forgive, moderate, silence } from '../../actions';
import { Fresh } from '../fresh';
import { CLOCK, at } from '../say';

export const metadata: Metadata = { title: 'Ασύρματος' };
const KIND: Record<Kind, string> = { attack: 'Επίθεση σε παίκτη', hate: 'Μίσος', filth: 'Χυδαιότητα' };
const when = (t: number) => at(t, { day: 'numeric', month: 'short', ...CLOCK }), day = (t: number) => at(t, { weekday: 'long', day: 'numeric', month: 'long' });
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const PAUSE = 5 * 60e3; // after so long it is another conversation

const to = (o: Record<string, string | number>) => `/admin/wireless?${new URLSearchParams(Object.entries(o).filter(([, v]) => v).map(([k, v]) => [k, String(v)]))}#${o.at ? 'here' : 'log'}`;
/** What everybody said before and after it. */
const around = (t: Talk) => to({ at: t.at, on: t.id });

/** Something that somebody said, on one line. The time leads to what was said around it, the number of the cab to all that this player said. */
function Line({ t, q = '', here, apart, children }: { t: Talk; q?: string; here?: boolean; apart?: boolean; children?: ReactNode }) {
  return (
    <li id={here ? 'here' : undefined} className={['line', t.strike && t.counts && 'struck', here && 'here', apart && 'apart'].filter(Boolean).join(' ')}>
      <Link className="time" href={around(t)} title="Τι ειπώθηκε πριν και μετά">{children ? when(t.at) : <>{at(t.at, CLOCK)}<span>{at(t.at, { second: 'numeric' }).padStart(3, ':0')}</span></>}</Link>
      <Link className="plate free" href={to({ player: t.player })} title="Μόνο όσα είπε αυτός ο παίκτης">{t.licence}</Link>
      <div>
        {t.text ? found(t.text, q).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : s)) : <span className="soft">{t.trouble ? `Δεν γράφτηκε: ${t.trouble}` : `Το κείμενο και η κουβέντα έχουν σβηστεί, κρατιούνται ${KEEP} ώρες.`}</span>}
        {t.text && t.trouble && <span className="soft"> Δεν ελέγχθηκε: {t.trouble}</span>}
        {t.strike && <span className="why"><b>{KIND[t.strike]}</b> {t.why}{!t.counts && ' Δεν μετράει.'}</span>}
        {children}
      </div>
      <span className="secs">{Math.max(1, Math.round(t.secs))}″</span>
    </li>
  );
}

export default async function Page({ searchParams }: PageProps<'/admin/wireless'>) {
  await requireAdmin();
  const p = await searchParams, asked = one(p.player), player = /^[\da-f-]{36}$/.test(asked) ? asked : '', page = Math.max(0, Math.floor(+one(p.page)) || 0), q = one(p.q).trim().slice(0, 80), on = one(p.on);
  const only = (['strikes', 'unchecked'] as const).find((o) => o === one(p.only)), look = { q, only: only || '', player };
  if (p.time !== undefined) redirect(to({ ...look, at: moment(one(p.time)) || 0 })); // from the form, which cannot say it in any other way
  const then = +one(p.at) > 0 && +one(p.at) < 1e14 ? +one(p.at) : undefined, gone = then !== undefined && then < Date.now() - KEEP * 3600e3;
  const [w, log] = await Promise.all([wireless(), transcript({ player, text: q, only, at: then, page })]), said = log.talks, looking = !!(q || only || player);
  const cut = !then || gone || said.some((t) => t.id === on) ? -1 : said.filter((t) => t.at <= then).length, mark = then && <li id="here" className="day here">{when(then)}</li>; // where that moment lies between the lines
  const local = (t: number) => new Date(t).toLocaleString('sv', { timeZone: 'Europe/Athens' }).slice(0, 16).replace(' ', 'T'), taxi = player && [...said, ...w.strikes].find((t) => t.player === player)?.licence;
  return (
    <>
      {w.on && !page && !then && <Fresh every={10} />}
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
        {w.strikes.length ? (
          <ul className="log strikes">{w.strikes.map((t) => (
            <Line key={t.id} t={t}>
              <span className="act">
                {t.nth > 0 && <span className="soft">{t.nth}η από {STRIKES}</span>}
                {t.text && <Link href={around(t)}>Η κουβέντα</Link>}
                {t.counts && <form action={forgive}><input type="hidden" name="id" value={t.id} /><button>Πάρτε την πίσω</button></form>}
              </span>
            </Line>
          ))}</ul>
        ) : <p className="soft">Καμία.</p>}
      </section>
      <section id="log">
        <h2>Τι ειπώθηκε <span className="soft">τις τελευταίες {KEEP} ώρες</span></h2>
        <form className="look" action="/admin/wireless" key={JSON.stringify([look, then])}>
          <input type="search" name="q" defaultValue={q} placeholder="Λέξεις" aria-label="Λέξεις" />
          <select name="only" defaultValue={only || ''} aria-label="Ποιες γραμμές"><option value="">Όλα</option><option value="strikes">Με προειδοποίηση</option><option value="unchecked">Χωρίς έλεγχο</option></select>
          <label>Στις <input type="datetime-local" name="time" defaultValue={then ? local(then) : ''} /></label>
          {player && <input type="hidden" name="player" value={player} />}
          <button className="plain">Βρες</button>
        </form>
        <p className="soft small" role="status">
          {then ? `Γύρω από ${when(then)}, με τη σειρά που ειπώθηκαν` : log.of === 1 ? 'Μία γραμμή' : `${log.of} γραμμές, οι τελευταίες πρώτες`}{player && `, μόνο ${taxi ? `το ταξί ${taxi}` : 'ένας παίκτης'}`}.
          {(looking || then || page > 0) && <> <Link href="/admin/wireless#log">Δείξτε όλα</Link></>}
        </p>
        {gone && <p id="here">Το κείμενο από τότε έχει σβηστεί. Κρατιέται {KEEP} ώρες.</p>}
        {then && log.sooner && <p className="more"><Link href={to({ ...look, at: said[0].at })}>Πιο πριν</Link></p>}
        {!said.length && !gone && <p className="soft">{looking || then ? 'Δεν βρέθηκε τίποτα.' : w.on ? 'Τίποτα ακόμα.' : 'Τίποτα. Γράφεται μόνο όσο ο έλεγχος είναι ενεργός.'}</p>}
        <ul className="log">{said.map((t, i) => {
          const last = said[i - 1], next = last && day(last.at) === day(t.at);
          return (
            <Fragment key={t.id}>
              {!next && <li className="day">{day(t.at)}</li>}
              {i === cut && mark}
              <Line t={t} q={q} here={t.id === on} apart={next && !looking && Math.abs(t.at - last.at) > PAUSE} />
            </Fragment>
          );
        })}{said.length > 0 && cut === said.length && mark}</ul>
        {then ? log.later && <p className="more"><Link href={to({ ...look, at: said[said.length - 1].at })}>Πιο μετά</Link></p>
          : (log.later || log.sooner) && <nav className="pick">{log.later && <Link href={to({ ...look, page: page - 1 })}>Νεότερα</Link>}{log.sooner && <Link href={to({ ...look, page: page + 1 })}>Παλιότερα</Link>}</nav>}
      </section>
    </>
  );
}
