// Lets Claude into /admin, by a click of the admin: OAuth 2.1, for one person and one thing, the tools at /mcp (lib/mcp.ts).
// Any program may introduce itself and ask. That gives it nothing: what counts is the answer on /admin/connect, behind the admin's password.
// Whoever holds a token can do all that the panel can. So the database has only hashes, a code is good for one try within two minutes, a token for an hour,
// and a refresh token for one time: if it comes again later than AGAIN somebody has a copy, and the whole connection ends. Another password ends them all.
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, lt, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { connections, connectors, tokens } from '../db/schema';
import { closed, lock } from './admin';
import { db, rows, type Db } from './db';
import { fetched, upTo } from './files';
import { crowded, same, seal, sign, signed } from './guard';
import { NAME, SITE } from './site';

export const HOME = new URL(SITE).origin, RESOURCE = `${HOME}/mcp`;
const SCOPE = 'admin', SECS = { code: 120, access: 3600, refresh: 30 * 86400 }, WAITS = 900, AGAIN = 60; // seconds. WAITS: how long a question may lie on /admin/connect. AGAIN: Claude asks once more with the same refresh token if our answer was lost, or from two windows at once
type Kind = keyof typeof SECS;
/** Opens Claude's dialog for a new connector, with the name and the address filled in. See claude.com/docs/connectors/building/directory-vs-custom. */
export const ADD = `https://claude.ai/customize/connectors?${new URLSearchParams({ modal: 'add-custom-connector', connectorName: NAME, connectorUrl: RESOURCE })}`;

/** What a program reads to find its way here (RFC 9728 and 8414). */
export const ABOUT = {
  'oauth-protected-resource': { resource: RESOURCE, authorization_servers: [HOME], scopes_supported: [SCOPE], bearer_methods_supported: ['header'], resource_name: `${NAME}, /admin` },
  'oauth-authorization-server': {
    issuer: HOME, authorization_endpoint: `${HOME}/oauth/authorize`, token_endpoint: `${HOME}/oauth/token`, registration_endpoint: `${HOME}/oauth/register`, revocation_endpoint: `${HOME}/oauth/revoke`,
    scopes_supported: [SCOPE], response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
  },
};
/** The same document under /.well-known, also with the path of what it is about behind it. */
export const about = (path: string[]) => (Object.hasOwn(ABOUT, path[0]) && (path.length === 1 || (path.length === 2 && path[1] === 'mcp')) ? ABOUT[path[0] as keyof typeof ABOUT] : undefined);

const SAFE = { 'cache-control': 'no-store', pragma: 'no-cache' };
const no = (error: string, error_description: string, status = 400) => Response.json({ error, error_description }, { status, headers: SAFE });
/** The body of a request, if it is no longer than these few always are. */
const body = async (req: Request, most = 10_000) => {
  const b = req.body ? await upTo(req.body as unknown as AsyncIterable<Uint8Array>, most) : Buffer.alloc(0);
  return b.length > most ? null : b.toString('utf8');
};

// ---- who asks
type Client = { name: string; redirects: string[] };
const HERE = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?(?=[/?]|$)/;
/** Where an answer may go at all: to a site with https, or to a program on the admin's own computer. */
export const allowed = (s: string) => s.length <= 500 && /^[\x21-\x7e]+$/.test(s) && !/[#\\]/.test(s) && URL.canParse(s) && !new URL(s).username && !new URL(s).password && (new URL(s).protocol === 'https:' || HERE.test(s));
/** Letter for letter. Only on one's own computer the port is another one every time. */
const fits = (asked: string, known: string) => asked === known || (HERE.test(asked) && HERE.test(known) && plain(asked) === plain(known));
const plain = (s: string) => s.replace(HERE, (m) => m.replace(/:\d+$/, ''));
/** A name as somebody else has written it: one short line, without the letters that turn others around or cannot be seen. */
const line = (s: string) => s.normalize('NFKC').replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 60);

/** Claude does not register: its id is the address of a page that says who it is. Only its own are read, and these two are known, should they not open from here. */
export const CLAUDE = ['claude.ai', 'claude.com'];
const KNOWN: Record<string, Client> = {
  'https://claude.ai/oauth/mcp-oauth-client-metadata': { name: 'Claude', redirects: ['https://claude.ai/api/mcp/auth_callback'] },
  'https://claude.ai/oauth/claude-code-client-metadata': { name: 'Claude Code', redirects: ['http://localhost/callback', 'http://127.0.0.1/callback'] },
};
const Page = z.object({ client_id: z.string(), client_name: z.string(), redirect_uris: z.array(z.string()).min(1).max(10), token_endpoint_auth_method: z.literal('none').optional() });
async function client(id: string, read = fetched): Promise<Client | null> {
  if (/^https:/.test(id)) {
    if (id.length > 300 || !URL.canParse(id) || !CLAUDE.includes(new URL(id).host) || new URL(id).href !== id) return null;
    const page = await read(id, 10_000, { steps: 0 }).then((b) => Page.parse(JSON.parse(b.toString('utf8')))).catch(() => null);
    if (!page) return KNOWN[id] || null;
    return page.client_id === id ? { name: line(page.client_name), redirects: page.redirect_uris.filter(allowed) } : null;
  }
  const [c] = await (await db()).select({ name: connectors.name, redirects: connectors.redirects }).from(connectors).where(eq(connectors.id, id)).limit(1);
  return c || null;
}
const New = z.object({ redirect_uris: z.array(z.string()).min(1).max(10), client_name: z.string().optional() });
const ROOM = 200; // for programs that nobody has let in yet
/** A program introduces itself (RFC 7591). Open to all, so it is short, counted, and soon forgotten if nobody lets it in. */
export async function register(req: Request): Promise<Response> {
  if (closed()) return no('temporarily_unavailable', 'The panel is closed.', 503);
  if (await crowded(req.headers, 'register')) return no('temporarily_unavailable', 'Too many registrations today.', 429);
  const text = await body(req), asked = New.safeParse(await Promise.resolve(text).then((t) => JSON.parse(t || '')).catch(() => null));
  if (!asked.success) return no('invalid_client_metadata', 'Up to 10 kB of JSON, with redirect_uris.');
  const redirects = asked.data.redirect_uris;
  if (!redirects.every(allowed)) return no('invalid_redirect_uri', 'Only https, or http on localhost and 127.0.0.1.');
  const d = await db(), id = `mcp_${randomBytes(12).toString('hex')}`, name = line(asked.data.client_name || '') || new URL(redirects[0]).host;
  await d.insert(connectors).values({ id, name, redirects });
  await rows(sql`delete from connectors c where (used_at is null and (created_at < now() - interval '1 day' or id in (select id from connectors where used_at is null order by created_at desc offset ${ROOM})))
    or (used_at < now() - interval '90 days' and not exists (select from connections where client = c.id)) returning id`);
  return Response.json({ client_id: id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: redirects, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: SCOPE }, { status: 201, headers: SAFE });
}

// ---- the question
export type Ask = { client: string; name: string; redirect: string; host: string; state: string | null; challenge: string; until: number };
const ASK = () => `ask ${lock(RESOURCE)} `;
/** What stands in the address of /admin/connect, if we wrote it and it is not old. */
export function asked(text: unknown): Ask | null {
  const s = typeof text === 'string' && !closed() ? signed(text, ASK()) : null, a = s && (JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Ask);
  return a && a.until > Date.now() ? a : null;
}
const page = (status: number, title: string, text: string, more = '') =>
  new Response(`<!doctype html><html lang="el"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">${more}<title>${title}</title><body style="font:16px/1.5 sans-serif;max-width:60ch;margin:12vh auto;padding:0 20px"><h1 style="font-size:24px">${title}</h1><p>${text}</p></body></html>`, {
    status, headers: { ...SAFE, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'referrer-policy': 'no-referrer' },
  });
/** A program sends the admin here to be let in. Whatever is wrong is said on this page and sent nowhere: otherwise anybody could use our address to lead people to theirs. */
export async function authorize(req: Request, read = fetched): Promise<Response> {
  const bad = (why: string, status = 400) => page(status, 'Δεν γίνεται να συνδεθεί', `${why} Δοκιμάστε ξανά από το πρόγραμμα που θέλετε να συνδέσετε.`);
  if (closed()) return bad('Η διαχείριση είναι κλειστή.', 503);
  if (await crowded(req.headers, 'connect')) return bad('Πολλές προσπάθειες για σήμερα.', 429);
  const q = new URL(req.url).searchParams, one = (name: string) => (q.getAll(name).length === 1 ? q.get(name)! : ''); // twice is as good as nothing
  const id = one('client_id'), redirect = one('redirect_uri'), state = one('state'), challenge = one('code_challenge'), c = id ? await client(id, read) : null;
  if (!c) return bad('Το πρόγραμμα που ρωτάει δεν είναι γνωστό εδώ.');
  if (!allowed(redirect) || !c.redirects.some((r) => fits(redirect, r))) return bad('Η απάντηση θα πήγαινε σε άλλη διεύθυνση από αυτή που δήλωσε το πρόγραμμα.');
  if (one('response_type') !== 'code' || one('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(challenge) || state.length > 2000 || (q.has('resource') && !audience(one('resource')))) return bad('Το αίτημα του προγράμματος δεν είναι σωστό.');
  const ask: Ask = { client: id, name: c.name, redirect, host: new URL(redirect).host, state: state || null, challenge, until: Date.now() + WAITS * 1000 };
  // The admin's cookie goes along only from one of our own pages to another. So this is a page, and it goes on by itself
  const to = `/admin/connect?ask=${seal(Buffer.from(JSON.stringify(ask)).toString('base64url'), ASK())}`;
  return page(200, NAME, `<a href="${to}">Συνέχεια</a>`, `<meta http-equiv="refresh" content="0;url=${to}">`);
}
/** Whether they mean us. The address may end in a slash. */
const audience = (s: string) => s.replace(/\/$/, '') === RESOURCE;

const answer = ({ redirect, state }: Ask, what: Record<string, string>) => {
  const u = new URL(redirect);
  for (const [k, v] of Object.entries({ ...what, ...(state !== null && { state }), iss: HOME })) u.searchParams.set(k, v);
  return u.href;
};
type Tx = Pick<Db, 'insert' | 'delete' | 'update' | 'select' | 'execute'>;
const hash = (token: string) => sign('token ' + token);
async function make(t: Tx, connectionId: string, kind: Kind, more: { redirect?: string; challenge?: string } = {}) {
  const token = `${kind[0]}_${randomBytes(32).toString('base64url')}`;
  await t.insert(tokens).values({ hash: hash(token), connectionId, kind, until: new Date(Date.now() + SECS[kind] * 1000), ...more });
  return token;
}
/** The admin has said yes. Returns where to send them, with the code. */
export async function agree(ask: Ask): Promise<string> {
  const d = await db(), id = randomBytes(8).toString('hex');
  const code = await d.transaction(async (t) => {
    await t.insert(connections).values({ id, client: ask.client, name: ask.name, host: ask.host, lock: lock(RESOURCE) });
    await t.update(connectors).set({ usedAt: sql`now()` }).where(eq(connectors.id, ask.client));
    return make(t, id, 'code', { redirect: ask.redirect, challenge: ask.challenge });
  });
  console.log(`[connect] ${id} was let in: ${JSON.stringify(ask.name)}, answer to ${ask.host}`);
  return answer(ask, { code });
}
export const refuse = (ask: Ask) => answer(ask, { error: 'access_denied' });

// ---- the tokens
/** Gives a token for a code, or for the last refresh token. Whatever does not fit ends the connection: whoever holds something of ours and does not know the rest is not the one we gave it to. */
export async function token(req: Request): Promise<Response> {
  if (closed()) return no('temporarily_unavailable', 'The panel is closed.', 503);
  if (!/^application\/x-www-form-urlencoded\b/i.test(req.headers.get('content-type') || '')) return no('invalid_request', 'Send a form.');
  const f = new URLSearchParams((await body(req)) || ''), one = (name: string) => (f.getAll(name).length === 1 ? f.get(name)! : ''), grant = one('grant_type');
  if (grant !== 'authorization_code' && grant !== 'refresh_token') return no('unsupported_grant_type', 'authorization_code or refresh_token.');
  if (f.has('resource') && !audience(one('resource'))) return no('invalid_target', `Only ${RESOURCE}.`);
  const kind = grant === 'refresh_token' ? 'refresh' : 'code', sent = one(kind === 'code' ? 'code' : 'refresh_token');
  if (!sent || !one('client_id')) return no('invalid_request', 'Something is missing.');
  const got = await (await db()).transaction(async (t) => {
    // whoever comes with the same one in the same moment waits here, and then finds it used
    const [r] = await t.select({ t: tokens, client: connections.client, lock: connections.lock, id: connections.id }).from(tokens).innerJoin(connections, eq(connections.id, tokens.connectionId)).where(and(eq(tokens.hash, hash(sent)), eq(tokens.kind, kind))).for('update');
    if (!r) return null;
    const why = r.t.usedAt && !(kind === 'refresh' && Date.now() - +r.t.usedAt < AGAIN * 1000) ? `a ${kind} came twice` : !same(r.lock, lock(RESOURCE)) ? 'the password has changed' : +r.t.until <= Date.now() ? `the ${kind} was too old` : r.client !== one('client_id') ? 'another program'
      : kind === 'code' && (r.t.redirect !== one('redirect_uri') || !verified(one('code_verifier'), r.t.challenge!)) ? 'the code was not theirs' : '';
    if (why) {
      await t.delete(connections).where(eq(connections.id, r.id));
      console.warn(`[connect] ${r.id} is over: ${why}`);
      return null;
    }
    if (!r.t.usedAt) await t.update(tokens).set({ usedAt: sql`now()` }).where(eq(tokens.hash, r.t.hash)); // the first time counts, so that nobody can keep it alive
    await t.delete(tokens).where(and(eq(tokens.connectionId, r.id), lt(tokens.until, sql`now()`)));
    return { access_token: await make(t, r.id, 'access'), token_type: 'Bearer', expires_in: SECS.access, refresh_token: await make(t, r.id, 'refresh'), scope: SCOPE };
  });
  return got ? Response.json(got, { headers: SAFE }) : no('invalid_grant', 'Not good, or not any more.');
}
const verified = (verifier: string, challenge: string) => /^[\w.~-]{43,128}$/.test(verifier) && same(createHash('sha256').update(verifier).digest('base64url'), challenge);
/** A program says that it does not need its token any more (RFC 7009). It hears the same whether there was one or not. */
export async function revoke(req: Request): Promise<Response> {
  const sent = new URLSearchParams((await body(req)) || '').get('token');
  if (sent) await (await db()).delete(connections).where(sql`id in (select connection_id from tokens where hash = ${hash(sent)})`);
  return new Response(null, { headers: SAFE });
}

export type Who = { id: string; name: string };
/** Whose token came with this request, if it is good. */
export async function holder(req: Request): Promise<Who | null> {
  const sent = /^Bearer (a_[\w-]{43})$/i.exec(req.headers.get('authorization') || '')?.[1];
  if (!sent || closed()) return null;
  const d = await db(), [c] = await d.select({ id: connections.id, name: connections.name, lock: connections.lock, usedAt: connections.usedAt }).from(tokens).innerJoin(connections, eq(connections.id, tokens.connectionId))
    .where(and(eq(tokens.hash, hash(sent)), eq(tokens.kind, 'access'), sql`${tokens.until} > now()`));
  if (!c) return null;
  if (!same(c.lock, lock(RESOURCE))) return await tidy(), null;
  if (!c.usedAt || Date.now() - +c.usedAt > 60_000) await d.update(connections).set({ usedAt: sql`now()` }).where(eq(connections.id, c.id));
  return { id: c.id, name: c.name };
}
/** What everybody else hears, whatever they wanted: where to begin. */
export const stranger = (req: Request) => new Response(JSON.stringify({ error: 'invalid_token', error_description: 'Connect first.' }), {
  status: 401, headers: { ...SAFE, 'content-type': 'application/json', 'www-authenticate': `Bearer ${req.headers.has('authorization') ? 'error="invalid_token", ' : ''}resource_metadata="${HOME}/.well-known/oauth-protected-resource/mcp", scope="${SCOPE}"` },
});

/** Ends what was let in with another password, or from another address of ours, and what has nothing left that is good. */
export async function tidy() {
  const live = sql`exists (select from tokens where connection_id = ${connections.id} and used_at is null and until > now())`;
  await (await db()).delete(connections).where(closed() ? undefined : or(ne(connections.lock, lock(RESOURCE)), sql`not ${live}`));
}
export type Connection = { id: string; name: string; host: string; at: Date; used: Date | null };
/** For /admin/claude. Those that were let in and never came for their token do not count. */
export async function connected(): Promise<Connection[]> {
  await tidy();
  return (await db()).select({ id: connections.id, name: connections.name, host: connections.host, at: connections.createdAt, used: connections.usedAt }).from(connections)
    .where(sql`exists (select from tokens where connection_id = ${connections.id} and kind = 'refresh')`).orderBy(desc(connections.createdAt));
}
export async function disconnect(id: string) {
  await (await db()).delete(connections).where(eq(connections.id, id));
}
