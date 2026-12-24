// DOES: Newsletter sign-up for seowebandvideo.com/newsletter. POST {email, name?, website(honeypot)} -> adds the
//       person to the SEO Web and Video list in Brevo, so nothing goes through n8n or another site's PHP form.
// IN:   Pages secrets BREVO_API_KEY and BREVO_LIST_ID (the numeric id of the SEO Web and Video list in Brevo).
//       Until both exist it answers {ok:false, reason:"not_open"} and the page shows the info@ email instead.
// SAFETY: same-site posts only (Origin must be seowebandvideo.com or its pages.dev preview), one email per call,
//         about 5 sign-ups per visitor address per hour, honeypot field, no data kept here.
// Built 2026-12-24 by Claude (newsletters thread). Sends no email; Brevo's own double opt-in, if turned on, does that.
const HITS = new Map();
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const OK_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?(seowebandvideo\.com|seowebandvideo\.pages\.dev)$/;

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin') || '';
  if (origin && !OK_ORIGIN.test(origin)) return json({ ok: false, reason: 'forbidden' }, 403);
  let body = {};
  try {
    const t = request.headers.get('content-type') || '';
    body = t.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch { return json({ ok: false, reason: 'bad_request' }, 400); }
  if (body.website) return json({ ok: true });                     // honeypot: quietly accept bots
  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, reason: 'bad_email' }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'x'; const now = Date.now();
  const list = (HITS.get(ip) || []).filter(x => now - x < 3600e3);
  if (list.length >= 5) return json({ ok: false, reason: 'slow_down' }, 429);
  list.push(now); HITS.set(ip, list);
  const key = env.BREVO_API_KEY, listId = parseInt(env.BREVO_LIST_ID, 10);
  if (!key || !listId) return json({ ok: false, reason: 'not_open' }, 503);
  const name = String(body.name || '').trim().slice(0, 80);
  const r = await fetch('https://api.brevo.com/v3/contacts', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email, listIds: [listId], updateEnabled: true, attributes: name ? { FIRSTNAME: name } : {} }),
  });
  if (r.ok || r.status === 204) return json({ ok: true });
  return json({ ok: false, reason: 'not_open' }, 502);
}
export const onRequest = () => json({ ok: false, reason: 'post_only' }, 405);
