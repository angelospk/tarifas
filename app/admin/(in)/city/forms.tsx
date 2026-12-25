'use client';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';
import { license } from '../../actions';

/** right: how often the waiting time that people in the queue were told came true. */
export function Licences({ now, most, right }: { now: number; most: number; right: { n: number; right: number } }) {
  const [told, act, busy] = useActionState(license, null);
  return (
    <form className="form" action={act}>
      <h2>Δωρεάν άδειες</h2>
      <p className="soft">Πόσοι παίζουν δωρεάν μαζί, από 1 ως {most}. Όσοι έχουν κωδικό δεν μετράνε σε αυτές, και οι υπόλοιποι περιμένουν στην ουρά. Αν τις λιγοστέψετε, όσοι οδηγούν ήδη συνεχίζουν.{right.n > 0 && ` Τις τελευταίες 30 μέρες ο χρόνος που είδαν στην ουρά βγήκε σωστός ${right.right} ${right.right === 1 ? 'φορά' : 'φορές'} στις ${right.n}.`}</p>
      <div className="take"><input type="number" name="licences" aria-label="Δωρεάν άδειες" min={1} max={most} required defaultValue={now} key={now} /><button className="go" disabled={busy}>Αποθήκευση</button></div>
      <p className={'note' + (told?.error ? ' bad' : '')} role="status">{told?.error || told?.ok}</p>
    </form>
  );
}
/** How many wait, and what the drivers have paid and driven, changes by itself: the page asks again while it is being looked at. The map asks for the cabs more often, and for the page when there is a new one. */
export function Fresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.hidden || document.activeElement?.tagName === 'INPUT' || router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
