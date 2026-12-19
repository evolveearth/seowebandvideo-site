/* EE-SHARE-REWARDS.JS v1.0.0 (built 2026-12-19 from evolveearth/evolveearth shared/share-rewards; do not edit this copy,
   edit the master and run build.mjs, which re-copies it into every site).
   DOES: one small "Share and save" button on every business website. Each app a visitor shares to takes
         pctPerApp % off their order on THIS site (honor system, Joseph's Dec 19 2026 rule: no check that they posted).
         Every share link carries the visitor's own code, so friends who arrive are counted, and their sign-ups and
         purchases are credited to the person who shared (hidden form fields + checkout fields).
   IN:   the site's own settings below (picked by the address), <html data-ee-share="inline"> hides the floating
         button (then any element with data-ee-share-open opens the panel), data-ee-share="off" turns it off.
   OUT:  window.EEShare = { state(), percent(), checkoutFields(), open() }, localStorage "ee-share:v1:<site>",
         hidden inputs ref / ref_via / share_code on this site's own forms.
   SAFE: runs once, touches nothing else on the page, and if anything fails the page stays as it was. */
(function () {
  'use strict';
  if (window.EEShare) return;
  var CFG = {"APPS":{"instagram":{"label":"Instagram","how":"copy","open":"https://www.instagram.com/"},"facebook":{"label":"Facebook","how":"url","url":"https://www.facebook.com/sharer/sharer.php?u={url}"},"x":{"label":"X","how":"url","url":"https://twitter.com/intent/tweet?text={text}&url={url}"},"tiktok":{"label":"TikTok","how":"copy","open":"https://www.tiktok.com/upload"},"linkedin":{"label":"LinkedIn","how":"url","url":"https://www.linkedin.com/sharing/share-offsite/?url={url}"},"pinterest":{"label":"Pinterest","how":"url","url":"https://pinterest.com/pin/create/button/?url={url}&description={text}"}},"SITES":{"bestofmusthave.com":{"brand":"Best of Must Have","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","pinterest"],"text":"I found my chakra gift picks at Best of Must Have. I get a little off my order for sharing this.","offer":"off your order here"},"seowebandvideo.com":{"brand":"SEO Web and Video","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","linkedin"],"text":"Free tools to get found on Google and in AI answers, from SEO Web and Video. I get a little off for sharing this.","offer":"off your order here"},"closingclaims.com":{"brand":"Closing Claims","on":true,"pctPerApp":1,"apps":["linkedin","facebook","x","instagram","tiktok"],"audience":"adjusters and IA firms","text":"Adjusters and IA firms: Closing Claims connects adjusters with firms and carriers nationwide. I get a little off their tools for sharing this.","offer":"off Closing Claims tools","bonus":"You also earn a bonus when an adjuster or firm joins or buys through your link.","pick":[{"id":"network","label":"Closing Claims","path":"/adjusters/","text":"Adjusters: join the Closing Claims network and get daily and storm assignments nationwide."},{"id":"supplementer","label":"Supplementer","path":"/adjuster-supplement-review/","text":"Adjusters and IA firms: the Closing Claims Supplementer reviews incoming supplements line by line and drafts the response."},{"id":"estimator","label":"Estimator","path":"/firms/#estimates","text":"Adjusters and IA firms: the Closing Claims Estimator writes Xactimate estimates you verify."}]},"preprestore.com":{"brand":"PrepRestore","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Getting ready for storm season with PrepRestore: checklists, kits and trusted local help. I get a little off for sharing this.","offer":"off your order here"},"evolveearth.com":{"brand":"Evolve Earth","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Evolve Earth: retreats, healing and conscious living. I get a little off for sharing this.","offer":"off your order here"},"oshna.com":{"brand":"OSHNA","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"OSHNA: guidance, sound and healing. I get a little off for sharing this.","offer":"off your order here"},"tantricunity.com":{"brand":"Tantric Unity","on":true,"pctPerApp":1,"apps":["instagram","x","tiktok"],"text":"Tantric Unity: courses and connection. I get a little off for sharing this.","offer":"off your order here"},"poweryogadiet.com":{"brand":"Power Yoga Diet","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok","pinterest"],"text":"Power Yoga Diet: meal plans for your element. I get a little off for sharing this.","offer":"off your plan"},"hibalove.com":{"brand":"Hi Ba Love","on":true,"pctPerApp":1,"apps":["instagram","facebook","x","tiktok"],"text":"Hi Ba Love: small healing apps for every chakra. I get a little off for sharing this.","offer":"off your order here"},"onetruedao.com":{"brand":"One True DAO","on":false,"pctPerApp":1,"apps":[],"text":"","offer":""}}};
  var html = document.documentElement;
  var mode = (html.getAttribute('data-ee-share') || '').toLowerCase();
  if (mode === 'off') return;
  var host = location.hostname.toLowerCase().replace(/^www\./, '');
  var key = Object.keys(CFG.SITES).filter(function (k) { return host === k || host.slice(-k.length - 1) === '.' + k; })[0];
  var forced = html.getAttribute('data-ee-share-site');
  if (forced && CFG.SITES[forced]) key = forced;
  var site = key && CFG.SITES[key];
  if (!site || !site.on || !site.apps.length) return;

  var SKEY = 'ee-share:v1:' + key, DAY = 864e5;
  function load() { try { return JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {} }
  function newCode() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', c = ''; for (var i = 0; i < 7; i++) c += a[Math.floor(Math.random() * a.length)]; return c; }
  var S = load();
  if (!/^[a-z0-9]{7}$/.test(S.code || '')) S.code = newCode();
  S.apps = S.apps || {};

  /* A friend arriving from someone's share link: remember who sent them (first link wins, kept 30 days). */
  try {
    var q = new URLSearchParams(location.search), r = (q.get('ref') || '').toLowerCase();
    if (/^[a-z0-9]{7}$/.test(r) && r !== S.code && !(S.ref && Date.now() - (S.refAt || 0) < 30 * DAY)) {
      S.ref = r; S.refVia = String(q.get('utm_source') || '').slice(0, 20); S.refAt = Date.now();
    }
  } catch (e) {}
  if (S.ref && Date.now() - (S.refAt || 0) > 30 * DAY) { delete S.ref; delete S.refVia; delete S.refAt; }
  save(S);

  function unlocked() { return site.apps.filter(function (a) { return S.apps[a]; }); }
  function percent() { return Math.min(unlocked().length, site.apps.length) * site.pctPerApp; }
  function pickNow() { return (site.pick || [])[S.pickIdx || 0] || null; }
  function shareUrl(app) {
    var p = pickNow(), u = new URL(p ? p.path : location.pathname + location.hash, location.origin);
    u.searchParams.set('ref', S.code); u.searchParams.set('utm_source', app);
    u.searchParams.set('utm_medium', 'share'); u.searchParams.set('utm_campaign', 'share-rewards');
    return u.toString();
  }
  function shareText() { var p = pickNow(); return (p && p.text) || site.text; }
  function track(name, data) { try { if (window.zaraz && zaraz.track) zaraz.track(name, data); if (window.gtag) gtag('event', name, data); } catch (e) {} }

  function doShare(app) {
    var A = CFG.APPS[app], url = shareUrl(app), text = shareText();
    if (!A) return;
    S.apps[app] = Date.now(); save(S); paint(); fillForms();
    track('share_reward', { app: app, site: key, percent: percent() });
    if (A.how === 'url') {
      window.open(A.url.replace('{url}', encodeURIComponent(url)).replace('{text}', encodeURIComponent(text)), '_blank', 'noopener,width=620,height=640');
      return;
    }
    /* Instagram and TikTok have no share page on the web: use the phone's share sheet, else copy and open the app. */
    if (navigator.share && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      navigator.share({ title: site.brand, text: text, url: url }).catch(function () {});
      return;
    }
    var done = function () { note('Copied. Paste it into your ' + A.label + ' post or story.'); window.open(A.open, '_blank', 'noopener'); };
    try { navigator.clipboard.writeText(text + ' ' + url).then(done, done); } catch (e) { done(); }
  }

  /* Credit sign-ups to whoever shared: add hidden fields to this site's own forms (not search boxes). */
  function fillForms() {
    var fs = document.querySelectorAll('form');
    for (var i = 0; i < fs.length; i++) {
      var f = fs[i], m = (f.getAttribute('method') || 'get').toLowerCase(), act = f.getAttribute('action') || '';
      if (m !== 'post' || (/^https?:/i.test(act) && act.indexOf(location.host) < 0)) continue;
      [['ref', S.ref || ''], ['ref_via', S.refVia || ''], ['share_code', S.code]].forEach(function (p) {
        var inp = f.querySelector('input[name="' + p[0] + '"][data-ee-share]');
        if (!inp) { inp = document.createElement('input'); inp.type = 'hidden'; inp.name = p[0]; inp.setAttribute('data-ee-share', ''); f.appendChild(inp); }
        inp.value = p[1];
      });
    }
  }

  var css = '.ees-fab{position:fixed;left:16px;bottom:16px;z-index:2147483000;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line,rgba(26,27,31,.16));background:var(--surface,var(--bg,#fff));color:var(--ink,#1a1b1f);font:600 14px/1 var(--font-body,inherit);box-shadow:0 4px 16px rgba(0,0,0,.12);cursor:pointer}' +
    '.ees-fab b{color:var(--accent,#8c3b22)}' +
    '.ees-pan{position:fixed;left:16px;bottom:72px;z-index:2147483001;width:min(340px,calc(100vw - 32px));max-height:calc(100vh - 96px);overflow:hidden;padding:16px;border-radius:16px;border:1px solid var(--line,rgba(26,27,31,.16));background:var(--surface,var(--bg,#fff));color:var(--ink,#1a1b1f);font:14px/1.35 var(--font-body,inherit);box-shadow:0 10px 32px rgba(0,0,0,.18)}' +
    '.ees-pan[hidden]{display:none}.ees-pan h2{font:600 16px/1.2 var(--font-body,inherit);margin:0 0 4px}.ees-pan p{margin:0 0 10px;color:var(--ink-soft,#55575f)}' +
    '.ees-x{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;background:none;color:inherit;font-size:20px;cursor:pointer}' +
    '.ees-picks,.ees-apps{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}' +
    '.ees-picks button,.ees-apps button{min-height:40px;padding:0 12px;border-radius:999px;border:1px solid var(--line,rgba(26,27,31,.16));background:transparent;color:inherit;font:inherit;cursor:pointer}' +
    '.ees-picks button[aria-pressed=true]{background:var(--ink,#1a1b1f);color:var(--surface,var(--bg,#fff))}' +
    '.ees-apps button span{margin-left:6px;color:var(--accent,#8c3b22);font-weight:600}.ees-apps button.on span{color:inherit}' +
    '.ees-apps button.on{border-color:var(--accent,#8c3b22)}.ees-sum{font-weight:600;color:var(--ink,#1a1b1f)!important}.ees-note{min-height:1.3em;font-size:13px}' +
    '.ees-fine{font-size:12px}';
  var fab, pan;
  function note(t) { var n = pan && pan.querySelector('.ees-note'); if (n) n.textContent = t; }
  function build() {
    if (pan) return;
    var st = document.createElement('style'); st.id = 'ee-share-css'; st.textContent = css; document.head.appendChild(st);
    pan = document.createElement('div'); pan.className = 'ees-pan'; pan.hidden = true;
    pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', 'Share and save');
    document.body.appendChild(pan);
    pan.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('ees-x')) return close();
      if (b.hasAttribute('data-pick')) { S.pickIdx = +b.getAttribute('data-pick'); save(S); return paint(); }
      if (b.hasAttribute('data-app')) doShare(b.getAttribute('data-app'));
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    if (mode !== 'inline') {
      fab = document.createElement('button'); fab.type = 'button'; fab.className = 'ees-fab';
      fab.setAttribute('aria-haspopup', 'dialog'); fab.addEventListener('click', function () { pan.hidden ? open() : close(); });
      document.body.appendChild(fab);
    }
    document.addEventListener('click', function (e) { var o = e.target.closest && e.target.closest('[data-ee-share-open]'); if (o) { e.preventDefault(); open(); } });
    paint();
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function paint() {
    var pct = percent(), max = site.apps.length * site.pctPerApp;
    if (fab) fab.innerHTML = pct ? 'Shared · <b>' + pct + '% off</b>' : 'Share · save <b>' + max + '%</b>';
    if (!pan) return;
    var p = site.pick ? '<div class="ees-picks" aria-label="What to share">' + site.pick.map(function (x, i) {
      return '<button type="button" data-pick="' + i + '" aria-pressed="' + ((S.pickIdx || 0) === i) + '">' + esc(x.label) + '</button>'; }).join('') + '</div>' : '';
    pan.innerHTML = '<button type="button" class="ees-x" aria-label="Close">×</button>' +
      '<h2>Share and save</h2>' +
      '<p>Each app you share to takes ' + site.pctPerApp + '% ' + esc(site.offer) + '.' + (site.audience ? ' Made for ' + esc(site.audience) + '.' : '') + '</p>' + p +
      '<div class="ees-apps">' + site.apps.map(function (a) {
        var on = !!S.apps[a];
        return '<button type="button" data-app="' + a + '"' + (on ? ' class="on"' : '') + '>' + esc(CFG.APPS[a].label) + '<span>' + (on ? '✓ ' + site.pctPerApp + '%' : '+' + site.pctPerApp + '%') + '</span></button>'; }).join('') + '</div>' +
      '<p class="ees-sum">' + (pct ? 'You have ' + pct + '% off. It comes off at checkout on this site.' : 'Pick an app to share and start saving.') + '</p>' +
      (site.bonus ? '<p>' + esc(site.bonus) + '</p>' : '') +
      '<p class="ees-note" role="status" aria-live="polite"></p>' +
      '<p class="ees-fine">Your link has your own code, so friends who visit are counted for you.</p>';
  }
  function open() { build(); pan.hidden = false; if (fab) fab.setAttribute('aria-expanded', 'true'); track('share_panel_open', { site: key }); var f = pan.querySelector('button[data-app]'); if (f) f.focus(); }
  function close() { if (!pan) return; pan.hidden = true; if (fab) fab.setAttribute('aria-expanded', 'false'); }

  window.EEShare = {
    site: key,
    state: function () { return { code: S.code, apps: unlocked(), percent: percent(), ref: S.ref || '', refVia: S.refVia || '' }; },
    percent: percent,
    /* Merge into the body sent to this site's /api/checkout so the server can apply the discount and credit the sharer. */
    checkoutFields: function () { return { share: { code: S.code, apps: unlocked() }, ref: S.ref || '', ref_via: S.refVia || '' }; },
    open: open
  };
  function start() { try { build(); fillForms(); } catch (e) { if (window.console) console.warn('ee-share:', e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
