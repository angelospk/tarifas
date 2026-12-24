import { isAdmin } from '@/lib/admin';
import { state } from '@/lib/city';

/** The big map asks every two seconds as long as somebody looks at it, so only the city is asked, which has all of it at hand, and not the books. */
export async function GET() {
  if (!(await isAdmin())) return new Response(null, { status: 401 });
  const city = await state();
  return Response.json({ now: Date.now(), taxis: city && city.drivers.map(({ id, ...taxi }) => taxi) }, { headers: { 'cache-control': 'no-store' } });
}
