import type { Metadata } from 'next';
import { connection } from 'next/server';
import { maybeDb } from '@/lib/db';
import { reach, type Reach } from '@/lib/reach';
import { current } from '@/lib/settings';
import { MAIL, shared } from '@/lib/site';
import { H, W, shelters } from '@/src/world/posters.js';
import { HOURS, PRICE, SECS, SHARE } from './offer';
import stop from './stop.avif';

const COST = `${PRICE}\u00a0€ + ΦΠΑ`;
export const metadata: Metadata = shared('Διαφημιστείτε στο Ταρίφας: ραδιόφωνο και στάσεις', `Η διαφήμισή σας στα ραδιόφωνα των ταξί και στις στάσεις της πόλης, μέσα στο παιχνίδι. ${COST} για ${HOURS} ώρες. Πόσοι οδηγούν, πόσοι ακούν, και πώς γίνεται.`, '/diafimistite');

/** What an email needs so that nobody has to ask for the rest. */
const LETTER = `mailto:${MAIL}?${Object.entries({
  subject: 'Διαφήμιση στο Ταρίφας',
  body: ['Επωνυμία:', 'ΑΦΜ:', 'ΔΟΥ:', 'Διεύθυνση:', '', 'Σύνδεσμος που θα ανοίγει:', 'Έναρξη, μέρα και ώρα:', '', `Μαζί στέλνω την εικόνα (${W} × ${H}) και την ηχογράφηση (MP3, ως ${SECS} δευτερόλεπτα).`].join('\r\n'),
}).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;

const num = (n: number) => Math.round(n).toLocaleString('el'), athens = { timeZone: 'Europe/Athens' } as const;
const weekday = (d: string) => new Date(d + 'T12:00Z').toLocaleDateString('el', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });

/** How many drive. Every number stands beside its bar, so nobody has to point at one. */
function Drivers({ r: { at, now, day, days } }: { r: Reach }) {
  const top = Math.max(...days.map((d) => d.players));
  return (
    <>
      <h2>Πόσοι οδηγούν</h2>
      <p>Τις τελευταίες 24 ώρες:</p>
      <dl className="sums">
        <div><dt>οδηγοί</dt><dd>{num(day.players)}</dd></div>
        <div><dt>ώρες στο τιμόνι</dt><dd>{num(day.hours)}</dd></div>
        {day.most > 0 && <div><dt>μαζί, το πολύ</dt><dd>{num(day.most)}</dd></div>}
      </dl>
      {days.length > 1 && (
        <table className="bars">
          <caption>Οδηγοί ανά ημέρα</caption>
          <tbody>{days.map((d, i) => <tr key={d.day}><th scope="row">{i === days.length - 1 ? 'Σήμερα' : weekday(d.day)}</th><td><i style={{ width: `${(d.players / top) * 100}%` }} /></td><td>{num(d.players)}</td></tr>)}</tbody>
        </table>
      )}
      <p className="small">Μετρήθηκαν στις {new Date(at).toLocaleTimeString('el', { ...athens, hour: '2-digit', minute: '2-digit', hour12: false })}{now > 1 && `, με ${num(now)} ταξί στον δρόμο`}. Κάθε οδηγός μετράει μία φορά.</p>
    </>
  );
}
/** How the adverts on the radio do. */
const Radio = ({ r: { ads, curious } }: { r: Reach }) => (
  <>
    <h2>Πώς πάνε οι διαφημίσεις στο ραδιόφωνο</h2>
    <p>Τόσα έκανε η καθεμιά στο τελευταίο της εικοσιτετράωρο. Ονόματα δεν λέμε, ούτε το δικό σας θα πούμε.</p>
    <table>
      <thead><tr><td /><td>Ακούσματα</td><td>Οδηγοί</td><td>Κλικ</td></tr></thead>
      <tbody>{ads.map((a) => <tr key={a.n}><th scope="row">Διαφήμιση {a.n}</th><td>{num(a.heard)}</td><td>{num(a.people)}</td><td>{a.opened === null ? '–' : num(a.opened)}</td></tr>)}</tbody>
    </table>
    <p>Άκουσμα μετράει μόνο όταν ακουστεί ολόκληρη. Κλικ είναι οι οδηγοί που άνοιξαν τον σύνδεσμο.{!!curious && ` Από όσους την άκουσαν ως το τέλος, τον άνοιξε το ${num(curious * 100)}%.`}</p>
    <p>Για τις στάσεις δεν έχουμε νούμερα. Ποιος κοίταξε δεν το μετράμε, και καλύτερα να κοιτάει μπροστά του.</p>
  </>
);

export default async function Page() {
  await connection(); // the numbers are those of this minute
  const { south, breaks } = await current(), all = shelters(south), r = (await maybeDb().catch(() => null)) && (await reach());
  return (
    <main>
      <h1>Διαφημιστείτε στο Ταρίφας</h1>
      <p>Το Ταρίφας είναι παιχνίδι στον browser. Οι παίκτες οδηγούν ταξί στην αληθινή Αθήνα, όλοι στην ίδια πόλη. Περνούν από στάσεις και ακούν ραδιόφωνο. Και στα δύο χωράει η διαφήμισή σας.</p>
      <img src={stop.src} width={stop.width} height={stop.height} alt="Στάση λεωφορείου μέσα στο παιχνίδι, με φωτεινή πινακίδα που γράφει «Διαθέσιμος χώρος»" />
      <section className="deal">
        <h2>{COST} για {HOURS}{'\u00a0'}ώρες</h2>
        <ul>
          <li><b>Ραδιόφωνο.</b> Παίζετε κάθε {breaks} λεπτά σε όλα τα ταξί που το έχουν ανοιχτό. Όσο ακούγεστε, το όνομα και ο σύνδεσμός σας είναι στην οθόνη.</li>
          <li><b>Στάσεις.</b> Η εικόνα σας μπαίνει στο {SHARE}% τους, σε όλη την πόλη: {num((all * SHARE) / 100)} από τις {num(all)}.</li>
        </ul>
        <p><a className="go" href={LETTER}>Στείλτε μας email</a></p>
      </section>
      {!!r?.day.players && <Drivers r={r} />}
      {!!r?.ads.length && <Radio r={r} />}
      <h2>Πώς γίνεται</h2>
      <ol>
        <li>Μας στέλνετε στο <a href={LETTER}>{MAIL}</a>:
          <ul>
            <li>μια εικόνα για τις στάσεις: όρθια, {W} × {H} pixel, PNG ή JPEG</li>
            <li>μια ηχογράφηση για το ραδιόφωνο: MP3, ως {SECS} δευτερόλεπτα. Ο ήχος να είναι καθαρός, ραδιόφωνο τον κάνουμε εμείς</li>
            <li>τον σύνδεσμο που θα ανοίγει</li>
            <li>πότε θέλετε να ξεκινήσει</li>
            <li>στοιχεία τιμολόγησης: επωνυμία, ΑΦΜ, ΔΟΥ, διεύθυνση</li>
          </ul>
        </li>
        <li>Σας στέλνουμε τιμολόγιο με οδηγίες πληρωμής.</li>
        <li>Μόλις πληρωθεί, βγαίνετε στον αέρα. Στο τέλος σας λέμε πόσοι σας άκουσαν και πόσοι άνοιξαν τον σύνδεσμο.</li>
      </ol>
      <p>Ό,τι δεν ταιριάζει στο παιχνίδι μπορεί να το αρνηθούμε. Τότε δεν πληρώνετε τίποτα.</p>
      <p><a className="go" href={LETTER}>Στείλτε μας email</a> <a href="/?via=diafimistite">Δείτε πρώτα το παιχνίδι</a></p>
    </main>
  );
}
