'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Listener } from '@/src/game/wireless.js';

type Now = { on: boolean; up: boolean; theirs: number | null; why?: string };
const LATELY = 120_000; // milliseconds: a number goes on to another driver, so after a while it may not be who spoke any more

/** What the drivers say to each other, live, and it goes on from one page of /admin to the next. Nothing of it is kept. */
export function Listen() {
  const router = useRouter(), set = useRef<Listener>(null), [now, tell] = useState<Now | null>(null), [last, keep] = useState<number | null>(null), theirs = now?.theirs;
  useEffect(() => {
    let left = false;
    void import('@/src/game/wireless.js').then(({ Listener }) => { // not above: it wants the address of the page, and the server has none
      if (left) return;
      const l = (set.current ??= new Listener()) as Listener & Now;
      l.show = () => (tell({ on: l.on, up: l.up, theirs: l.theirs, why: l.why }), l.theirs && keep(l.theirs));
      l.gone = () => router.refresh(); // somebody has switched it off
      l.show();
    });
    return () => {
      left = true;
      set.current?.turn(false);
    };
  }, [router]);
  useEffect(() => {
    if (theirs || !last) return;
    const t = setTimeout(() => keep(null), LATELY);
    return () => clearTimeout(t);
  }, [theirs, last]);
  if (!now) return null;
  const { on, up, why } = now;
  return (
    <div className="listen" data-now={!on ? 'off' : theirs ? 'theirs' : 'on'}>
      {(on || why) && <p role="status">{!on ? why : !up ? 'Συνδεόμαστε…' : last ? <>{theirs ? 'Μιλάει' : 'Τελευταίο μίλησε'} το <Link href={`/admin/city#taxi-${last}`}>ταξί {last}</Link></> : 'Τώρα δεν μιλάει κανείς'}</p>}
      <button type="button" onClick={() => set.current?.turn(!on)}>{on ? 'Σταματήστε' : 'Ακούστε τον ασύρματο'}</button>
    </div>
  );
}
