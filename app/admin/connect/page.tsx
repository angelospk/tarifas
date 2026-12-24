import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdmin, slip } from '@/lib/admin';
import { CLAUDE, asked } from '@/lib/connect';

export const metadata: Metadata = { title: 'Σύνδεση' };

/** A program asks to be let in. Who it says it is anybody can write; where the answer goes is what counts. */
export default async function Page({ searchParams }: PageProps<'/admin/connect'>) {
  const { ask: text } = await searchParams, ask = asked(text);
  if (!(await isAdmin())) redirect(ask ? `/admin/login?to=${encodeURIComponent(`/admin/connect?ask=${text}`)}` : '/admin/login');
  if (!ask) return (
    <main className="login ask">
      <h1>ΤΑΡΙΦΑΣ</h1>
      <p>Αυτή η ερώτηση δεν ισχύει πια. Ξεκινήστε πάλι από το Claude, ή από τη σελίδα <a href="/admin/claude">Claude</a> της διαχείρισης.</p>
    </main>
  );
  const claude = CLAUDE.includes(ask.host) && ask.redirect.startsWith('https:'), here = ask.redirect.startsWith('http:');
  return (
    <main className="login ask">
      <h1>ΤΑΡΙΦΑΣ</h1>
      <h2>Να συνδεθεί το «{ask.name}»;</h2>
      <dl>
        <dt>Η απάντηση θα σταλεί</dt><dd>{here ? <>σε αυτόν τον υπολογιστή, <b>{ask.host}</b></> : <>στο <b>{ask.host}</b></>}</dd>
        <dt>Θα μπορεί</dt><dd>ό,τι κι εσείς εδώ μέσα: να διαβάζει στατιστικά, ιστορίες και πληρωμές, και να αλλάζει ή να σβήνει ερωτήσεις, κωδικούς, διαφημίσεις και ρυθμίσεις της πόλης, αμέσως και για όλους τους παίκτες.</dd>
      </dl>
      {claude ? <p className="soft">Συνεχίστε μόνο αν ξεκινήσατε εσείς τη σύνδεση, μόλις τώρα.</p>
        : here ? <p className="note bad">Συνεχίστε μόνο αν ξεκινήσατε εσείς τη σύνδεση, μόλις τώρα, από το Claude Code σε αυτόν τον υπολογιστή.</p>
        : <p className="note bad">Προσοχή: αυτή δεν είναι διεύθυνση του Claude. Το όνομα το γράφει όποιος θέλει. Αν δεν ξέρετε ποιος είναι, πατήστε Όχι.</p>}
      <form action="/admin/connect/answer" method="post">
        <input type="hidden" name="ask" value={String(text)} /><input type="hidden" name="slip" value={await slip(String(text))} />
        <button className="go" name="to" value="yes">Ναι, να συνδεθεί</button>
        <button className="plain" name="to" value="no">Όχι</button>
      </form>
    </main>
  );
}
