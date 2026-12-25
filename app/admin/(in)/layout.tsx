import { requireAdmin } from '@/lib/admin';
import { settled } from '@/lib/settings';
import { leave } from '../actions';
import { Listen } from './listen';
import { Going } from './going';
import { Card } from './player';
import { Pages, Tabs } from './tabs';

export default async function Inside({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { radio } = await settled();
  return (
    <>
      <Going />
      <header className="bar">
        <strong>ΤΑΡΙΦΑΣ</strong>
        <Tabs />
        <form action={leave}><button>Έξοδος</button></form>
      </header>
      <Pages />
      <main className="page">{children}</main>
      <Card />
      {!!radio && <Listen />}
    </>
  );
}
