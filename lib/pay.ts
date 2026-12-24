// A small sum, and somebody is in the city at once and for a day, whether it is open to everybody or not, and the passengers listen and answer, whether they do so for everybody or not. The money is Stripe's business: here is only who has paid and until when.
// There is a second pass, dearer and finer (src/game/fine.js): the same for longer, and a better cab for as long as its own hours last.
import { and, desc, eq, getTableColumns, gt, isNull, lt, ne, sql } from 'drizzle-orm';
import Stripe from 'stripe';
import { passes } from '../db/schema';
import * as FINE from '../src/game/fine.js';
import { FINER, make, read } from './codes';
import { db, rows } from './db';
import { seal, type Paid } from './guard';
import { key } from './keys';
import { SITE } from './site';

export const CENTS = 270, HOURS = 24;
const WHAT = 'tarifas-24h'; // the same account at Stripe may sell other things
const PASS = 'excellence'; // stands beside it when it is the finer one. A version from before there were two reads only the first, and gives a plain pass

const stripe = () => new Stripe(key('STRIPE_SECRET_KEY'), { timeout: 10_000, maxNetworkRetries: 1 });
/** Without both keys nothing says that one can pay. The second one checks what Stripe tells us by itself: without it whoever closes the page too soon would have paid for nothing. */
export const sells = () => !!(key('STRIPE_SECRET_KEY') && key('STRIPE_WEBHOOK_SECRET'));
/** With Stripe's test keys nobody pays anything. */
export const testing = () => /^[a-z]+_test_/.test(key('STRIPE_SECRET_KEY'));

/** A page at Stripe where this player can pay. Stripe is the seller («Sold through Link», Managed Payments): it charges and pays the VAT of every country,
    sends the receipt and answers for refunds, for 3.5% more. So it refuses custom_text and adaptive_pricing, and wants to know what kind of thing this is. */
export async function checkout(player: string, fine = false, at = stripe()) {
  const metadata = { what: WHAT, ...(fine && { pass: PASS }) }, hours = fine ? FINE.HOURS : HOURS;
  const s = await at.checkout.sessions.create({
    mode: 'payment',
    managed_payments: { enabled: true },
    line_items: [{ quantity: 1, price_data: {
      currency: 'eur', unit_amount: fine ? FINE.CENTS : CENTS, tax_behavior: 'inclusive', // the price is the price: left out, the VAT comes on top
      product_data: {
        name: `${fine ? FINE.NAME : 'Ταρίφας'}: ${hours} ώρες με κουβέντα και χωρίς ουρά`, tax_code: 'txcd_10201003', // a video game, streamed, for a limited time
        description: `Οι πελάτες σάς ακούν και απαντούν, και μπαίνετε αμέσως στην πόλη, όσοι κι αν περιμένουν.${fine ? ` ${FINE.SOLD}` : ''} Πληρώνοντας ζητάτε να αρχίσουν αμέσως οι ${hours} ώρες. Όροι: ${SITE.replace(/^https?:\/\//, '')}/oroi`,
      },
    } }],
    client_reference_id: player,
    metadata,
    payment_intent_data: { metadata },
    success_url: `${SITE}/?pay={CHECKOUT_SESSION_ID}`,
    cancel_url: SITE,
    locale: 'el',
    submit_type: 'pay',
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // half an hour is the least Stripe allows
  });
  return s.url!;
}

type Session = Pick<Stripe.Checkout.Session, 'id' | 'payment_status' | 'client_reference_id' | 'metadata' | 'amount_total' | 'payment_intent'>;
const name = (o: string | { id: string } | null) => (typeof o === 'string' ? o : o?.id || null);

/** Somebody has paid: writes it down, once, however often and from however many sides we hear of it. Which pass it was says the session, as we have made it. Either way they can play that many hours more. False if there is nothing to write down (yet).
    A plain one begins where the last of what they have ends. The finer one is good from now on, also for what is left of those that were paid for. What lasts longer than that waits until it is over:
    a code that was given may be good for a year, and the extras are not. The hours of such a code grow along, so that they still say when it was first typed in. */
export async function grant(s: Session) {
  if (s.metadata?.what !== WHAT || s.payment_status === 'unpaid') return false;
  const who = s.client_reference_id, fine = s.metadata.pass === PASS, hours = fine ? FINE.HOURS : HOURS, theirs = sql`player_id = ${who}::uuid and refunded_at is null and until > now()`;
  const from = fine ? sql`now() + (select coalesce(sum(until - greatest(now(), until - hours * interval '1 hour')), interval '0') from passes where ${theirs} and kind = 'paid')`
    : sql`greatest(now(), (select max(until) from passes where ${theirs}))`;
  await rows(sql`
    with bought as (
      insert into passes (id, code, kind, fine, hours, player_id, cents, payment, until)
      values (${s.id}, ${make()}, 'paid', ${fine}, ${hours}, ${who}::uuid, ${s.amount_total ?? (fine ? FINE.CENTS : CENTS)}, ${name(s.payment_intent)}, ${from} + ${hours} * interval '1 hour')
      on conflict (id) do nothing returning until - hours * interval '1 hour' as starts, hours as more)
    update passes set until = until + more * interval '1 hour', hours = case kind when 'paid' then hours else hours + more end from bought
    where ${fine} and ${theirs} and until > starts returning id`); // the same code twice is an error, and Stripe tells us again
  return true;
}
/** The money went back, or the bank took it back. Also when it was only some of it: who changes their mind gets the hours that are left, and those are over (app/(text)/oroi). What was bought on top of it begins that much sooner, and so does a code that has waited for it.
    The city looks at once, or whoever is in would stay until the pass runs out. */
export async function revoke(payment: string) {
  await rows(sql`
    with gone as (update passes set refunded_at = now() where payment = ${payment} and refunded_at is null
                  returning player_id as who, fine as finer, created_at as born, until as ends, until - greatest(now(), until - hours * interval '1 hour') as rest)
    update passes set until = until - rest from gone
    where player_id = who and rest > interval '0' and refunded_at is null and (until - hours * interval '1 hour' >= ends or (finer and kind <> 'paid' and until > ends and until - hours * interval '1 hour' < born)) returning id`);
  await rows(sql`select pg_notify('city', '')`);
}

/** The pass this player has now, or null: the one that lasts longest. fine: until when they have the extras, or 0. */
export async function held(player: string | null): Promise<Paid | null> {
  if (!player) return null;
  const [p] = await (await db()).select({ id: passes.id, code: passes.code, kind: passes.kind, until: passes.until, since: passes.createdAt, fine: sql<number | null>`extract(epoch from max(${passes.until}) filter (where ${FINER}) over ())::float8` }).from(passes)
    .where(and(eq(passes.playerId, player), isNull(passes.refundedAt), gt(passes.until, sql`now()`))).orderBy(desc(passes.until)).limit(1);
  return p ? { id: p.id, code: p.code, free: p.kind !== 'paid', until: +p.until!, fine: Math.floor((p.fine || 0) * 1000), day: p.since.toISOString().slice(0, 10) } : null;
}

/** Somebody comes back from Stripe, or types in a code: from now on the pass is in this browser and nowhere else.
    ok: it is theirs. wait: Stripe does not have the money yet. over: it was good once. */
export async function claim(what: string, player: string): Promise<'ok' | 'wait' | 'over' | 'unknown'> {
  const id = /^cs_[a-z]+_\w{10,250}$/.test(what) ? what : null, code = id ? null : read(what);
  if (!id && !code) return 'unknown';
  const d = await db(), look = async () => (await d.select().from(passes).where(id ? eq(passes.id, id) : eq(passes.code, code!)))[0];
  let p = await look();
  if (!p) {
    if (!id || !sells()) return 'unknown';
    const s = await stripe().checkout.sessions.retrieve(id).catch((e) => {
      if (e instanceof Stripe.errors.StripeInvalidRequestError) return null; // there is no such payment
      throw e;
    });
    if (s?.metadata?.what !== WHAT) return 'unknown';
    if (!(await grant(s))) return 'wait';
    p = await look();
  }
  if (p.refundedAt || (p.until && +p.until < Date.now())) return 'over';
  // the hours of a code that was given begin with the first who types it in
  if (p.playerId !== player || !p.until) await d.update(passes).set({ playerId: player, until: sql`coalesce(until, now() + hours * interval '1 hour')` }).where(eq(passes.id, p.id));
  // a finer one that ends sooner comes along: the menu shows one code, that of the last
  if (p.playerId && p.playerId !== player && p.until) await d.update(passes).set({ playerId: player }).where(and(eq(passes.playerId, p.playerId), ne(passes.id, p.id), isNull(passes.refundedAt), gt(passes.until, sql`now()`), lt(passes.until, p.until), FINER));
  return 'ok';
}

/** Something Stripe tells us by itself. text: exactly as it came, or the signature does not fit. */
export async function hear(text: string, signature: string) {
  const e = stripe().webhooks.constructEvent(text, signature, key('STRIPE_WEBHOOK_SECRET'));
  if (e.type === 'checkout.session.completed' || e.type === 'checkout.session.async_payment_succeeded') return void (await grant(e.data.object));
  if (e.type !== 'charge.refunded' && e.type !== 'charge.dispute.created') return;
  const payment = name(e.data.object.payment_intent);
  if (payment) await revoke(payment);
}

/** Tells the city who has paid. It sees to it that one pass is not in two cabs. Last, until when the others see a finer cab: a city from before there was one does not read that far. */
export const seat = (player: string, p: Paid) => seal(`${p.until} ${p.id}${p.fine ? ` ${p.fine}` : ''}`, `paid ${player} `);

export type Sale = { id: string; fine: boolean; at: Date; until: Date; cents: number; refunded: boolean };
const BOUGHT = eq(passes.kind, 'paid');
/** For /admin: the last ones, and how much in the last 30 days, without what went back. */
export async function sales() {
  const d = await db();
  const [[sum], last] = await Promise.all([
    d.select({ n: sql<number>`count(*)::int`, cents: sql<number>`coalesce(sum(cents), 0)::int` }).from(passes).where(and(BOUGHT, isNull(passes.refundedAt), gt(passes.createdAt, sql`now() - interval '30 days'`))),
    d.select({ ...getTableColumns(passes), fine: FINER }).from(passes).where(BOUGHT).orderBy(desc(passes.createdAt)).limit(20),
  ]);
  return { ...sum, last: last.map((p): Sale => ({ id: p.id, fine: p.fine, at: p.createdAt, until: p.until!, cents: p.cents, refunded: !!p.refundedAt })) };
}
