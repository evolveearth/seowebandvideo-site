/* Object Picker: approve or give feedback on any piece of a page, in place.
   One reusable layer for Evolve Earth pages (first used by Soul Signature, Dec 19 2026).

   How a page uses it:
     ObjectPicker.init({
       site: "soul-signature",                 // one review list per site
       roots: {QUESTIONS, ROUNDS, ...},         // content objects; every text in them becomes a reviewable item
       kindOf: path => "Scene",                // a plain name for each kind of item
       skip: (path, key) => false,             // keys that are not words (ids, colours)
       voice: "plain words, ...",              // the writing rules Claude keeps when it suggests changes
       mount: document.querySelector(".foot")  // where the Review button goes (no new header or footer)
     });
   Static pages can also mark any element with data-op="Kind" (and optional data-op-id): its own words become an item.

   What it does:
     - Review mode: every reviewable piece of text on screen gets a gold outline. Tap it: Approve or Feedback.
     - Queue: one item at a time, like a swipe deck. Approve and it drops off. Feedback and it drops off too.
     - Self-improving: each piece of feedback becomes a lesson. Claude rewrites that item, and checks every other
       item of the same kind against the lesson and suggests changes where it applies. Every later suggestion
       follows all lessons so far. Suggestions wait in the queue for your approval; nothing changes without it.
     - Every applied change is logged (what, from, to, why).
     - Saved on this device, and in the page's private store when the page has one, so Claude can read it later.
*/
(function(){
  "use strict";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const now = () => new Date().toISOString();
  const P = { cfg:null, items:{}, order:[], st:null, db:null, sample:null, busy:0, on:false };

  /* ---------- storage ---------- */
  const KEY = () => "ee_object_picker_v1:" + P.cfg.site;
  function blank(){ return {status:{}, text:{}, feedback:{}, suggest:{}, lessons:[], log:[], at:{}}; }
  function load(){ try{ return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY())) || {}); }catch(e){ return blank(); } }
  function save(id){
    try{ localStorage.setItem(KEY(), JSON.stringify(P.st)); }catch(e){}
    if(P.db && id) pushItem(id);
  }
  const safeId = id => id.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/\./g, "~");
  function pushItem(id){
    const s = P.st, it = P.items[id];
    const doc = {id, site:P.cfg.site, kind: it ? it.kind : "", original: it ? it.original : "", text: s.text[id] || null,
      status: s.status[id] || null, feedback: s.feedback[id] || [], suggest: s.suggest[id] || null, at: s.at[id] || now()};
    P.db.doc("picker_items/" + safeId(P.cfg.site + "~" + id)).set(doc).catch(()=>{});
  }
  function pushLesson(l){ if(P.db) P.db.doc("picker_lessons/" + safeId(P.cfg.site + "~" + l.id)).set(Object.assign({site:P.cfg.site}, l)).catch(()=>{}); }
  function pushLog(e){ if(P.db) P.db.doc("picker_log/" + safeId(P.cfg.site + "~" + e.at + "~" + e.id)).set(Object.assign({site:P.cfg.site}, e)).catch(()=>{}); }
  async function pullDb(){
    if(!P.db) return;
    try{
      const snap = await P.db.collection("picker_items").where("site","==",P.cfg.site).get();
      if(snap.metadata && snap.metadata.fromCache) return;
      let changed = 0;
      snap.docs.forEach(d => {
        const x = d.data(); if(!x || !P.items[x.id]) return;
        const mine = P.st.at[x.id] || "";
        if((x.at || "") > mine){
          if(x.status) P.st.status[x.id] = x.status; else delete P.st.status[x.id];
          if(x.text) P.st.text[x.id] = x.text; else delete P.st.text[x.id];
          P.st.feedback[x.id] = (x.feedback || []).slice();
          if(x.suggest) P.st.suggest[x.id] = Object.assign({}, x.suggest); else delete P.st.suggest[x.id];
          P.st.at[x.id] = x.at; changed++;
        }
      });
      const ls = await P.db.collection("picker_lessons").where("site","==",P.cfg.site).get();
      const have = new Set(P.st.lessons.map(l => l.id));
      ls.docs.forEach(d => { const l = d.data(); if(l && !have.has(l.id)){ P.st.lessons.push({id:l.id, at:l.at, kind:l.kind, note:l.note, from:l.from}); changed++; } });
      if(changed){ applyAll(); try{ localStorage.setItem(KEY(), JSON.stringify(P.st)); }catch(e){} toast("Your saved reviews are loaded."); if(P.cfg.onChange) P.cfg.onChange(); refresh(); }
    }catch(e){}
  }

  /* ---------- items ---------- */
  function setPath(root, parts, v){ let o = root; for(let i=0;i<parts.length-1;i++) o = o[parts[i]]; o[parts[parts.length-1]] = v; }
  function walk(name, obj){
    const go = (o, path, keys) => {
      if(typeof o === "string"){
        const id = path.join(".");
        if(o.trim().length < 3 || (P.cfg.skip && P.cfg.skip(id, keys[keys.length-1]))) return;
        P.items[id] = {id, kind: P.cfg.kindOf ? P.cfg.kindOf(id) : name, original:o, set: v => setPath(obj, keys, v), get: () => keys.reduce((a,k)=>a[k], obj)};
        P.order.push(id); return;
      }
      if(!o || typeof o !== "object") return;
      if(Array.isArray(o)) o.forEach((v,i) => go(v, path.concat(v && typeof v === "object" && !Array.isArray(v) && v.id ? v.id : String(i)), keys.concat(i)));
      else Object.keys(o).forEach(k => go(o[k], path.concat(k), keys.concat(k)));
    };
    go(obj, [name], []);
  }
  function scanDom(){
    document.querySelectorAll("[data-op]").forEach((el, i) => {
      const id = "dom." + (el.getAttribute("data-op-id") || (el.id || ("n" + i)));
      if(P.items[id]) return;
      const text = el.textContent.trim(); if(!text) return;
      el.setAttribute("data-op-id", id);
      P.items[id] = {id, kind: el.getAttribute("data-op") || "Text", original:text, set: v => { el.textContent = v; }, get: () => el.textContent.trim()};
      P.order.push(id);
      if(P.st.text[id]) el.textContent = P.st.text[id];
    });
  }
  function applyAll(){ Object.keys(P.st.text).forEach(id => { const it = P.items[id]; if(it) it.set(P.st.text[id]); }); }
  const textOf = id => P.st.text[id] || P.items[id].original;
  const lessonsFor = kind => P.st.lessons.filter(l => l.kind === kind);

  /* ---------- marking what is on screen ---------- */
  function mark(){
    if(!P.on) return;
    const scope = P.cfg.scope || document.body;
    const list = P.order.filter(id => !id.startsWith("dom.")).map(id => [id, textOf(id)]).filter(([,t]) => t.length >= 8)
      .sort((a,b) => b[1].length - a[1].length);
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let n; const hits = [];
    while((n = w.nextNode())){
      const el = n.parentElement; if(!el || el.closest(".op-ui") || el.closest("script,style")) continue;
      const t = n.textContent.replace(/\s+/g," ").trim(); if(t.length < 8) continue;
      const host = el.closest("[data-op-id]"); if(host) continue;
      const hit = list.find(([,x]) => x === t || (x.length >= 14 && t.includes(x)) || (t.length >= 14 && x.includes(t)));
      if(hit) hits.push([el, hit[0]]);
    }
    hits.forEach(([el,id]) => { el.setAttribute("data-op-id", id); el.classList.add("op-mark"); paint(el, id); });
    document.querySelectorAll("[data-op]").forEach(el => { el.classList.add("op-mark"); paint(el, el.getAttribute("data-op-id")); });
  }
  function paint(el, id){ const s = P.st.status[id]; el.classList.toggle("op-ok", s === "approved"); el.classList.toggle("op-fb", s === "feedback" || s === "suggested"); }
  function unmark(){ document.querySelectorAll(".op-mark").forEach(el => { el.classList.remove("op-mark","op-ok","op-fb"); if(!el.hasAttribute("data-op")) el.removeAttribute("data-op-id"); }); }
  let mo = null;
  function setOn(v){
    P.on = v; document.documentElement.classList.toggle("op-on", v);
    const b = document.getElementById("op-btn"); if(b) b.textContent = v ? "Done reviewing" : "Review";
    if(v){ mark(); mo = mo || new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(mark, 60); }); mo.observe(P.cfg.scope || document.body, {childList:true, subtree:true, characterData:true}); toast("Tap any outlined words to approve or give feedback. Queue shows them one by one."); }
    else { if(mo) mo.disconnect(); unmark(); closePop(); }
    refresh();
  }

  /* ---------- actions ---------- */
  function approve(id){
    const s = P.st, sug = s.suggest[id];
    if(sug){ const from = textOf(id); s.text[id] = sug.text; P.items[id].set(sug.text); onScreen(id, from, sug.text); const e = {at:now(), id, kind:P.items[id].kind, from, to:sug.text, why:sug.why || ""}; s.log.push(e); pushLog(e); delete s.suggest[id]; if(P.cfg.onChange) P.cfg.onChange(); }
    s.status[id] = "approved"; s.at[id] = now(); save(id); refresh();
  }
  function onScreen(id, from, to){
    if(id.startsWith("dom.")) return;
    document.querySelectorAll("[data-op-id]").forEach(el => { if(el.getAttribute("data-op-id") !== id) return;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while((n = w.nextNode())){ if(n.textContent.includes(from)) n.textContent = n.textContent.replace(from, to); } });
  }
  function keepOriginal(id){ delete P.st.suggest[id]; P.st.status[id] = "approved"; P.st.at[id] = now(); save(id); refresh(); }
  async function feedback(id, note){
    note = String(note || "").trim(); if(!note) return;
    const s = P.st, it = P.items[id];
    (s.feedback[id] = s.feedback[id] || []).push({at:now(), note});
    s.status[id] = "feedback"; s.at[id] = now();
    const l = {id: "L" + Date.now().toString(36), at: now(), kind: it.kind, note, from: id};
    s.lessons.push(l); pushLesson(l); save(id); refresh();
    if(!P.sample){ flagSimilar(l); toast("Saved. Claude will apply it when it next works on this page."); return; }
    await improve(id, l);
  }
  function flagSimilar(l){
    P.order.filter(x => x !== l.from && P.items[x].kind === l.kind && P.st.status[x] !== "approved").forEach(x => {
      if(!P.st.suggest[x]) { P.st.suggest[x] = {text: textOf(x), why: "Check against your note: " + l.note, lesson: l.id, check:true}; P.st.status[x] = "suggested"; P.st.at[x] = now(); save(x); }
    });
    refresh();
  }
  async function improve(id, l){
    const it = P.items[id];
    const others = P.order.filter(x => x !== id && P.items[x].kind === it.kind && P.st.status[x] !== "approved").slice(0, 60)
      .map(x => ({id:x, text:textOf(x)}));
    const all = P.st.lessons.map(x => `- (${x.kind}) ${x.note}`).join("\n");
    const prompt = `You edit the words of a page called "${P.cfg.site}". Writing rules: ${P.cfg.voice || "plain words"}
Every lesson from the owner so far (follow all of them):
${all}

The owner just gave this feedback on one "${it.kind}" item:
Item: ${JSON.stringify(textOf(id))}
Feedback: ${JSON.stringify(l.note)}

1. Rewrite that item so it follows the feedback and every lesson. Keep about the same length and keep any placeholders.
2. Look at the other "${it.kind}" items below. For each one the same lesson clearly applies to, give a rewrite. Leave out items it does not apply to.
Other items: ${JSON.stringify(others)}

Answer only with JSON: {"rewrite": "...", "why": "one short line", "others": [{"id": "...", "text": "...", "why": "one short line"}]}`;
    P.busy++; refresh(); toast("Asking Claude to apply your note here and to similar pieces...");
    try{
      const out = await P.sample.json(prompt, {modelTier:"default"});
      if(out && typeof out.rewrite === "string" && out.rewrite.trim()){
        P.st.suggest[id] = {text: out.rewrite.trim(), why: String(out.why || l.note), lesson: l.id};
        P.st.status[id] = "suggested"; P.st.at[id] = now(); save(id);
      }
      let n = 0;
      (Array.isArray(out && out.others) ? out.others : []).forEach(o => {
        if(!o || !P.items[o.id] || typeof o.text !== "string" || !o.text.trim() || o.text.trim() === textOf(o.id)) return;
        P.st.suggest[o.id] = {text:o.text.trim(), why:String(o.why || ("From your note: " + l.note)), lesson:l.id};
        P.st.status[o.id] = "suggested"; P.st.at[o.id] = now(); save(o.id); n++;
      });
      toast(n ? `Suggested a rewrite here and ${n} similar change${n>1?"s":""}. They wait in the queue.` : "Suggested a rewrite. It waits in the queue.");
    }catch(e){
      if(e && e.code === "not_granted") P.sample = null;
      flagSimilar(l);
      toast("Claude couldn't answer just now. Your note is saved and similar pieces are flagged.");
    }finally{ P.busy--; refresh(); }
  }

  /* ---------- UI ---------- */
  let pop = null;
  function closePop(){ if(pop){ pop.remove(); pop = null; } }
  function openPop(id, anchor){
    closePop(); const it = P.items[id]; if(!it) return;
    pop = document.createElement("div"); pop.className = "op-ui op-pop";
    const sug = P.st.suggest[id];
    pop.innerHTML = `<div class="op-k">${esc(it.kind)}${P.st.status[id]==="approved"?" · approved":""}</div>
      ${sug && !sug.check ? `<div class="op-was">${esc(textOf(id))}</div><div class="op-new">${esc(sug.text)}</div><div class="op-why">${esc(sug.why||"")}</div>` : `<div class="op-t">${esc(textOf(id))}</div>${sug&&sug.check?`<div class="op-why">${esc(sug.why)}</div>`:""}`}
      <textarea class="op-in" rows="2" placeholder="Feedback: what should change? It teaches every similar piece too."></textarea>
      <div class="op-row"><button class="op-b op-yes" data-a="ok">${sug && !sug.check ? "Approve change" : "Approve"}</button>${sug && !sug.check ? `<button class="op-b" data-a="keep">Keep original</button>` : ""}<button class="op-b" data-a="fb">Send feedback</button><button class="op-b op-x" data-a="x" aria-label="Close">Close</button></div>`;
    document.body.appendChild(pop);
    const r = anchor ? anchor.getBoundingClientRect() : {left:innerWidth/2-160, bottom:innerHeight/3};
    pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left)) + "px";
    pop.style.top = Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.bottom + 6)) + "px";
    pop.addEventListener("click", ev => {
      const a = ev.target.getAttribute("data-a"); if(!a) return;
      if(a === "ok") approve(id); if(a === "keep") keepOriginal(id);
      if(a === "fb"){ const v = pop.querySelector(".op-in").value; if(!v.trim()){ pop.querySelector(".op-in").focus(); return; } feedback(id, v); }
      closePop();
    });
  }
  function queueIds(){
    const s = P.st;
    const sug = P.order.filter(id => s.suggest[id] && s.status[id] === "suggested");
    const fresh = P.order.filter(id => !s.status[id]);
    return sug.concat(fresh);
  }
  let sheet = null, tab = "queue";
  function openSheet(t){ tab = t || tab; if(!sheet){ sheet = document.createElement("div"); sheet.className = "op-ui op-sheet"; document.body.appendChild(sheet); sheet.addEventListener("click", onSheet); } drawSheet(); }
  function closeSheet(){ if(sheet){ sheet.remove(); sheet = null; } }
  function counts(){ const s = P.st; let ok=0, fb=0, sg=0; P.order.forEach(id => { const v = s.status[id]; if(v==="approved") ok++; else if(v==="feedback") fb++; else if(v==="suggested") sg++; }); return {ok, fb, sg, left: P.order.length - ok, total: P.order.length}; }
  function drawSheet(){
    if(!sheet) return; const c = counts(), q = queueIds();
    let body = "";
    if(tab === "queue"){
      const id = q[0];
      if(!id) body = `<div class="op-empty">Nothing waiting. ${c.ok} of ${c.total} approved${P.busy?" · Claude is still working":""}.</div>`;
      else {
        const it = P.items[id], sug = P.st.suggest[id];
        body = `<div class="op-k">${esc(it.kind)} · ${q.length} waiting</div>` +
          (sug && !sug.check ? `<div class="op-was">${esc(textOf(id))}</div><div class="op-new">${esc(sug.text)}</div><div class="op-why">${esc(sug.why||"")}</div>`
                             : `<div class="op-t big">${esc(textOf(id))}</div>${sug&&sug.check?`<div class="op-why">${esc(sug.why)}</div>`:""}`) +
          `<textarea class="op-in" rows="2" placeholder="Feedback: what should change? It teaches every similar piece too."></textarea>
           <div class="op-row"><button class="op-b op-yes" data-q="ok" data-id="${esc(id)}">${sug && !sug.check ? "Approve change" : "Approve"}</button>${sug && !sug.check ? `<button class="op-b" data-q="keep" data-id="${esc(id)}">Keep original</button>`:""}<button class="op-b" data-q="fb" data-id="${esc(id)}">Send feedback</button><button class="op-b" data-q="skip" data-id="${esc(id)}">Later</button></div>`;
      }
    } else if(tab === "lessons"){
      body = P.st.lessons.length ? `<ol class="op-list">${P.st.lessons.slice().reverse().map(l => `<li><b>${esc(l.kind)}:</b> ${esc(l.note)}</li>`).join("")}</ol>` : `<div class="op-empty">No lessons yet. Each piece of feedback becomes one, and every later suggestion follows it.</div>`;
    } else {
      body = P.st.log.length ? `<ol class="op-list">${P.st.log.slice().reverse().map(e => `<li><b>${esc(e.kind)}</b><span class="op-was">${esc(e.from)}</span><span class="op-new">${esc(e.to)}</span>${e.why?`<span class="op-why">${esc(e.why)}</span>`:""}</li>`).join("")}</ol>` : `<div class="op-empty">No changes applied yet. Approved suggestions show up here.</div>`;
    }
    sheet.innerHTML = `<div class="op-head"><div class="op-tabs"><button class="op-tab ${tab==="queue"?"on":""}" data-t="queue">Queue</button><button class="op-tab ${tab==="lessons"?"on":""}" data-t="lessons">Lessons</button><button class="op-tab ${tab==="log"?"on":""}" data-t="log">Changes</button></div><button class="op-b op-x" data-t="close">Close</button></div>
      <div class="op-meter"><span style="width:${c.total?Math.round(100*c.ok/c.total):0}%"></span></div>
      <div class="op-sum">${c.ok} approved · ${c.sg} suggested · ${c.fb} with feedback · ${c.total} pieces${P.busy?" · Claude is working":""}${P.sample?"":" · suggestions by Claude are off on this device"}</div>
      <div class="op-body">${body}</div>`;
  }
  function onSheet(ev){
    const b = ev.target.closest("button"); if(!b) return;
    const t = b.getAttribute("data-t"); if(t === "close") return closeSheet(); if(t){ tab = t; return drawSheet(); }
    const q = b.getAttribute("data-q"), id = b.getAttribute("data-id"); if(!q) return;
    if(q === "ok") approve(id); if(q === "keep") keepOriginal(id);
    if(q === "skip"){ P.order.push(P.order.splice(P.order.indexOf(id),1)[0]); drawSheet(); }
    if(q === "fb"){ const v = sheet.querySelector(".op-in").value; if(!v.trim()) return sheet.querySelector(".op-in").focus(); feedback(id, v); }
  }
  function refresh(){
    if(P.on){ document.querySelectorAll("[data-op-id]").forEach(el => paint(el, el.getAttribute("data-op-id"))); }
    drawSheet();
    const c = counts(), n = document.getElementById("op-count"); if(n) n.textContent = `${c.ok}/${c.total}`;
  }
  let tt = null;
  function toast(msg){ let t = document.getElementById("op-toast"); if(!t){ t = document.createElement("div"); t.id = "op-toast"; t.className = "op-ui op-toast"; document.body.appendChild(t); } t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3800); }

  const CSS = `
  .op-btn{font:inherit;font-size:11px;letter-spacing:.06em;color:var(--on-gold,#1a140a);background:var(--gold,#e2c27a);border:0;border-radius:999px;padding:4px 11px;cursor:pointer}
  .op-btn.ghost{background:transparent;color:var(--gold,#e2c27a);border:1px solid var(--hair,rgba(226,194,122,.3))}
  .op-tools{display:flex;align-items:center;gap:6px}
  .op-tools small{font-size:10px;color:var(--ink-soft,#aaa)}
  html.op-on .op-mark{outline:1px dashed var(--gold,#e2c27a);outline-offset:2px;border-radius:4px;cursor:help}
  html.op-on .op-mark.op-ok{outline:1px solid #6ee7a8}
  html.op-on .op-mark.op-fb{outline:1px solid #fb923c}
  .op-pop,.op-sheet{position:fixed;z-index:50;background:var(--surface,#15130f);color:var(--ink,#f6efe0);border:1px solid var(--hair,rgba(226,194,122,.3));border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.45);font-family:'DM Sans',system-ui,sans-serif}
  .op-pop{width:min(340px,calc(100vw - 16px));padding:12px}
  .op-sheet{left:50%;bottom:44px;transform:translateX(-50%);width:min(560px,calc(100vw - 16px));max-height:calc(100dvh - 110px);display:flex;flex-direction:column;padding:12px 14px}
  .op-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .op-tabs{display:flex;gap:4px}
  .op-tab{font:inherit;font-size:12px;background:none;border:1px solid var(--hair,#444);color:var(--ink-soft,#aaa);border-radius:999px;padding:4px 10px;cursor:pointer}
  .op-tab.on{color:var(--on-gold,#1a140a);background:var(--gold,#e2c27a);border-color:transparent}
  .op-meter{height:3px;background:var(--hair,#333);border-radius:3px;margin:10px 0 4px;overflow:hidden}.op-meter span{display:block;height:100%;background:var(--gold,#e2c27a)}
  .op-sum{font-size:11px;color:var(--ink-soft,#aaa)}
  .op-body{overflow:auto;margin-top:8px;scrollbar-width:none}.op-body::-webkit-scrollbar{display:none}
  .op-k{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold,#e2c27a);margin-bottom:6px}
  .op-t{font-size:14px;line-height:1.45}.op-t.big{font-family:'Cormorant Garamond',Georgia,serif;font-size:1.3rem;line-height:1.3}
  .op-was{display:block;font-size:13px;line-height:1.4;color:var(--ink-soft,#aaa);text-decoration:line-through;margin:2px 0}
  .op-new{display:block;font-size:14.5px;line-height:1.45;margin:2px 0}
  .op-why{display:block;font-size:11.5px;color:var(--gold,#e2c27a);margin:4px 0}
  .op-in{width:100%;margin-top:8px;font:inherit;font-size:13px;background:var(--soft,rgba(255,236,190,.05));color:inherit;border:1px solid var(--hair,#444);border-radius:10px;padding:8px;resize:none}
  .op-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .op-b{font:inherit;font-size:12.5px;border-radius:999px;padding:7px 12px;cursor:pointer;background:transparent;color:var(--ink,#f6efe0);border:1px solid var(--hair,#444)}
  .op-b.op-yes{background:var(--gold,#e2c27a);color:var(--on-gold,#1a140a);border-color:transparent;font-weight:600}
  .op-b.op-x{margin-left:auto}
  .op-list{margin:0;padding-left:20px;font-size:13px;line-height:1.45}.op-list li{margin:0 0 8px}
  .op-empty{font-size:13.5px;color:var(--ink-soft,#aaa);padding:12px 0}
  .op-toast{position:fixed;z-index:60;left:50%;bottom:48px;transform:translate(-50%,10px);opacity:0;pointer-events:none;transition:.25s;background:var(--gold,#e2c27a);color:var(--on-gold,#1a140a);font:600 12.5px 'DM Sans',system-ui,sans-serif;padding:8px 14px;border-radius:999px;max-width:calc(100vw - 24px);text-align:center}
  .op-toast.on{opacity:1;transform:translate(-50%,0)}
  `;

  function mountTools(){
    const m = P.cfg.mount; if(!m) return;
    const w = document.createElement("span"); w.className = "op-ui op-tools";
    w.innerHTML = `<button type="button" class="op-btn" id="op-btn">Review</button><button type="button" class="op-btn ghost" id="op-queue">Queue</button><small id="op-count"></small>`;
    m.appendChild(w);
    w.querySelector("#op-btn").addEventListener("click", () => setOn(!P.on));
    w.querySelector("#op-queue").addEventListener("click", () => sheet ? closeSheet() : openSheet("queue"));
  }

  async function init(cfg){
    P.cfg = cfg; P.st = load();
    Object.keys(cfg.roots || {}).forEach(k => walk(k, cfg.roots[k]));
    scanDom(); applyAll();
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    mountTools(); refresh();
    document.addEventListener("click", ev => {
      if(!P.on) return;
      if(ev.target.closest(".op-ui")) return;
      const el = ev.target.closest("[data-op-id]");
      ev.preventDefault(); ev.stopPropagation();
      if(el) openPop(el.getAttribute("data-op-id"), el); else { closePop(); toast("Those words aren't in the review list. Tap an outlined piece, or Done reviewing to play."); }
    }, true);
    if(/[?&]review=1/.test(location.search)) setOn(true);
    if(window.claude && typeof window.claude.use === "function"){
      window.claude.use("sample").then(s => { P.sample = s || null; refresh(); }).catch(()=>{});
      window.claude.use("db").then(d => { P.db = d || null; if(P.db) pullDb(); }).catch(()=>{});
    }
  }
  window.ObjectPicker = { init, scanDom, open: openSheet, setOn, state: () => P.st, items: () => P.order.map(id => ({id, kind:P.items[id].kind, text:textOf(id), status:P.st.status[id]||null})),
    _test: { approve, feedback, keepOriginal, queueIds, counts, setSample: s => { P.sample = s; } } };
})();
