import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { closed, isAdmin, onward } from '@/lib/admin';
import { Login } from './form';

export const metadata: Metadata = { title: 'Είσοδος' };

export default async function Page({ searchParams }: PageProps<'/admin/login'>) {
  const to = onward((await searchParams).to);
  if (await isAdmin()) redirect(to);
  return (
    <main className="login">
      <h1>ΤΑΡΙΦΑΣ</h1>
      {closed() ? (
        <p style={{ maxWidth: '42ch' }}>
          Η διαχείριση είναι κλειστή. Βάλτε έναν κωδικό με 10 χαρακτήρες και πάνω στο <code>ADMIN_PASSWORD</code>
          {process.env.VERCEL ? <>, και ένα <code>SESSION_SECRET</code> με 32 και πάνω, στις ρυθμίσεις του Vercel.</> : <>, στο αρχείο <code>.env.keys</code>, και φορτώστε ξανά τη σελίδα.</>}
        </p>
      ) : <Login to={to} />}
    </main>
  );
}
