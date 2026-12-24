import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { southern } from '@/lib/settings';
import { ABOUT, NAME, shared } from '@/lib/site';
import '../../src/ui/style.css';

export const metadata: Metadata = {
  ...shared('Ταρίφας: οδηγείτε ταξί στην αληθινή Αθήνα', ABOUT, '/'),
  // what a search engine shows: nobody there knows yet that this is a game
  title: 'Ταρίφας: το παιχνίδι που σας κάνει ταξιτζή στην Αθήνα',
  description: 'Ο πελάτης θέλει Κυψέλη. GPS δεν έχει, κομπολόι έχει. Τα άλλα ταξί τα οδηγούν παίκτες. Ανοίγει στον browser, χωρίς κατέβασμα, και οδηγείτε δωρεάν.',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: NAME },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover', themeColor: '#0d1016' };

/** data-south: the map with the southern suburbs is for everybody (src/main.js). It stands in the page, so that the map does not wait for an answer. */
export default async function GameLayout({ children }: { children: React.ReactNode }) {
  await connection(); // at every visit, and not once when the page is built
  return (
    <html lang="el" data-south={(await southern()) || undefined}>
      <body>{children}</body>
    </html>
  );
}
