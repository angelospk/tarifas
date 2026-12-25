import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin';
import { state } from '@/lib/city';
import { KINDS, holders } from '@/lib/codes';
import { barred } from '@/lib/player';
import { MOST, settled } from '@/lib/settings';
import { done, guesses } from '@/lib/stats';
import { EVER } from '@/lib/terms';
import { south as southward, wireless } from '../../actions';
import { Acts, Who } from '../player';
import { CLOCK, at } from '../say';
import { Fresh, Licences } from './forms';
import { type Cabbie, City } from './map';

export const metadata: Metadata = { title: 'Πόλη' };

export default async function Page() {
  await requireAdmin();
  const [{ licences, radio, south }, city, eta] = await Promise.all([settled(), state(), guesses()]), usual = city?.drivers.filter((d) => !d.paid).length || 0, extra = (city?.drivers.length || 0) - usual;
  const ids = city?.drivers.map((d) => d.id) || [], [has, rode, out] = await Promise.all([holders(ids), done(ids), barred()]), cabs = (city?.drivers || []).map((d): Cabbie => {
    const h = has.get(d.id), now = h?.now;
    return { ...d, rides: rode.get(d.id) || { all: 0, today: 0 }, bought: h?.bought || 0, pass: now ? { paid: now.kind === 'paid', kind: KINDS[now.kind], name: now.name, fine: now.fine, until: now.until } : null };
  });
  return (
    <>
      <div className="head">
        <h1>Πόλη</h1>
        <p className={city?.drivers.length ? 'live' : 'live none'} role="status">{!city ? 'Ο διακομιστής της πόλης δεν απαντάει' : `Οδηγούν δωρεάν ${usual} από ${city.licences}${extra ? `, και ${extra} με κωδικό` : ''}, περιμένουν ${city.waiting}`}</p>
      </div>
      <div className="forms">
        <Licences now={licences} most={MOST} right={eta} />
        <form className="form" action={wireless}>
          <h2>Ασύρματος <span className="soft">{radio ? 'ανοιχτός' : 'κλειστός'}</span></h2>
          <p className="soft">{radio ? 'Οι οδηγοί μιλούν μεταξύ τους με τη φωνή τους, ένας κάθε φορά. Τους ακούν και όσοι περιμένουν στην ουρά ή τον ανοίξουν από την αρχική σελίδα, κι εσείς με το κουμπί κάτω δεξιά. Όποιον βάλουν τρεις σε σίγαση, δεν μιλάει για 10 λεπτά. Αν τον κλείσετε, κόβεται αμέσως σε όλους.' : 'Οι οδηγοί θα μπορούν να μιλούν μεταξύ τους με τη φωνή τους, και θα τους ακούν και όσοι περιμένουν στην ουρά ή τον ανοίξουν από την αρχική σελίδα. Όσο είναι κλειστός δεν αναφέρεται πουθενά στο παιχνίδι.'}</p>
          <input type="hidden" name="to" value={radio ? 'off' : 'on'} />
          <button className={radio ? 'plain' : 'go'}>{radio ? 'Κλείστε τον' : 'Ανοίξτε τον'}</button>
        </form>
        <form className="form" action={southward}>
          <h2>Νότια προάστια <span className="soft">{south ? 'ανοιχτά' : 'κλειστά'}</span></h2>
          <p className="soft">{south ? 'Όποιος ανοίγει το παιχνίδι οδηγεί ως τον Πειραιά και τη Γλυφάδα. Αν τα κλείσετε, όσοι οδηγούν ήδη εκεί συνεχίζουν ώσπου να ξανανοίξουν τη σελίδα.' : 'Ο Πειραιάς, η Γλυφάδα και ό,τι είναι ανάμεσα ανοίγουν μόνο με τον σύνδεσμο tarifas.cab/?notia.'}</p>
          <input type="hidden" name="to" value={south ? 'off' : 'on'} />
          <button className={south ? 'plain' : 'go'}>{south ? 'Κλείστε τα' : 'Ανοίξτε τα για όλους'}</button>
        </form>
      </div>
      <City drivers={cabs} radio={!!radio} south={south} />
      {out.length > 0 && <section>
        <h2>Αποκλεισμένοι <span className="soft">{out.length}</span></h2>
        <ul className="list">{out.map((o) => (
          <li key={o.player} className="item">
            <p><Who id={o.player}>Παίκτης {o.player.slice(0, 8)}</Who>, {o.until >= EVER ? 'για πάντα' : `ως ${at(o.until, { day: 'numeric', month: 'short', ...CLOCK })}`}</p>
            <Acts id={o.player} banned={o.until} only="banned" />
          </li>
        ))}</ul>
      </section>}
      <Fresh />
    </>
  );
}
