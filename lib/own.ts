// A player's own keys for the conversations. They live in the player's browser, in a cookie that only this server can open;
// here they are used for the one request that brings them, and never written down.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import type { cookies } from 'next/headers';
import { z } from 'zod';
import { speaks } from './dry';
import { cookie } from './guard';
import { key, secret } from './keys';
import { DRY, services } from './talk/services';

export const Keys = z.object({ anthropic: z.string().trim().regex(/^sk-ant-[\w-]{20,300}$/), eleven: z.string().trim().regex(/^[\w-]{20,200}$/) });
export type Keys = z.infer<typeof Keys>;
type Jar = Awaited<ReturnType<typeof cookies>>;

const NAME = 'tarifas-keys', WHERE = { ...cookie, sameSite: 'strict', path: '/talk' } as const;
const lock = () => Buffer.from(hkdfSync('sha256', secret(), '', 'keys of players', 32));

export function put(jar: Jar, keys: Keys) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', lock(), iv), inside = Buffer.concat([c.update(JSON.stringify(keys)), c.final()]);
  jar.set(NAME, Buffer.concat([iv, c.getAuthTag(), inside]).toString('base64url'), { ...WHERE, maxAge: 30 * 86400 });
}
export const drop = (jar: Jar) => void jar.set(NAME, '', { ...WHERE, maxAge: 0 });

/** The keys that came with this request, or null. */
function take(jar: Jar): Keys | null {
  const all = Buffer.from(jar.get(NAME)?.value || '', 'base64url');
  if (all.length < 29 || !secret()) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', lock(), all.subarray(0, 12)).setAuthTag(all.subarray(12, 28));
    return Keys.parse(JSON.parse(Buffer.concat([d.update(all.subarray(28)), d.final()]).toString()));
  } catch {
    return null; // not ours, or from before the secret changed
  }
}
/** Services of this player's own, made for one request. The quick reactions cost next to nothing and stay with us. */
const mine = (k: Keys) => services((name) => ({ ANTHROPIC_API_KEY: k.anthropic, ELEVENLABS_API_KEY: k.eleven })[name] ?? key(name));
export function own(jar: Jar) {
  const k = take(jar);
  return k && mine(k);
}

export type Wrong = { error: keyof Keys; why: 'key' | 'credit' | 'plan' };
function reason({ message }: Error): Wrong['why'] {
  if (DRY.test(message)) return 'credit';
  return /upgrade|subscription|paid|library/i.test(message) ? 'plan' : 'key';
}
/** Uses each key once, for next to nothing, because an account without credits looks fine until it is asked for something. */
export async function wrong(k: Keys): Promise<Wrong | null> {
  const S = mine(k);
  const [think, speak] = await Promise.allSettled([S.hello(), speaks(S, 'Ναι.')]);
  if (think.status === 'rejected') return { error: 'anthropic', why: reason(think.reason) };
  if (speak.status === 'rejected') return { error: 'eleven', why: reason(speak.reason) };
  return null;
}
