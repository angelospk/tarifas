import type { Day } from '@/lib/money';
import { Columns } from './charts';
import { cents, dayName, euro } from './say';

/** What came in and what was left of it, day by day. */
export function Cash({ list, since }: { list: Day[]; since: string | null }) {
  const ends = [dayName(list[0].day), dayName(list.at(-1)!.day)], of = (d: Day, n: number) => (since && d.day >= since ? Math.round(n * 100) / 100 : null);
  return (
    <div className="two">
      <Columns title="Έσοδα την ημέρα" sub="Όσα πλήρωσαν οι παίκτες" data={list.map((d) => ({ at: dayName(d.day), n: of(d, d.paid), more: d.sold ? (d.sold === 1 ? '1 πληρωμή' : `${d.sold} πληρωμές`) : undefined }))} unit={euro} ends={ends} />
      <Columns title="Κέρδος την ημέρα" sub="Χωρίς ΦΠΑ, Stripe, Claude, φωνή και διακομιστή" data={list.map((d) => ({ at: dayName(d.day), n: of(d, d.profit), more: since && d.day >= since ? `Έσοδα ${cents(d.paid)}, έξοδα ${cents(d.paid - d.profit)}` : undefined }))} unit={euro} ends={ends} />
    </div>
  );
}
