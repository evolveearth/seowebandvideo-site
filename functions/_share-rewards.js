/* _share-rewards.js (built 2026-12-19 from evolveearth/evolveearth shared/share-rewards; do not edit this copy).
   DOES: server side of Share and save for a site's /api/checkout (Cloudflare Pages Functions).
         Works out the share discount from the apps the buyer shared to (honor system, capped by the site's settings),
         puts one Stripe coupon on the Checkout Session (made once, reused after), and writes who shared and who
         referred into the order's metadata so the CFO agent can pay sharer bonuses.
   IN:   applyShareRewards(form, body, env, siteKey): form = URLSearchParams for POST /v1/checkout/sessions,
         body = the JSON the browser sent (EEShare.checkoutFields() merged in), env.STRIPE_SECRET_KEY.
   OUT:  { percent } and the form updated in place. Never throws: on any problem the buyer pays full price. */
const CFG = {"APPS":{"instagram":{"label":"Instagram","how":"copy","open":"https://www.instagram.com/"},"facebook":{"label":"Facebook","how":"url","url":"https://www.facebook.com/sharer/sharer.php?u={url}"},"x":{"label":"X","how":"url","url":"https://twitter.com/intent/tweet?text={text}&url={url}"},"tiktok":{"label":"TikTok","how":"copy","open":"https://www.tiktok.com/upload"},"linkedin":{"label":"LinkedIn","how":"url","url":"https://www.linkedin.com/sharing/share-offsite/?url={url}"},"pinterest":{"label":"Pinterest","how":"url","url":"https://pinterest.com/pin/create/button/?url={url}&description={text}"}},"SITES":{"bestofmusthave.com":{"brand":"Best of Must Have","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","pinterest"],"text":"I found my chakra gift picks at Best of Must Have. I get a little off my order for sharing this.","offer":"off your order here"},"seowebandvideo.com":{"brand":"SEO Web and Video","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","linkedin"],"text":"Free tools to get found on Google and in AI answers, from SEO Web and Video. I get a little off for sharing this.","offer":"off your order here"},"closingclaims.com":{"brand":"Closing Claims","on":true,"pctPerApp":1,"apps":["linkedin","facebook","x","instagram","tiktok"],"audience":"adjusters and IA firms","text":"Adjusters and IA firms: Closing Claims connects adjusters with firms and carriers nationwide. I get a little off their tools for sharing this.","offer":"off Closing Claims tools","bonus":"You also earn a bonus when an adjuster or firm joins or buys through your link.","pick":[{"id":"network","label":"Closing Claims","path":"/adjusters/","text":"Adjusters: join the Closing Claims network and get daily and storm assignments nationwide."},{"id":"supplementer","label":"Supplementer","path":"/adjuster-supplement-review/","text":"Adjusters and IA firms: the Closing Claims Supplementer reviews incoming supplements line by line and drafts the response."},{"id":"estimator","label":"Estimator","path":"/firms/#estimates","text":"Adjusters and IA firms: the Closing Claims Estimator writes Xactimate estimates you verify."}]},"preprestore.com":{"brand":"PrepRestore","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Getting ready for storm season with PrepRestore: checklists, kits and trusted local help. I get a little off for sharing this.","offer":"off your order here"},"evolveearth.com":{"brand":"Evolve Earth","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Evolve Earth: retreats, healing and conscious living. I get a little off for sharing this.","offer":"off your order here"},"oshna.com":{"brand":"OSHNA","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"OSHNA: guidance, sound and healing. I get a little off for sharing this.","offer":"off your order here"},"tantricunity.com":{"brand":"Tantric Unity","on":true,"pctPerApp":1,"apps":["instagram","x","tiktok"],"text":"Tantric Unity: courses and connection. I get a little off for sharing this.","offer":"off your order here"},"poweryogadiet.com":{"brand":"Power Yoga Diet","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","pinterest"],"text":"Power Yoga Diet: meal plans for your element. I get a little off for sharing this.","offer":"off your plan"},"hibalove.com":{"brand":"Hi Ba Love","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Hi Ba Love: small healing apps for every chakra. I get a little off for sharing this.","offer":"off your order here"},"onetruedao.com":{"brand":"One True DAO","on":false,"pctPerApp":1,"apps":[],"text":"","offer":""}}};

export function sharePercent(body, siteKey) {
  const site = CFG.SITES[siteKey];
  if (!site || !site.on) return 0;
  const apps = (body && body.share && Array.isArray(body.share.apps)) ? body.share.apps : [];
  const valid = [...new Set(apps.map(String))].filter(a => site.apps.includes(a));
  return Math.min(valid.length, site.apps.length) * site.pctPerApp;
}

const clean = (v, n) => String(v == null ? '' : v).replace(/[^a-z0-9_-]/gi, '').slice(0, n);

export async function applyShareRewards(form, body, env, siteKey, fetchImpl) {
  const f = fetchImpl || fetch;
  const pct = sharePercent(body, siteKey);
  const code = clean(body && body.share && body.share.code, 12);
  if (code) form.set('metadata[share_code]', code);
  const ref = clean(body && body.ref, 12);
  if (ref && ref !== code) { form.set('metadata[ref]', ref); form.set('metadata[ref_via]', clean(body.ref_via, 20)); }
  if (!pct || !env || !env.STRIPE_SECRET_KEY) return { percent: 0 };
  form.set('metadata[share_apps]', ((body.share && body.share.apps) || []).map(a => clean(a, 12)).join(','));
  const id = 'ee-share-' + pct + 'pct';
  const auth = { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY };
  try {
    let r = await f('https://api.stripe.com/v1/coupons/' + id, { headers: auth });
    if (r.status === 404) {
      const c = new URLSearchParams({ id, percent_off: String(pct), duration: 'once', name: 'Share and save ' + pct + '% off' });
      r = await f('https://api.stripe.com/v1/coupons', { method: 'POST', headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' }, body: c });
    }
    if (!r.ok) return { percent: 0 };
    form.set('discounts[0][coupon]', id);
    form.set('metadata[share_percent]', String(pct));
    return { percent: pct };
  } catch (e) { return { percent: 0 }; }
}
