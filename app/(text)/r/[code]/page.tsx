// Where the link of a receipt leads. Apps read the title and the picture from here; people go straight on to the game, which knows from whom they come.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { bare, euro, starry } from '@/lib/paper';
import { slip } from '@/lib/share';
import { shared } from '@/lib/site';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params, s = await slip(code).catch(() => null);
  if (!s) return { robots: { index: false } };
  const said = s.title ? `«${s.title}»` : s.remark;
  return {
    ...shared(`Απόδειξη ταξί: ${s.to ? `${bare(s.to)}, ` : ''}${euro(s.total)}, ${starry(s.stars)}`, `${said}${/[.;!]$/.test(said) ? '' : '.'} Οδηγείτε κι εσείς ταξί στην αληθινή Αθήνα, χωρίς GPS.`, `/r/${code}`,
      { url: `/r/${code}/picture`, width: 1200, height: 630, alt: 'Απόδειξη από κούρσα στο Ταρίφας' }),
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const { code } = await params, s = await slip(code).catch(() => null);
  if (!s) redirect('/');
  const go = `/?sent=${code}`, tell = { to: s.to, stars: s.stars };
  return (
    <main>
      <script dangerouslySetInnerHTML={{ __html: `try{sessionStorage.setItem('tarifas-sent',${JSON.stringify(JSON.stringify(tell)).replace(/</g, '\\u003c')})}catch(e){}location.replace(${JSON.stringify(go)})` }} />
      <h1>Απόδειξη</h1>
      <p><a href={go}>Οδηγήστε κι εσείς</a></p>
    </main>
  );
}
