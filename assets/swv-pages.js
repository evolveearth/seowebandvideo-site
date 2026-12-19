/* SEO Web and Video · shared behaviour for /tools, /guides, /open-source (2026-12-19).
   Sign-ups save to the shared Evolve Earth lead store (same one the site chat uses).
   Cart: items stay on this site. Checkout runs on this page once the shared checkout service is live
   (window.SWV_CHECKOUT_URL); until then an order request is saved so nobody is lost. No payment links. */
(function(){
  var LEAD = 'https://chat.evolveearth.com/api/lead';
  var SITE = 'seowebandvideo';
  var CHECKOUT = window.SWV_CHECKOUT_URL || '/api/checkout';
  /* Share and save (global share-rewards module, master in evolveearth/evolveearth shared/share-rewards). Added 2026-12-19 by claude-opus-5-5. */
  if(!window.EEShare && !document.querySelector('script[src*="ee-share-rewards.js"]')){ var ees = document.createElement('script'); ees.src = '/assets/ee-share-rewards.js'; ees.defer = true; document.head.appendChild(ees); }
  var sid; try{ sid = localStorage.getItem('swv_sid'); if(!sid){ sid = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()); localStorage.setItem('swv_sid', sid); } }catch(e){ sid = String(Date.now()); }
  var ref = ''; try{ var q = new URLSearchParams(location.search); ref = q.get('ref') || q.get('utm_source') || ''; if(ref) localStorage.setItem('swv_ref', ref); else ref = localStorage.getItem('swv_ref') || ''; }catch(e){}
  function track(ev, d){ try{ var f = window.swvTrackLead; if(f) f(ev, d); }catch(e){} }
  function lead(body){
    body.site = SITE; body.session_id = sid; body.page = location.href.slice(0, 300);
    if(ref) body.message = (body.message ? body.message + ' · ' : '') + 'ref=' + ref;
    return fetch(LEAD, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)})
      .then(function(r){ return r.json().catch(function(){ return {ok: r.ok}; }); });
  }
  var okEmail = function(v){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v); };

  document.addEventListener('submit', function(e){
    var f = e.target; if(!f.matches('form[data-lead]')) return; e.preventDefault();
    var em = f.querySelector('input[type=email]'), msg = f.querySelector('.g-msg'), btn = f.querySelector('button[type=submit]');
    if(!okEmail(em.value.trim())){ msg.textContent = 'Please enter a valid email address.'; em.focus(); return; }
    var site = f.querySelector('input[name=site]'), seg = '';
    var intent = f.dataset.lead, kind = f.dataset.kind;
    btn.disabled = true; msg.textContent = 'Saving…';
    var seenList = ''; try{ seenList = JSON.parse(localStorage.getItem('swv_seen') || '[]').join(','); }catch(e){}
    lead({email: em.value.trim(), intent: intent + (seenList ? '|viewed=' + seenList.slice(0, 200) : ''), website: (f.querySelector('.g-hp')||{}).value || '',
          message: (kind === 'request' ? 'Asked for: ' + intent + (site && site.value ? ' · site ' + site.value : '') : 'Joined: ' + intent + ' (' + kind + ')') })
      .then(function(j){
        if(j && j.ok){
          msg.textContent = kind === 'request' ? 'Thank you. Your report is on its way, and a person reads every request.' : (kind === 'private' ? 'You are on the waitlist.' : (kind === 'pro' ? 'You are on the pro list. We email you when your back end opens.' : 'You are in. Watch your inbox.'));
          track('Lead', {content_name: intent});
          listen(f, em.value.trim(), intent);
          var after = f.closest('.g-offer') && f.closest('.g-offer').querySelector('.g-after'); if(after) after.hidden = false;
        } else { btn.disabled = false; msg.textContent = (j && j.error) || 'That did not go through. Please try again.'; }
      })
      .catch(function(){ btn.disabled = false; msg.textContent = 'That did not go through. Please try again in a moment.'; });
  });

  /* listen first: after sign-up, the guide asks one open question. A/B test: half see an open question (A),
     half see one tap (B). The answer, plus which guides and tools they open later, sets their newsletter track. */
  var variant; try{ variant = localStorage.getItem('swv_ab_listen'); if(!variant){ variant = Math.random() < .5 ? 'A' : 'B'; localStorage.setItem('swv_ab_listen', variant); } }catch(e){ variant = 'A'; }
  function listen(f, email, intent){
    if(f.dataset.listened) return; f.dataset.listened = '1';
    var w = document.createElement('div'); w.className = 'g-listen';
    if(variant === 'A'){
      w.innerHTML = '<p class="g-listen-q">Welcome in. One question, so we only send you what helps: what are you working on right now?</p><textarea rows="2" maxlength="500" placeholder="For example: I make cooking videos and want more views"></textarea><button type="button" class="g-btn quiet">Send</button>';
    } else {
      w.innerHTML = '<p class="g-listen-q">Welcome in. Which is closest to you?</p><div class="g-chips">' + ['I make videos','I need videos made','I do SEO or video work for clients','I need more website visitors','I run AI agents'].map(function(c){ return '<button type="button" class="g-chip">' + c + '</button>'; }).join('') + '</div>';
    }
    f.appendChild(w);
    function send(answer){ lead({email: email, intent: 'listen:' + intent + '|ab=' + variant, message: 'Listening answer (' + variant + '): ' + answer}).then(function(){ w.innerHTML = '<p class="g-listen-q">Thank you. Your emails will be built around that.</p>'; track('CompleteRegistration', {ab: variant}); }).catch(function(){}); }
    w.addEventListener('click', function(e){ var c = e.target.closest('.g-chip'); if(c){ send(c.textContent); return; } var b = e.target.closest('.g-btn'); if(b){ var t = w.querySelector('textarea'); if(t && t.value.trim()) send(t.value.trim()); else if(t) t.focus(); } });
  }
  /* remember what each visitor opens, so the newsletter track follows real interest */
  try{ var seen = JSON.parse(localStorage.getItem('swv_seen') || '[]'); var here = location.pathname.split('/').filter(Boolean).slice(-2).join('/'); if(here && seen.indexOf(here) < 0){ seen.push(here); localStorage.setItem('swv_seen', JSON.stringify(seen.slice(-30))); } }catch(e){}

  /* free AI visibility check */
  document.addEventListener('submit', function(e){
    var f = e.target; if(!f.matches('form[data-check]')) return; e.preventDefault();
    var box = f.closest('[data-checker]'), inp = f.querySelector('input'), msg = f.querySelector('.g-msg'), btn = f.querySelector('button');
    var v = inp.value.trim(); if(!/\./.test(v)){ msg.textContent = 'Please enter your website address, like yourbusiness.com.'; inp.focus(); return; }
    btn.disabled = true; msg.textContent = 'Reading your site the way AI does…';
    fetch('/api/ai-check', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({url: v})})
      .then(function(r){ return r.json(); })
      .then(function(j){
        btn.disabled = false;
        if(!j.ok){ msg.textContent = j.error || 'That did not work. Please try again.'; return; }
        msg.textContent = '';
        var res = box.querySelector('.g-result'); res.hidden = false;
        res.querySelector('[data-score]').textContent = j.score;
        res.querySelector('[data-verdict]').textContent = j.verdict;
        res.querySelector('[data-fixes]').innerHTML = j.sample.map(function(x){ return '<li>' + x.fix.replace(/</g,'&lt;') + '</li>'; }).join('') || '<li>No basic problems found on this page.</li>';
        res.querySelector('[data-more]').textContent = j.more ? j.more + ' more fixes found. The full report lists them all, plus the questions your customers ask AI and who gets named today.' : 'The full report also checks the questions your customers ask AI and who gets named today.';
        var hid = res.querySelector('input[name=site]'); if(hid) hid.value = j.url;
        f.hidden = true; track('ViewContent', {content_name: 'ai-check', value: j.score});
      })
      .catch(function(){ btn.disabled = false; msg.textContent = 'The live check runs on seowebandvideo.com and opens there shortly. Leave your email below the button on the tools page and we send your result.'; });
  });

  /* cart */
  var cart = []; try{ cart = JSON.parse(localStorage.getItem('swv_cart') || '[]'); }catch(e){}
  function saveCart(){ try{ localStorage.setItem('swv_cart', JSON.stringify(cart)); }catch(e){} paintBtn(); }
  var box;
  function paintBtn(){ var b = document.getElementById('cart-btn'); if(!b && cart.length){ var r = document.querySelector('.g-right'); if(r){ b = document.createElement('button'); b.type = 'button'; b.id = 'cart-btn'; b.className = 'g-cart-btn'; b.addEventListener('click', openCart); r.appendChild(b); } } if(b) b.textContent = 'Cart (' + cart.length + ')'; }
  function openCart(){
    if(!box){ box = document.createElement('div'); box.className = 'g-cart'; box.setAttribute('role','dialog'); box.setAttribute('aria-label','Your cart'); document.body.appendChild(box);
      box.addEventListener('click', function(e){ if(e.target === box || e.target.matches('.g-cart-x')) box.classList.remove('open'); if(e.target.matches('[data-rm]')){ cart.splice(+e.target.dataset.rm, 1); saveCart(); openCart(); } }); }
    var total = cart.reduce(function(s,i){ return s + i.price; }, 0);
    box.innerHTML = '<form class="g-cart-box g-form" data-checkout><button type="button" class="g-cart-x" aria-label="Close">×</button><p class="g-offer-t">Your cart</p>' +
      (cart.length ? cart.map(function(i,k){ return '<div class="g-cart-row"><span>' + i.name.replace(/</g,'&lt;') + '</span><span>$' + i.price + ' <button type="button" class="g-btn quiet" data-rm="' + k + '" style="min-height:28px;padding:0 10px">Remove</button></span></div>'; }).join('') +
        '<div class="g-cart-row"><b>Total</b><b>$' + total + '</b></div><label for="cart-em">Email for your receipt and download</label><input id="cart-em" type="email" autocomplete="email" required placeholder="you@example.com"><button class="g-btn g-btn-lg" type="submit">Check out · $' + total + '</button><p class="g-msg" role="status" aria-live="polite"></p><p class="g-fine">You stay on this site. Card payments are processed by Stripe.</p>'
      : '<p class="g-offer-n">Your cart is empty.</p>') + '</form>';
    box.classList.add('open');
  }
  document.addEventListener('click', function(e){
    var a = e.target.closest('[data-add]'); if(!a) return;
    if(!cart.some(function(i){ return i.id === a.dataset.add; })) cart.push({id: a.dataset.add, name: a.dataset.name, price: +a.dataset.price});
    saveCart(); track('AddToCart', {content_name: a.dataset.add}); openCart();
  });
  document.addEventListener('submit', function(e){
    var f = e.target; if(!f.matches('form[data-checkout]')) return; e.preventDefault();
    var em = f.querySelector('#cart-em'), msg = f.querySelector('.g-msg'), btn = f.querySelector('button[type=submit]');
    if(!okEmail(em.value.trim())){ msg.textContent = 'Please enter a valid email address.'; em.focus(); return; }
    btn.disabled = true; msg.textContent = 'One moment…';
    function saveOrder(){ lead({email: em.value.trim(), intent: 'order:' + cart.map(function(i){ return i.id; }).join('+'), message: 'Order request: ' + cart.map(function(i){ return i.name + ' $' + i.price; }).join(', ')})
      .then(function(j){ if(j && j.ok){ msg.textContent = 'Your order is saved. Card checkout on this page opens very soon, and we email you the moment it does.'; track('InitiateCheckout', {}); } else { btn.disabled = false; msg.textContent = (j && j.error) || 'That did not go through. Please try again.'; } })
      .catch(function(){ btn.disabled = false; msg.textContent = 'That did not go through. Please try again in a moment.'; }); }
    /* on-site Stripe checkout; if it is not switched on yet, the order is saved so nobody is lost */
    fetch(CHECKOUT, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(Object.assign({email: em.value.trim(), items: cart.map(function(i){ return i.id; }), ref: ref}, window.EEShare ? window.EEShare.checkoutFields() : {}))})
      .then(function(r){ return r.json(); })
      .then(function(j){ if(!(j && j.mount)) throw 0; mountStripe(j, f); })
      .catch(function(){ saveOrder(); });
  });
  function mountStripe(j, f){
    function go(){ var host = document.createElement('div'); host.id = 'swv-stripe'; f.innerHTML = ''; f.appendChild(host);
      Stripe(j.publishable_key).initEmbeddedCheckout({clientSecret: j.client_secret}).then(function(c){ c.mount('#swv-stripe'); track('InitiateCheckout', {}); }); }
    if(window.Stripe) return go();
    var sc = document.createElement('script'); sc.src = 'https://js.stripe.com/v3/'; sc.onload = go; document.head.appendChild(sc);
  }
  /* thank-you page: confirm payment and show downloads */
  var ty = document.querySelector('[data-thanks]');
  if(ty){ var sid2 = new URLSearchParams(location.search).get('session_id') || '';
    fetch('/api/order?session_id=' + encodeURIComponent(sid2)).then(function(r){ return r.json(); }).then(function(j){
      if(j.ok){ ty.innerHTML = '<p class="g-offer-t">Thank you. Your download is ready.</p>' + j.items.map(function(i){ return '<a class="g-btn g-btn-lg" href="' + i.download + '" rel="noopener">Download ' + i.name.replace(/</g,'&lt;') + '</a>'; }).join('') + '<p class="g-fine">Your receipt is on its way by email.</p>'; cart = []; saveCart(); track('Purchase', {}); }
      else ty.innerHTML = '<p class="g-offer-n">We could not confirm this payment yet. If you were charged, reply to your receipt email and we sort it out.</p>';
    }).catch(function(){ ty.innerHTML = '<p class="g-offer-n">We could not confirm this payment yet. If you were charged, reply to your receipt email and we sort it out.</p>'; }); }
  paintBtn();

  /* guides: one step at a time */
  document.querySelectorAll('[data-reader]').forEach(function(r){
    var steps = r.querySelectorAll('.g-step'), dots = r.querySelectorAll('.g-dot'), i = 0;
    function show(n){ i = Math.max(0, Math.min(steps.length - 1, n)); steps.forEach(function(s,k){ s.hidden = k !== i; }); dots.forEach(function(d,k){ d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      var b = r.querySelector('[data-move="-1"]'), nx = r.querySelector('[data-move="1"]'); b.disabled = i === 0; nx.textContent = i === steps.length - 1 ? 'Done' : 'Next'; }
    r.addEventListener('click', function(e){ var m = e.target.closest('[data-move]'), d = e.target.closest('[data-to]'); if(m){ if(+m.dataset.move > 0 && i === steps.length - 1){ var g = document.querySelector('.g-g-left .g-form input[type=email]'); if(g){ g.focus(); } return; } show(i + (+m.dataset.move)); } if(d) show(+d.dataset.to); });
    document.addEventListener('keydown', function(e){ if(e.target.matches('input,textarea')) return; if(e.key === 'ArrowRight') show(i + 1); if(e.key === 'ArrowLeft') show(i - 1); });
    show(0);
  });

  /* phone menu */
  var menu = document.getElementById('menu'), mb = document.getElementById('menu-btn');
  if(menu && mb){ mb.addEventListener('click', function(e){ e.stopPropagation(); var o = !menu.classList.contains('is-open'); menu.classList.toggle('is-open', o); mb.setAttribute('aria-expanded', String(o)); });
    document.addEventListener('pointerdown', function(e){ if(!menu.contains(e.target)){ menu.classList.remove('is-open'); mb.setAttribute('aria-expanded','false'); } }); }
})();
