'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Desk } from '@/src/game/desk.js';
import type { BASE } from '@/src/game/wire.js';

type Now = { on: boolean; up: boolean; silent: boolean; theirs: number | typeof BASE | null; why?: string; mine: number | false; ears: number; note: string };
const LATELY = 120_000; // milliseconds: a number goes on to another driver, so after a while it may not be who spoke any more
const voice = async () => {
  const r = await fetch('/admin/voice', { cache: 'no-store' });
  return r.ok ? r.text() : null;
};

/** What the drivers say to each other, live, and it goes on from one page of /admin to the next, also where the browser loads that one anew. Nothing of it is kept. Whoever holds the button speaks to all of them. */
export function Listen() {
  const router = useRouter(), set = useRef<Desk>(null), [now, tell] = useState<Now | null>(null), [last, keep] = useState<number | null>(null), theirs = now?.theirs;
  useEffect(() => {
    let left = false;
    void import('@/src/game/desk.js').then(({ Desk }) => { // not above: it wants the address of the page, and the server has none
      if (left) return;
      const l = (set.current ??= new Desk(voice)) as Desk & Now;
      l.show = () => (tell({ on: l.on, up: l.up, silent: l.silent, theirs: l.theirs, why: l.why, mine: l.mine, ears: l.ears, note: l.note }), typeof l.theirs === 'number' && keep(l.theirs));
      l.gone = () => router.refresh(); // somebody has switched it off
      l.back();
      l.show();
    });
    const let_go = () => void set.current?.release(); // of the button, wherever the finger is by then
    const wake = () => set.current?.wake(), leave = () => set.current?.leave();
    addEventListener('blur', let_go);
    addEventListener('click', wake, true), addEventListener('keydown', wake, true);
    addEventListener('pagehide', leave);
    return () => {
      left = true;
      removeEventListener('blur', let_go);
      removeEventListener('click', wake, true), removeEventListener('keydown', wake, true);
      removeEventListener('pagehide', leave);
      set.current?.turn(false);
    };
  }, [router]);
  useEffect(() => {
    if (theirs || !last) return;
    const t = setTimeout(() => keep(null), LATELY);
    return () => clearTimeout(t);
  }, [theirs, last]);
  if (!now) return null;
  const { on, up, silent, why, mine, ears, note } = now, press = () => void set.current?.press(), release = () => void set.current?.release();
  const says = mine ? (ears ? `Σας ακούν ${ears}` : 'Δεν σας ακούει κανείς') : note || (!on ? why : !up ? 'Συνδεόμαστε…' : silent ? 'Πατήστε οπουδήποτε για να ακούσετε' : typeof theirs === 'string' ? 'Μιλάει το κέντρο' : last ? <>{theirs ? 'Μιλάει' : 'Τελευταίο μίλησε'} το <Link href={`/admin/city#taxi-${last}`}>ταξί {last}</Link></> : 'Τώρα δεν μιλάει κανείς');
  return (
    <div className="listen" data-now={mine ? 'mine' : !on ? 'off' : theirs ? 'theirs' : 'on'}>
      {says && <p role="status">{says}</p>}
      <button type="button" onClick={() => set.current?.turn(!on)}>{on ? 'Σταματήστε' : 'Ακούστε τον ασύρματο'}</button>
      <button
        type="button" className="hold" title="Σας ακούν όλοι οι οδηγοί με ανοιχτό ασύρματο. Στο παιχνίδι γράφει «Κέντρο»."
        onPointerDown={(e) => e.button || (e.currentTarget.setPointerCapture(e.pointerId), press())} onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), e.repeat || press())} onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && release()} onBlur={release}
      >Κρατήστε και μιλήστε</button>
    </div>
  );
}
