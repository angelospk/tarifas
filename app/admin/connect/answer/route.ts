import { isAdmin, slip } from '@/lib/admin';
import { agree, asked, refuse } from '@/lib/connect';
import { ours, same } from '@/lib/guard';

/** What the admin has pressed on /admin/connect. From there, by them, and for that very question. */
export async function POST(req: Request) {
  const f = await req.formData().catch(() => new FormData()), text = String(f.get('ask') || ''), ask = asked(text);
  if (!ours(req) || !(await isAdmin()) || !ask || !same(String(f.get('slip') || ''), await slip(text))) return new Response('Αυτή η ερώτηση δεν ισχύει πια. Ξεκινήστε πάλι από το πρόγραμμα που θέλετε να συνδέσετε.', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(null, { status: 303, headers: { location: f.get('to') === 'yes' ? await agree(ask) : refuse(ask), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
