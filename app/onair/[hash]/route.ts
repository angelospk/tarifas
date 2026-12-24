import { maybeDb } from '@/lib/db';
import { recording } from '@/lib/radio';

/** An advert of the car radio. The address is made from the recording, so it can be kept for ever. */
export async function GET(_: Request, { params }: RouteContext<'/onair/[hash]'>) {
  const { hash } = await params, s = /^[0-9a-f]{24}$/.test(hash) && (await maybeDb().catch(() => null)) ? await recording(hash) : null;
  if (!s) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(new Uint8Array(s), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
}
