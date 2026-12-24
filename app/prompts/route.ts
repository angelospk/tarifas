import { maybeDb } from '@/lib/db';
import { playing } from '@/lib/prompts';

/** What passengers may bring up. An empty answer makes the game use the questions it came with. */
export async function GET(req: Request) {
  void req.headers; // at every request: what an admin takes out should be out
  try {
    if (await maybeDb()) return Response.json(await playing(), { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.warn('[prompts]', (e as Error).message);
  }
  return Response.json({ said: [], greek: [], tourist: [], news: [] }, { headers: { 'cache-control': 'no-store' } });
}
