// DOES: On-site checkout for the cart. POST {email, items:[ids]} -> Stripe embedded Checkout session; the buyer never leaves the site.
// IN:   Pages secrets STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY (Joseph's own Stripe account "Evolve Earth Productions").
// OUT:  {mount:true, client_secret, publishable_key} or {ok:false,error}. Built 2026-12-19 by Claude.
import { CATALOG } from '../_catalog.js';
import { applyShareRewards } from '../_share-rewards.js'; // Share and save discount + who referred (added 2026-12-19)
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PUBLISHABLE_KEY) return json({ ok: false, error: 'checkout_not_configured' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const ids = [...new Set((b.items || []).filter(i => CATALOG[i]))].slice(0, 10);
  if (!ids.length) return json({ ok: false, error: 'Nothing in this cart can be bought yet.' }, 400);
  const origin = new URL(request.url).origin;
  const f = new URLSearchParams();
  f.set('mode', 'payment'); f.set('ui_mode', 'embedded');
  f.set('return_url', origin + '/tools/thanks/?session_id={CHECKOUT_SESSION_ID}');
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email || '')) f.set('customer_email', b.email);
  ids.forEach((id, i) => { f.set(`line_items[${i}][price]`, CATALOG[id].price); f.set(`line_items[${i}][quantity]`, '1'); });
  f.set('metadata[site]', 'seowebandvideo'); f.set('metadata[items]', ids.join(',')); if (b.ref) f.set('metadata[ref]', String(b.ref).slice(0, 80));
  await applyShareRewards(f, b, env, 'seowebandvideo.com');
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded' }, body: f });
  const s = await r.json();
  if (!r.ok) return json({ ok: false, error: 'Checkout could not start. Please try again.' }, 502);
  return json({ mount: true, client_secret: s.client_secret, publishable_key: env.STRIPE_PUBLISHABLE_KEY });
}
