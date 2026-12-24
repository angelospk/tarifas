'use client';
import { useActionState } from 'react';
import { enter } from '../actions';

export function Login({ to }: { to: string }) {
  const [error, act, busy] = useActionState(enter, null);
  return (
    <form className="form" action={act}>
      <input type="hidden" name="to" value={to} />
      <label>Κωδικός<input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
      <button className="go" disabled={busy}>Είσοδος</button>
      {error && <p className="note bad" role="alert">{error}</p>}
    </form>
  );
}
