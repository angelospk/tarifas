// Tells Stripe where to send word that somebody has paid, and prints the secret it signs those messages with. deploy/up.sh runs it
// once for each key and address: with STRIPE_SECRET_KEY and SITE_URL set, node tools/stripe.mjs
import Stripe from 'stripe';

const { STRIPE_SECRET_KEY: key, SITE_URL: site } = process.env;
if (!key || !site?.startsWith('https://')) throw new Error('STRIPE_SECRET_KEY and an https SITE_URL are needed');
const stripe = new Stripe(key), url = `${site}/pay/hook`;
const made = await stripe.webhookEndpoints.create({
  url, api_version: Stripe.API_VERSION, description: 'Ταρίφας',
  enabled_events: ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'charge.refunded', 'charge.dispute.created'],
});
// the secret is shown only when an address is new. One of ours from before goes once there is another: without any we would hear of no payment at all
for await (const old of stripe.webhookEndpoints.list({ limit: 100 })) if (old.url === url && old.id !== made.id) await stripe.webhookEndpoints.del(old.id);
console.log(made.secret);
