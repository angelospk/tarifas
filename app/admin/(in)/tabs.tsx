'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [['/admin', 'Στατιστικά'], ['/admin/city', 'Πόλη'], ['/admin/map', 'Χάρτης'], ['/admin/questions', 'Ερωτήσεις'], ['/admin/news', 'Επικαιρότητα'], ['/admin/stories', 'Ιστορίες'], ['/admin/codes', 'Κωδικοί'], ['/admin/ads', 'Στάσεις'], ['/admin/radio', 'Ραδιόφωνο'], ['/admin/claude', 'Claude']];

export function Tabs() {
  const at = usePathname();
  return <nav>{TABS.map(([to, name]) => <Link key={to} href={to} aria-current={at === to ? 'page' : undefined}>{name}</Link>)}</nav>;
}
