// Where the link of a receipt leads. Whoever was sent one came to read it: it is here at once, and the game loads only when they want to drive. Apps read the title and the picture from here.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Paper, bare, euro, starry } from '@/lib/paper';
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

/** For the game, if they go on to it: how many stars it had, and from which site they came here (src/ui/where.js). And one more receipt that was read, unless they are only back from the game. */
const note = (code: string, stars: number) => `try{var k='tarifas-sent',s=sessionStorage;if((JSON.parse(s.getItem(k))||{}).code!=='${code}'){s.setItem(k,JSON.stringify({code:'${code}',stars:${stars},from:document.referrer&&new URL(document.referrer).host}));fetch('/play/seen',{method:'POST',body:JSON.stringify({sent:'${code}'}),keepalive:true})}}catch(e){}`;

export default async function Page({ params }: Props) {
  const { code } = await params, s = await slip(code).catch(() => null);
  if (!s) redirect('/');
  return (
    <main>
      <header>
        <h1>ΤΑΡΙΦΑΣ</h1>
        <p>Παιχνίδι στον browser: οδηγείτε ταξί στην αληθινή Αθήνα, χωρίς GPS. Αυτή την κούρσα την έκανε κάποιος παίκτης.</p>
      </header>
      <div className="paper"><Paper s={s} size={19} /></div>
      {s.title || s.remark ? (
        <blockquote>
          <p>{s.title ? 'Τι είπε στον πελάτη' : 'Τι έγραψε ο πελάτης'}</p>
          <b>«{s.title || s.remark}»</b>
          {s.title && s.remark ? <p>{s.remark}</p> : null}
        </blockquote>
      ) : null}
      <div className="go"><a href={`/?sent=${code}`}>Οδηγήστε κι εσείς</a>Δωρεάν, χωρίς κατέβασμα και χωρίς λογαριασμό.</div>
      <script dangerouslySetInnerHTML={{ __html: note(code, s.stars) }} />
    </main>
  );
}
