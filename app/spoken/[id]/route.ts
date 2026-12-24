import { maybeDb } from '@/lib/db';
import { sound } from '@/lib/spoken';

/** What a passenger says, recorded. The address is made from the voice and the words, so it can be kept for ever. */
export async function GET(_: Request, { params }: RouteContext<'/spoken/[id]'>) {
  const { id } = await params, s = /^[0-9a-f]{24}$/.test(id) && (await maybeDb().catch(() => null)) ? await sound(id) : null;
  if (!s) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(new Uint8Array(s), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
}
