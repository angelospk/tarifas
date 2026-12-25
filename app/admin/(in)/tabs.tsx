'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** Each with its pages. The first one opens with the tab. What a new page shows and does gets a tool in lib/mcp.ts in the same pull request, see README.md. */
const TABS: [name: string, pages: [to: string, name: string][]][] = [
  ['Σύνοψη', [['/admin', 'Σύνοψη']]],
  ['Παίκτες', [['/admin/players', 'Παίκτες']]],
  ['Πόλη', [['/admin/city', 'Χάρτης και οδηγοί'], ['/admin/wireless', 'Ασύρματος'], ['/admin/updates', 'Νέα του παιχνιδιού']]],
  ['Χρήματα', [['/admin/money', 'Έσοδα και κέρδος'], ['/admin/codes', 'Κωδικοί']]],
  ['Κουβέντες', [['/admin/stories', 'Ιστορίες'], ['/admin/questions', 'Ερωτήσεις']]],
  ['Διαφημίσεις', [['/admin/ads', 'Στάσεις'], ['/admin/radio', 'Ραδιόφωνο']]],
  ['Claude', [['/admin/claude', 'Claude']]],
];

const PAUSE = 60; // milliseconds that the mouse has to stay
/** Fetches its page as soon as the mouse or a finger is on it, so that most of the time it is there by the press. */
function To({ to, on, children }: { to: string; on?: 'page'; children: string }) {
  const [near, come] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined), leave = () => (clearTimeout(t.current), come(false));
  useEffect(() => () => clearTimeout(t.current), []);
  return <Link href={to} aria-current={on} prefetch={near && !on ? true : null} onPointerEnter={() => (t.current = setTimeout(() => come(true), PAUSE))} onPointerDown={() => come(true)} onFocus={() => come(true)} onPointerLeave={leave} onBlur={leave}>{children}</Link>;
}
export function Tabs() {
  const at = usePathname(), row = useRef<HTMLElement>(null);
  useEffect(() => { const r = row.current, on = r?.querySelector<HTMLElement>('[aria-current]'); if (r && on) r.scrollLeft = on.offsetLeft - r.offsetLeft - (r.clientWidth - on.offsetWidth) / 2; }, [at]); // on a phone they go sideways
  return <nav className="tabs" ref={row}>{TABS.map(([name, pages]) => <To key={name} to={pages[0][0]} on={pages.some(([to]) => to === at) ? 'page' : undefined}>{name}</To>)}</nav>;
}
/** The pages of the tab that is open, if it has more than one. */
export function Pages() {
  const at = usePathname(), pages = TABS.find(([, l]) => l.some(([to]) => to === at))?.[1] || [];
  return pages.length > 1 && <nav className="pages">{pages.map(([to, name]) => <To key={to} to={to} on={to === at ? 'page' : undefined}>{name}</To>)}</nav>;
}
