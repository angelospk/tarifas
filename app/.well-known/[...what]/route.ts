import { about } from '@/lib/connect';

export const dynamic = 'force-dynamic'; // our address is only known while it runs

/** Where a program finds out how to be let into /admin (lib/connect.ts). */
export async function GET(_: Request, { params }: RouteContext<'/.well-known/[...what]'>) {
  const page = about((await params).what);
  return page ? Response.json(page, { headers: { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } }) : new Response(null, { status: 404 });
}
