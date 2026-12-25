import { isAdmin, voice } from '@/lib/admin';

/** Asked for each time that an admin wants to speak to the drivers. Their browser shows it to the city, which has no other way to know who they are. */
export async function GET() {
  if (!(await isAdmin())) return new Response(null, { status: 401 });
  return new Response(voice(), { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
}
