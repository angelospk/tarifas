import { maybeDb } from '@/lib/db';
import { streets } from '@/lib/streets';

/** The streets that one voice (?who=) says by name, with &south also those of the southern suburbs. Asked for when the first passenger with that voice gets in. */
export async function GET(req: Request) {
  const ask = new URL(req.url).searchParams, who = ask.get('who') || '';
  try {
    if (await maybeDb()) return Response.json(await streets(who, ask.has('south')), { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.warn('[prompts]', (e as Error).message);
  }
  return Response.json([], { headers: { 'cache-control': 'no-store' } });
}
