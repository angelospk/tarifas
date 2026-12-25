// The way into /admin: one password, ADMIN_PASSWORD, and a signed cookie for two weeks.
import { createHash, timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DESK, stamp } from './city';
import { rows } from './db';
import { cookie, seal, sign, signed, today, where } from './guard';
import { key, secret } from './keys';

const NAME = 'tarifas_admin', DAYS = 14, TRIES = 8;
const hash = (s: string) => createHash('sha256').update(s).digest();
/** The cookies are tied to the password: a new one signs everybody out. */
const purpose = () => 'admin' + hash(key('ADMIN_PASSWORD')).toString('hex');

/** What Claude was let in with is tied to it in the same way (lib/connect.ts), and to one address of ours. */
export const lock = (what: string) => sign(`lock ${what} ${purpose()}`);

/** Without a password of a decent length nobody gets in at all. */
export const closed = () => key('ADMIN_PASSWORD').length < 10 || !secret();

export async function isAdmin() {
  const jar = await cookies(); // read first: a build without the password would otherwise freeze these pages as closed
  if (closed()) return false;
  const until = signed(jar.get(NAME)?.value, purpose());
  return !!until && +until > Date.now();
}
/** At the top of every page and every action. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin/login');
}
export async function signIn(password: string): Promise<string | null> {
  if (closed()) return 'Λείπει ο κωδικός ADMIN_PASSWORD.';
  const from = `login:${where(await headers())}:${Math.floor(Date.now() / 900_000)}`;
  const [r] = await rows<{ n: number }>(sql`insert into usage (day, key, n) values (${today}, ${from}, 1) on conflict (day, key) do update set n = usage.n + 1 returning n`);
  if (r.n > TRIES) return 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε ένα τέταρτο.';
  if (!timingSafeEqual(hash(password), hash(key('ADMIN_PASSWORD')))) return 'Λάθος κωδικός.';
  (await cookies()).set(NAME, seal(String(Date.now() + DAYS * 86400e3), purpose()), { ...cookie, sameSite: 'strict', path: '/admin', maxAge: DAYS * 86400 });
  return null;
}
/** Goes into a form and comes back with it: made from the cookie of whoever is signed in, so that no other page can have written that form for them. */
export const slip = async (what: string) => sign(`slip ${(await cookies()).get(NAME)?.value} ${what}`);
/** Where to after the login: at most back to the page on which a program waits for an answer. */
export const onward = (to: unknown) => (typeof to === 'string' && /^\/admin\/connect\?ask=[\w.-]+$/.test(to) ? to : '/admin');
/** With this the city lets a page of /admin speak to all drivers. For the next few seconds: it is asked for each time that the button is pressed. */
export const voice = () => stamp(DESK);
export async function signOut() {
  (await cookies()).delete({ name: NAME, path: '/admin' });
}
