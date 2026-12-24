import type { Metadata } from 'next';

/** Where the game lives. On our own server SITE_URL says so; on Vercel it is the project's domain. */
export const SITE = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5180');
export const NAME = 'Ταρίφας';
export const ABOUT = 'Οδηγείτε ταξί στην αληθινή Αθήνα, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. Τα άλλα ταξί τα οδηγούν παίκτες.';

/** ?2: X and the others keep a picture by its address. A new picture gets the next number. */
const PICTURE = { url: '/icons/share.jpg?2', width: 1200, height: 630, alt: 'Μέσα από ένα ταξί στην οδό Αθηνάς, με την Ακρόπολη στο βάθος' };

/** What a page says about itself, also when its link is shared. */
export function shared(title: string, description: string, path: string, picture: { url: string; width: number; height: number; alt: string } = PICTURE): Metadata {
  return {
    metadataBase: new URL(SITE),
    title, description,
    applicationName: NAME,
    alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'el_GR', siteName: NAME, title, description, url: path, images: [picture] },
    twitter: { card: 'summary_large_image', title, description, images: [picture] },
  };
}

/** Where a link of ours has been put, as in tarifas.cab/?via=reddit: read_log counts them by day. Another place is one more word here. */
export const VIA = ['reddit', 'insomnia', 'facebook', 'linkedin', 'press', 'lifo', 'unboxholics', 'diaspora', 'itch', 'hn', 'producthunt', 'newsletter', 'osm', 'threejs', 'radio', 'streamer', 'school', 'card'];
