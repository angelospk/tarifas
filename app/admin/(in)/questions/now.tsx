'use client';
import { useActionState } from 'react';
import { headlines } from '../../actions';

/** Reads the news at once, without waiting for the three hours to pass. */
export function Now() {
  const [said, act, busy] = useActionState(headlines, null);
  return (
    <form className="made" style={{ marginTop: 0 }} action={act}>
      <p className={'note' + (said?.error ? ' bad' : '')} role="status">{busy ? 'Συνήθως θέλει κάτω από ένα λεπτό.' : said?.error || said?.ok}</p>
      <button className="plain" disabled={busy}>{busy ? 'Διαβάζει…' : 'Διάβασε τις ειδήσεις τώρα'}</button>
    </form>
  );
}
