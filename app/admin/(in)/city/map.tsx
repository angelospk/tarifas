'use client';
import { useEffect, useRef, useState } from 'react';
import type { Driver, Taxi } from '@/lib/city';
import type { Done } from '@/lib/stats';
import { NAME } from '@/src/game/fine.js';
import { send, stand } from '@/src/game/sent.js';
import type { Overview } from '@/src/ui/overview.js';
import { expel, silence } from '../../actions';
import { at, euro, n1 } from '../say';
import { Sure } from '../stories/sure';

const EVERY = 2000;
type Spot = { x: number; z: number; h: number; street: string };
/** rides: those they have brought to their end. bought: the cents they have paid so far. pass: the one they drive with now, bought or given. */
export type Cabbie = Driver & { rides: Done; bought: number; pass: { paid: boolean; kind: string; name: string | null; fine: boolean; until: number } | null };
type Picked = { taxi?: number; event?: number; x?: number; z?: number; spot?: Spot | null } | null;
type Event = { id: number; kind: 'market' | 'march'; title: string; where: string; shut: number; open: number; mid: { x: number; z: number } };

const mins = (ms: number) => { const m = Math.max(1, Math.round(ms / 60_000)); return m === 1 ? '1 λεπτό' : `${m} λεπτά`; };
/** How many rides, and how many of them today. */
const rode = ({ all, today }: Done) => [!all ? 'Καμία κούρσα ακόμα' : all === 1 ? '1 κούρσα' : `${n1(all)} κούρσες`, !all ? '' : today < all ? `, ${today ? n1(today) : 'καμία'} σήμερα` : all === 1 ? ' σήμερα' : ', όλες σήμερα'];
const clock = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const when = (e: Event, now: number) => (now < e.shut ? `Ο δρόμος κλείνει σε ${mins(e.shut - now)}` : `Τώρα, για ${mins(e.open - now)} ακόμα`);
const does = (t: Taxi) => (t.away ? 'Έχασε τη σύνδεση' : t.idle ? 'Λείπει από το τιμόνι' : t.ride ? 'Με πελάτη' : 'Ελεύθερο');

/** From here an admin drives, in another tab. The place goes along in the browser, not in the address: a link that starts somewhere else would soon be everybody's. */
function Go({ spot, children }: { spot: Spot | null; children: string }) {
  if (!spot) return <p className="soft">Εδώ κοντά δεν υπάρχει ανοιχτός δρόμος για να ξεκινήσετε.</p>;
  return (
    <>
      <a className="go" href="/" target="_blank" onClick={() => send(spot)}>{children}</a>
      <p className="soft small">Ανοίγει το παιχνίδι σε άλλη καρτέλα. Χρειάζεστε ελεύθερη άδεια ή κωδικό, όπως όλοι.</p>
    </>
  );
}

/** Whether they have paid. Who drives for nothing and never has gets no sign. */
const Signs = ({ d: { bought, pass } }: { d: Cabbie }) => (
  <>
    {bought > 0 && <span className={pass?.paid ? 'kind paid' : 'kind'}>{pass?.paid ? 'Πλήρωσε' : 'Είχε πληρώσει'} {euro(bought / 100)}</span>}
    {pass && !pass.paid && <span className="kind">Δωρεάν κωδικός</span>}
    {pass?.fine && <span className="kind fine">{NAME}</span>}
  </>
);
/** The rest about the pass, in small letters. */
const lasts = ({ pass, paid }: Cabbie) => (pass ? [!pass.paid && `${pass.kind}${pass.name ? `: ${pass.name}` : ''}`, `πάσο ως ${at(pass.until, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}`] : [paid && 'με κωδικό']);

/** Somebody who drives: where and what they do, and what an admin can do about it. */
function Cab({ d, now, street, radio, show }: { d: Cabbie; now: Taxi; street: string; radio: boolean; show?: () => void }) {
  const [rides, ofToday] = rode(d.rides);
  return (
    <li className="item cab" id={`taxi-${d.licence}`}>
      <button className={'plate' + (now.idle || now.away ? '' : now.ride ? ' ride' : ' free')} disabled={!show} onClick={show} title="Στον χάρτη">{d.licence}</button>
      <div>
        <p className="q">{street || 'Μόλις ξεκινάει'}<Signs d={d} /></p>
        <p className="soft small" suppressHydrationWarning><b>{rides}</b>{ofToday} · {[does(now).replace(/^./, (c) => c.toLowerCase()), `οδηγεί ${mins(Date.now() - d.since)}`, ...lasts(d), radio && (d.quiet ? 'χωρίς δικαίωμα να μιλάει στον ασύρματο' : d.radio ? 'ασύρματος ανοιχτός' : 'ασύρματος κλειστός')].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="act">
        {radio && <form action={silence}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="to" value={d.quiet ? 'on' : 'off'} /><button className="plain">{d.quiet ? 'Να ξαναμιλάει στον ασύρματο' : 'Εκτός ασυρμάτου για μία μέρα'}</button></form>}
        <form action={expel}><input type="hidden" name="id" value={d.id} /><Sure ask={`Να χάσει την άδειά του το ταξί ${d.licence}; Μπορεί να ξαναμπεί στην ουρά.`}>Πάρτε την άδεια</Sure></form>
      </div>
    </li>
  );
}

/** Everything that goes on in the city right now, on the map of the game, and under it everybody who drives. drivers: who they are, as the server last said; the map asks more often where they are. south: with the streets of the southern suburbs, while they are open. */
export function City({ drivers, radio, south }: { drivers: Cabbie[]; radio: boolean; south: boolean }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<Overview | null>(null);
  const [state, setState] = useState<'' | 'ready' | 'broken'>(''), [taxis, setTaxis] = useState<Taxi[] | null>([]), [picked, setPicked] = useState<Picked>(null);
  useEffect(() => {
    let gone = false, t: ReturnType<typeof setInterval>;
    async function look() {
      if (document.hidden || !map.current) return;
      const res = await fetch('/admin/cabs').catch(() => null); // no line for a moment: the last picture stays
      if (!res?.ok || gone) return;
      const said = await res.json();
      if (said.taxis) map.current?.hear(said);
      setTaxis(said.taxis);
    }
    (async () => {
      const { Overview, streets } = await import('@/src/ui/overview.js'), nav = await streets(south);
      if (gone) return;
      map.current = new Overview(box.current!, nav, setPicked);
      setState('ready');
      t = setInterval(look, EVERY);
      document.addEventListener('visibilitychange', look);
      look();
    })().catch((e) => (console.warn('[map]', e), gone || setState('broken')));
    return () => {
      gone = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', look);
      map.current?.stop();
      map.current = null;
      box.current?.replaceChildren();
      setState('');
    };
  }, [south]);
  const m = map.current;
  if (m) m.picked = picked;
  const now = m?.now || 0, events: Event[] = m?.events || [], driving = taxis?.filter((d) => !d.idle && !d.away) || [];
  const taxi = picked?.taxi ? taxis?.find((d) => d.licence === picked.taxi) : null, event = picked?.event !== undefined ? events.find((e) => e.id === picked.event) : null;
  const cabbie = taxi && drivers.find((d) => d.licence === taxi.licence && d.since === taxi.since), payers = drivers.filter((d) => d.bought).length;
  const pick = (what: Picked, x: number, z: number) => (setPicked(what), m?.show(x, z));
  return (
    <>
      <section className="big">
        <div className="paper">
          <div ref={box} />
          {state !== 'ready' && <p className={state ? 'note bad' : 'soft'} role="status">{state ? 'Ο χάρτης δεν φόρτωσε. Ανανεώστε τη σελίδα.' : 'Φορτώνει ο χάρτης…'}</p>}
          {m && picked && (taxi || event || picked.x !== undefined) && (
            <section className="card" aria-live="polite" ref={(e) => void (map.current && (map.current.card = e))}>
              <button className="plain" aria-label="Κλείσιμο" onClick={() => setPicked(null)}>✕</button>
              {taxi ? (
                <>
                  <h2>Ταξί {taxi.licence}</h2>
                  {cabbie && <p className="marks"><Signs d={cabbie} /></p>}
                  <p>{does(taxi)}{!taxi.idle && !taxi.away && (Math.abs(taxi.v) < 0.5 ? ', σταματημένο' : `, ${Math.round(Math.abs(taxi.v) * 3.6)} χλμ./ώρα`)}<br />{taxi.at && m.street(...taxi.at)}</p>
                  {taxi.trip && (
                    <dl>
                      <dt>Αφετηρία</dt><dd>{taxi.trip.street || m.street(...taxi.trip.from)}</dd>
                      <dt>Προορισμός</dt><dd>{taxi.trip.name || m.street(...taxi.trip.to)}</dd>
                    </dl>
                  )}
                  <p className="soft small">Οδηγεί {mins(now - taxi.since)}{!cabbie && taxi.paid && ', με κωδικό'}. {cabbie && `${rode(cabbie.rides).join('')}. `}<a href={`#taxi-${taxi.licence}`}>Στη λίστα</a></p>
                  {taxi.at && <Go spot={stand(m.nav, ...taxi.at)}>Οδηγήστε δίπλα του</Go>}
                </>
              ) : event ? (
                <>
                  <h2>{event.title}</h2>
                  <p>{event.where[0].toUpperCase() + event.where.slice(1)}<br />{when(event, now)}</p>
                  <Go spot={stand(m.nav, event.mid.x, event.mid.z)}>Οδηγήστε εκεί κοντά</Go>
                </>
              ) : (
                <>
                  <h2>{picked.spot?.street || 'Εδώ'}</h2>
                  <Go spot={picked.spot || null}>Οδηγήστε από εδώ</Go>
                </>
              )}
            </section>
          )}
        </div>
        <aside>
          <p className={driving.length ? 'live' : 'live none'} role="status">{!taxis ? 'Ο διακομιστής της πόλης δεν απαντάει' : driving.length === 1 ? 'Οδηγεί 1 τώρα' : `Οδηγούν ${driving.length} τώρα`}</p>
          {m && <p>Στην πόλη είναι {clock(m.hour)}{m.rains && ' και βρέχει'}.</p>}
          <ul className="signs">
            <li><i className="free">7</i>Ελεύθερο ταξί</li>
            <li><i className="ride">7</i>Με πελάτη</li>
            <li><i>7</i>Λείπει ο οδηγός</li>
            <li><i className="shut" />Κλειστός δρόμος</li>
            <li><i className="crowd" />Ο κόσμος της πορείας</li>
            <li><i className="tram" />Τραμ</li>
          </ul>
          {events.length > 0 && (
            <section>
              <h2>Στους δρόμους</h2>
              <ul>{events.map((e) => <li key={e.id}><button onClick={() => pick({ event: e.id }, e.mid.x, e.mid.z)}><b>{e.title}</b> {e.where}<small>{when(e, now)}</small></button></li>)}</ul>
            </section>
          )}
          <p className="soft small">Πατήστε όπου θέλετε στον χάρτη για να οδηγήσετε από εκεί.</p>
        </aside>
      </section>
      {drivers.length > 0 && (
        <section>
          <h2>Στον δρόμο <span className="soft">{drivers.length}{payers > 0 && `, ${payers === 1 ? 'έχει πληρώσει 1' : `έχουν πληρώσει ${payers}`}`}</span></h2>
          <ul className="list">{[...drivers].sort((a, b) => +!!b.bought - +!!a.bought || a.licence - b.licence).map((d) => {
            const t = taxis?.find((x) => x.licence === d.licence && x.since === d.since) || d, place = t.at;
            return <Cab key={d.id} d={d} now={t} radio={radio} street={place ? (m ? m.street(...place) : 'Στον δρόμο') : ''} show={m && place ? () => (pick({ taxi: d.licence }, ...place), box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })) : undefined} />;
          })}</ul>
        </section>
      )}
    </>
  );
}
