import type { Metadata, Viewport } from 'next';
import { ABOUT, NAME, shared } from '@/lib/site';
import '../../src/ui/style.css';

export const metadata: Metadata = {
  ...shared('Ταρίφας: οδηγείτε ταξί στην αληθινή Αθήνα', ABOUT, '/'),
  // what a search engine shows: nobody there knows yet that this is a game
  title: 'Ταρίφας: παιχνίδι με ταξί στην αληθινή Αθήνα',
  description: 'Παιχνίδι οδήγησης στον browser, χωρίς κατέβασμα. Παίρνετε πελάτες στην αληθινή Αθήνα και βρίσκετε τον δρόμο χωρίς GPS. Τα άλλα ταξί τα οδηγούν παίκτες.',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: NAME },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover', themeColor: '#0d1016' };

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>{children}</body>
    </html>
  );
}
