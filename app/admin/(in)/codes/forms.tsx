'use client';
import { useActionState, useState } from 'react';
import { HOURS, NAME } from '@/src/game/fine.js';
import { giveCodes } from '../../actions';

// lib/codes.ts has the same lists and checks what comes. It cannot be imported here: it brings the database along
const KINDS = [['friend', 'Φίλος'], ['press', 'Δημοσιογράφος'], ['gift', 'Δώρο'], ['prize', 'Για τον πρώτο που θα τον γράψει'], ['test', 'Δοκιμή']];
const SPANS = [['4', '4 ώρες'], ['24', '24 ώρες'], ['48', '48 ώρες'], ['72', '3 μέρες'], ['168', '1 εβδομάδα'], ['720', '30 μέρες'], ['8760', '1 χρόνος']];

export function Give() {
  const [told, act, busy] = useActionState(giveCodes, null), codes = told && 'codes' in told ? told.codes : undefined;
  return (
    <form className="form" action={act}>
      <h2>Καινούργιος κωδικός</h2>
      <div className="row">
        <label style={{ flexBasis: 220 }}>Για ποιον είναι<input name="name" maxLength={60} required autoComplete="off" /></label>
        <label>Είδος<select name="kind">{KINDS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
        <label>Τι παίρνει<select name="fine" onChange={(e) => (e.currentTarget.form!.hours.value = e.currentTarget.value ? HOURS : 24)}><option value="">Απλό πάσο</option><option value="on">{NAME}</option></select></label>
      </div>
      <div className="row">
        <label>Ισχύει, από την πρώτη χρήση<select name="hours" defaultValue="24">{SPANS.map(([h, name]) => <option key={h} value={h}>{name}</option>)}</select></label>
        <label style={{ flex: '0 1 110px' }}>Πόσοι<input name="n" type="number" min={1} max={50} defaultValue={1} /></label>
        <button className="go" disabled={busy}>{busy ? 'Φτιάχνεται…' : 'Φτιάξτε'}</button>
      </div>
      <div className={'note' + (told?.error ? ' bad' : '')} role="status">{told?.error || told?.ok}{codes && <p className="made">{codes.map((c) => <b key={c} className="key">{c}</b>)}<Copy text={codes.join('\n')}>{codes.length > 1 ? 'Αντιγραφή όλων' : 'Αντιγραφή'}</Copy></p>}</div>
    </form>
  );
}
export function Copy({ text, children }: { text: string; children: React.ReactNode }) {
  const [done, set] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      set(true);
      setTimeout(() => set(false), 2500);
    } catch {
      prompt('Αντιγράψτε το', text); // the browser keeps the clipboard to itself
    }
  };
  return <button type="button" className="plain" onClick={copy}>{done ? 'Αντιγράφηκε' : children}</button>;
}
