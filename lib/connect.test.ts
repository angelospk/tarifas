// The way in for Claude, as Claude goes it: with the client of the official SDK against our own routes. And everybody else, who must stay outside.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { before, beforeEach, test } from 'node:test';
import { Client, StreamableHTTPClientTransport, auth, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { sql } from 'drizzle-orm';

const OLD = 'ένας κωδικός', HOME = 'https://game.example';
Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '', SESSION_SECRET: 'x'.repeat(40), ADMIN_PASSWORD: OLD, SITE_URL: HOME });
const { db, rows } = await import('./db'), { ADD, RESOURCE, agree, allowed, asked, authorize, connected, disconnect, refuse, tidy } = await import('./connect'), { serve } = await import('./mcp'), { onward } = await import('./admin');
const known = await import('../app/.well-known/[...what]/route'), oauth = await import('../app/oauth/[what]/route');

before(async () => {
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  await migrate((await db()) as never, { migrationsFolder: 'db/migrations' });
});
beforeEach(async () => void (process.env.ADMIN_PASSWORD = OLD, await rows(sql`delete from usage returning n`), await rows(sql`delete from connections returning id`)));

/** Our own address, without a server in between. */
const web = async (to: string | URL | Request, init?: RequestInit) => {
  const req = new Request(to, init), { pathname, host } = new URL(req.url), [, first, ...rest] = pathname.split('/');
  assert.equal(host, 'game.example', `went to ${host}`);
  req.headers.set('host', host);
  if (first === '.well-known') return known.GET(req, { params: Promise.resolve({ what: rest }) });
  if (first === 'oauth') return oauth[req.method as 'GET'](req, { params: Promise.resolve({ what: rest.join('/') }) });
  return first === 'mcp' ? serve(req, () => {}) : new Response(null, { status: 404 });
};
const CLAUDE = 'https://claude.ai/api/mcp/auth_callback', PAGE = 'https://claude.ai/oauth/mcp-oauth-client-metadata';
const s256 = (v: string) => createHash('sha256').update(v).digest('base64url'), verifier = 'v'.repeat(50);
const post = (what: string, form: Record<string, string>) => web(`${HOME}/oauth/${what}`, { method: 'POST', body: new URLSearchParams(form) });
const register = async (redirects: unknown, more: object = {}) => web(`${HOME}/oauth/register`, { method: 'POST', body: JSON.stringify({ client_name: 'Claude', redirect_uris: redirects, ...more }) });
const newcomer = async (redirect = CLAUDE) => (await (await register([redirect])).json()).client_id as string;
const question = (client: string, more: Record<string, string> = {}) => `${HOME}/oauth/authorize?${new URLSearchParams({ client_id: client, redirect_uri: CLAUDE, response_type: 'code', code_challenge: s256(verifier), code_challenge_method: 'S256', state: 'st&te', resource: RESOURCE, ...more })}`;
const askOf = async (r: Response) => asked(/href="\/admin\/connect\?ask=([\w.-]+)"/.exec(await r.text())?.[1]);
/** Everything up to the code, with the admin's yes. */
const codeFor = async (client: string, more: Record<string, string> = {}) => new URL(await agree((await askOf(await web(question(client, more))))!)).searchParams.get('code')!;
const exchange = (client: string, code: string, more: Record<string, string> = {}) => post('token', { grant_type: 'authorization_code', client_id: client, code, redirect_uri: CLAUDE, code_verifier: verifier, resource: RESOURCE, ...more });
const again = (client: string, refresh: string, more: Record<string, string> = {}) => post('token', { grant_type: 'refresh_token', client_id: client, refresh_token: refresh, ...more });
type Tokens = { access_token: string; refresh_token: string; expires_in: number };
const enter = async (client: string) => (await (await exchange(client, await codeFor(client))).json()) as Tokens;
const call = (token?: string, more: Record<string, string> = {}, method = 'tools/list') => web(RESOURCE, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(token && { authorization: `Bearer ${token}` }), ...more }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } : {} }) });
const refused = async (r: Response, error = 'invalid_grant') => assert.deepEqual([r.status, (await r.json()).error], [400, error]);

test('the client of the SDK finds its own way in, reads, and is let in again with its refresh token', async () => {
  let client: never, tokens: Tokens | undefined, to: URL | undefined, code = '';
  const me: OAuthClientProvider = {
    redirectUrl: 'http://localhost:4567/callback', clientMetadata: { client_name: 'Claude Code', redirect_uris: ['http://localhost:4567/callback'], token_endpoint_auth_method: 'none' },
    state: () => 'xyz', clientInformation: () => client, saveClientInformation: (c) => void (client = c as never), tokens: () => tokens as never, saveTokens: (t) => void (tokens = t as never),
    redirectToAuthorization: (u) => void (to = u), saveCodeVerifier: (v) => void (code = v), codeVerifier: () => code,
  };
  assert.equal(await auth(me, { serverUrl: RESOURCE, fetchFn: web }), 'REDIRECT');
  assert.deepEqual([to!.pathname, to!.searchParams.get('resource'), to!.searchParams.get('scope'), to!.searchParams.get('code_challenge_method')], ['/oauth/authorize', RESOURCE, 'admin', 'S256']);
  const ask = (await askOf(await web(to!)))!, back = new URL(await agree(ask));
  assert.deepEqual([ask.name, ask.host, back.origin + back.pathname, back.searchParams.get('state'), back.searchParams.get('iss')], ['Claude Code', 'localhost:4567', 'http://localhost:4567/callback', 'xyz', HOME]);
  assert.deepEqual(await connected(), []); // not before it has come for its token
  assert.equal(await auth(me, { serverUrl: RESOURCE, authorizationCode: back.searchParams.get('code')!, iss: back.searchParams.get('iss')!, fetchFn: web }), 'AUTHORIZED');
  const speak = async () => {
    const c = new Client({ name: 'test', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(RESOURCE), { authProvider: me, fetch: web }));
    const { tools } = await c.listTools(), r = await c.callTool({ name: 'list_posters', arguments: {} });
    await c.close();
    return [tools.length > 15, (r.content as { text: string }[])[0].text.includes('"shelters"')];
  };
  assert.deepEqual(await speak(), [true, true]);
  await rows(sql`update tokens set until = now() - interval '1 second' where kind = 'access' returning hash`);
  const before = tokens!.refresh_token;
  assert.deepEqual(await speak(), [true, true]); // it hears 401, gets itself a new one and goes on
  assert.notEqual(tokens!.refresh_token, before);
  const [c] = await connected();
  assert.deepEqual([c.name, c.host, !!c.used], ['Claude Code', 'localhost:4567', true]);
});
test('Claude does not register: its id is the page that says who it is, and only its own pages are read', async () => {
  const says = (page: object) => async (address: string) => Buffer.from(JSON.stringify({ client_id: address, client_name: 'Claude', redirect_uris: [CLAUDE], token_endpoint_auth_method: 'none', ...page }));
  const try_ = async (id: string, read: (a: string) => Promise<Buffer>, more = {}) => askOf(await authorize(new Request(question(id, more)), read as never));
  const never = async () => assert.fail('nobody else may have us open their pages'), broken = async () => { throw new Error('no'); };
  assert.deepEqual(await try_(PAGE, says({})).then((a) => [a?.name, a?.host]), ['Claude', 'claude.ai']);
  assert.equal((await try_(PAGE, broken))?.host, 'claude.ai'); // these two are known
  const code = 'https://claude.ai/oauth/claude-code-client-metadata';
  assert.equal((await try_(code, broken, { redirect_uri: 'http://127.0.0.1:50123/callback' }))?.host, '127.0.0.1:50123');
  assert.equal(await try_(code, broken, { redirect_uri: 'http://127.0.0.1:50123/other' }), null);
  assert.equal(await try_(PAGE, says({ client_id: 'https://claude.ai/other' })), null);
  assert.equal(await try_(PAGE, says({ redirect_uris: ['https://evil.example/'] })), null);
  for (const id of ['https://evil.example/me.json', 'https://claude.ai.evil.example/x', 'https://claude.ai@evil.example/x', 'http://claude.ai/x', 'https://claude.ai:8443/x', 'https://claude.ai/a/../oauth']) assert.equal(await try_(id, never), null, id);
});
test('without a good token everything is 401, and says where to begin', async () => {
  for (const method of ['initialize', 'tools/list', 'tools/call', 'nonsense']) {
    const r = await call(undefined, {}, method);
    assert.deepEqual([r.status, r.headers.get('www-authenticate')], [401, `Bearer resource_metadata="${HOME}/.well-known/oauth-protected-resource/mcp", scope="admin"`]);
  }
  for (const method of ['GET', 'DELETE']) assert.equal((await web(RESOURCE, { method })).status, 401);
  const id = await newcomer(), { access_token, refresh_token } = await enter(id);
  assert.equal((await call(access_token)).status, 200);
  assert.equal((await web(RESOURCE, { headers: { authorization: `Bearer ${access_token}` } })).status, 405);
  for (const bad of [refresh_token, access_token.slice(0, -1) + (access_token.endsWith('A') ? 'B' : 'A'), access_token + 'a', 'a_' + 'x'.repeat(43), '']) assert.match((await call(bad || ' ')).headers.get('www-authenticate')!, /^Bearer error="invalid_token", /);
  assert.equal((await web(`${RESOURCE}?access_token=${access_token}`, { method: 'POST' })).status, 401);
  assert.equal((await call(access_token, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call(access_token, { origin: 'null' })).status, 403);
  assert.equal((await call(access_token, { origin: 'https://claude.ai' })).status, 200);
  assert.equal((await serve(new Request(RESOURCE, { method: 'POST', headers: { host: 'rebound.example', authorization: `Bearer ${access_token}` } }), () => {})).status, 403);
  await rows(sql`update tokens set until = now() - interval '1 second' where kind = 'access' returning hash`);
  assert.equal((await call(access_token)).status, 401);
});
test('what a program needs to know is where it looks for it', async () => {
  for (const at of ['oauth-protected-resource', 'oauth-protected-resource/mcp']) assert.deepEqual(await (await web(`${HOME}/.well-known/${at}`)).json().then((p) => [p.resource, p.authorization_servers]), [RESOURCE, [HOME]]);
  const s = await (await web(`${HOME}/.well-known/oauth-authorization-server`)).json();
  assert.deepEqual([s.issuer, s.code_challenge_methods_supported, s.token_endpoint_auth_methods_supported, s.client_id_metadata_document_supported], [HOME, ['S256'], ['none'], true]);
  for (const at of ['constructor', 'openid-configuration', 'oauth-protected-resource/other']) assert.equal((await web(`${HOME}/.well-known/${at}`)).status, 404);
  assert.equal(ADD, 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=%CE%A4%CE%B1%CF%81%CE%AF%CF%86%CE%B1%CF%82&connectorUrl=https%3A%2F%2Fgame.example%2Fmcp');
});
test('a code is good for one try, by whoever asked for it', async () => {
  const id = await newcomer(), other = await newcomer();
  for (const wrong of [{ code_verifier: 'w'.repeat(50) }, { code_verifier: '' }, { redirect_uri: 'https://claude.ai/other' }, { client_id: other }] as Record<string, string>[]) {
    const code = await codeFor(id);
    await refused(await exchange(id, code, wrong));
    await refused(await exchange(id, code)); // the right one comes too late
  }
  await refused(await exchange(id, await codeFor(id), { resource: 'https://other.example/mcp' }), 'invalid_target');
  await rows(sql`delete from connections returning id`);
  const code = await codeFor(id), got = await exchange(id, code), t: Tokens = await got.json();
  assert.deepEqual([got.status, got.headers.get('cache-control'), t.expires_in, (await call(t.access_token)).status], [200, 'no-store', 3600, 200]);
  await refused(await exchange(id, code)); // somebody has a copy: what the first one got ends as well
  assert.deepEqual([(await call(t.access_token)).status, (await connected()).length], [401, 0]);
  await refused(await again(id, t.refresh_token));
  const late = await codeFor(id);
  await rows(sql`update tokens set until = now() - interval '1 second' returning hash`);
  await refused(await exchange(id, late));
  const both = await codeFor(id), two = await Promise.all([exchange(id, both), exchange(id, both)]);
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 400]);
});
test('a refresh token is good for one time, or for a minute if the answer was lost, and one that comes later ends everything', async () => {
  const id = await newcomer(), first = await enter(id), second: Tokens = await (await again(id, first.refresh_token)).json(), lost = await Promise.all([1, 2].map(() => again(id, first.refresh_token)));
  assert.deepEqual(lost.map((r) => r.status), [200, 200]);
  for (const t of [second, ...(await Promise.all(lost.map((r) => r.json())) as Tokens[])]) assert.equal((await call(t.access_token)).status, 200);
  await rows(sql`update tokens set used_at = used_at - interval '40 seconds' where used_at is not null returning hash`);
  assert.equal((await again(id, first.refresh_token)).status, 200); // and that does not begin the minute anew
  await rows(sql`update tokens set used_at = used_at - interval '40 seconds' where used_at is not null returning hash`);
  await refused(await again(id, first.refresh_token));
  assert.deepEqual([(await call(second.access_token)).status, (await call(first.access_token)).status], [401, 401]);
  await refused(await again(id, second.refresh_token));
  const t = await enter(id);
  await refused(await again(await newcomer(), t.refresh_token));
  assert.equal((await call(t.access_token)).status, 401);
  const old = await enter(id);
  await rows(sql`update tokens set until = now() - interval '1 second' where kind = 'refresh' returning hash`);
  await refused(await again(id, old.refresh_token));
  await refused(await again(id, (await enter(id)).access_token));
  await refused(await post('token', { grant_type: 'password', client_id: id }), 'unsupported_grant_type');
  await refused(await web(`${HOME}/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), 'invalid_request');
});
test('the question goes nowhere if anything about it is wrong', async () => {
  const id = await newcomer(), no = async (more: Record<string, string>, who = id) => {
    const r = await web(question(who, more));
    assert.deepEqual([r.status, r.headers.get('location')], [400, null], JSON.stringify(more));
    const page = await r.text();
    assert.ok(!page.includes('evil') && !page.includes('/admin'));
  };
  for (const redirect_uri of ['https://evil.example/', CLAUDE + '/', CLAUDE + '?x=1', CLAUDE.replace('claude.ai', 'claude.ai:443'), 'https://CLAUDE.ai/api/mcp/auth_callback', 'https://claude.ai.evil.example/api/mcp/auth_callback', '']) await no({ redirect_uri });
  for (const more of [{ response_type: 'token' }, { code_challenge_method: 'plain' }, { code_challenge: '' }, { code_challenge: 'short' }, { resource: 'https://evil.example/mcp' }, { state: 'x'.repeat(2001) }] as Record<string, string>[]) await no(more);
  await no({}, 'mcp_evil');
  assert.equal((await web(question(id) + '&redirect_uri=https://evil.example/')).status, 400);
  const good = await web(question(id)), ask = /ask=([\w.-]+)"/.exec(await good.text())![1];
  assert.match(good.headers.get('content-security-policy')!, /frame-ancestors 'none'/);
  assert.ok(asked(ask));
  for (const bad of [ask.slice(0, -1), 'x' + ask, Buffer.from(JSON.stringify({ ...asked(ask), redirect: 'https://evil.example/' })).toString('base64url') + ask.slice(ask.indexOf('.')), '', undefined, [ask]]) assert.equal(asked(bad), null);
  const now = Date.now;
  Date.now = () => now() + 16 * 60_000;
  assert.equal(asked(ask), null);
  Date.now = now;
  const said = new URL(refuse(asked(ask)!));
  assert.deepEqual([said.host, Object.fromEntries(said.searchParams)], ['claude.ai', { error: 'access_denied', state: 'st&te', iss: HOME }]);
  assert.equal(onward(`/admin/connect?ask=${ask}`), `/admin/connect?ask=${ask}`);
  for (const bad of ['https://evil.example', '//evil.example', '/admin/connect?ask=a&b', '/admin/connect?ask=a\n', undefined]) assert.equal(onward(bad), '/admin');
});
test('anybody may register, but only little, not often, and only addresses that cannot be used against us', async () => {
  for (const ok of ['https://a.example/cb?x=1', 'http://localhost/callback', 'http://127.0.0.1:1234/']) assert.ok(allowed(ok), ok);
  for (const no of ['http://a.example/', 'http://localhost.evil.example/', 'http://localhost@evil.example/', 'http://127.0.0.1.evil.example/', 'javascript:alert(1)', 'data:text/html,x', 'claude://x', 'https://a:b@c.example/', 'https://a.example/#x', 'https://a.example/\n', 'https://a.example\\@b.example/', '/x', 'http://localhost:99999/', 'https://a.example/' + 'x'.repeat(500)]) assert.ok(!allowed(no), no);
  await refused(await register(['https://a.example/', 'http://b.example/']), 'invalid_redirect_uri');
  for (const bad of [[], 'https://a.example/', undefined, Array(11).fill(CLAUDE), [5]]) await refused(await register(bad), 'invalid_client_metadata');
  await refused(await register([CLAUDE], { more: 'x'.repeat(10_000) }), 'invalid_client_metadata');
  await refused(await web(`${HOME}/oauth/register`, { method: 'POST', body: '{' }), 'invalid_client_metadata');
  const named = await (await register([CLAUDE], { client_name: ' <b>Cl\u202eau\u200bde\n\n' + 'x'.repeat(100) })).json();
  assert.equal(named.client_name, ('<b>Cl au de ' + 'x'.repeat(100)).slice(0, 60));
  await rows(sql`delete from usage returning n`);
  const answers: number[] = [];
  for (let i = 0; i < 31; i++) answers.push((await register([CLAUDE])).status);
  assert.deepEqual([answers.filter((s) => s === 201).length, answers.at(-1)], [30, 429]);
  await rows(sql`insert into connectors (id, name, redirects, created_at) select 'many' || i, 'x', '[]', now() - interval '1 minute' from generate_series(1, 300) i returning id`);
  await rows(sql`insert into connectors (id, name, redirects, created_at) values ('old', 'x', '[]', now() - interval '2 days') returning id`);
  await rows(sql`delete from usage returning n`);
  const id = await newcomer(), left = await rows<{ id: string }>(sql`select id from connectors where used_at is null`);
  assert.deepEqual([left.length, left.some((c) => c.id === id), left.some((c) => c.id === 'old')], [200, true, false]);
});
test('another password ends every connection, and so does one click', async () => {
  const id = await newcomer(), a = await enter(id), b = await enter(id), waiting = (await askOf(await web(question(id))))!;
  assert.equal((await connected()).length, 2);
  await disconnect((await connected())[1].id);
  assert.deepEqual([(await call(a.access_token)).status, (await call(b.access_token)).status], [401, 200]);
  await refused(await again(id, a.refresh_token));
  assert.equal((await post('revoke', { token: b.refresh_token })).status, 200);
  assert.equal((await call(b.access_token)).status, 401);
  const c = await enter(id), d = await enter(id), code = await codeFor(id), ask = /ask=([\w.-]+)"/.exec(await (await web(question(id))).text())![1];
  process.env.ADMIN_PASSWORD = 'ένας άλλος κωδικός';
  assert.equal(asked(ask), null);
  assert.equal((await call(c.access_token)).status, 401);
  await refused(await again(id, d.refresh_token));
  await refused(await exchange(id, code));
  assert.deepEqual(await connected(), []);
  process.env.ADMIN_PASSWORD = OLD; // the old one again brings nothing back
  assert.equal((await call(c.access_token)).status, 401);
  assert.ok(waiting);
  const e = await enter(id);
  process.env.ADMIN_PASSWORD = '';
  assert.deepEqual([(await call(e.access_token)).status, (await web(question(id))).status, (await register([CLAUDE])).status, (await again(id, e.refresh_token)).status], [401, 503, 503, 503]);
  await tidy();
  assert.equal((await rows(sql`select id from connections`)).length, 0);
});
test('nothing that opens anything is in the database', async () => {
  const id = await newcomer(), code = await codeFor(id), t: Tokens = await (await exchange(id, code)).json();
  const all = JSON.stringify([await rows(sql`select * from tokens`), await rows(sql`select * from connections`), await rows(sql`select * from connectors`)]);
  for (const secret of [code, t.access_token, t.refresh_token, verifier]) assert.ok(!all.includes(secret.slice(2, 30)));
  assert.ok(randomBytes(32).toString('base64url').length === code.length - 2);
});
