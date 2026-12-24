import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin';
import { BigMap } from './map';

export const metadata: Metadata = { title: 'Χάρτης' };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <div className="head"><h1>Χάρτης</h1></div>
      <BigMap />
    </>
  );
}
