import type { MetadataRoute } from 'next';
import { sells } from '@/lib/pay';
import { SITE } from '@/lib/site';
import { out } from '@/lib/updates';
import { CHECKED } from './(text)/tarifes/fares';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [news] = await out(1).catch(() => []); // the other pages are there also without a database
  return [{ url: `${SITE}/` }, { url: `${SITE}/odigos` }, { url: `${SITE}/nea`, lastModified: news?.at ?? undefined }, { url: `${SITE}/tarifes`, lastModified: CHECKED }, { url: `${SITE}/diafimistite` }, { url: `${SITE}/aporrito` }, ...(sells() ? [{ url: `${SITE}/oroi` }] : [])];
}
