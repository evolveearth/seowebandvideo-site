// DOES: After payment, GET ?session_id=... -> confirms with Stripe that it is paid and returns the download links. Built 2026-12-19 by Claude.
import { CATALOG } from '../_catalog.js';
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('session_id') || '';
  if (!/^cs_[A-Za-z0-9_]+$/.test(id) || !env.STRIPE_SECRET_KEY) return json({ ok: false }, 400);
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + id, { headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY } });
  const s = await r.json();
  if (!r.ok || s.payment_status !== 'paid' || (s.metadata || {}).site !== 'seowebandvideo') return json({ ok: false, status: s.payment_status || 'unknown' });
  const items = String((s.metadata || {}).items || '').split(',').filter(i => CATALOG[i]);
  return json({ ok: true, items: items.map(i => ({ name: CATALOG[i].name, download: CATALOG[i].download })) });
}
