import { isAdmin } from '@/lib/admin';
import { player } from '@/lib/player';

/** One player, for the card (app/admin/(in)/player.tsx): ?id, or ?taxi of one who is driving. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response(null, { status: 401 });
  const q = new URL(req.url).searchParams, taxi = Number(q.get('taxi'));
  const p = await player(taxi > 0 ? taxi : q.get('id') || '');
  return Response.json(p, { status: p ? 200 : 404, headers: { 'cache-control': 'no-store' } });
}
