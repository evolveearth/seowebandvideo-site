/* Global Blog zoom navigation: wheel, pinch, keys and buttons move in Z, never in X or Y. MIT. */
(function(){
  var main = document.querySelector('.gb-zoom'); if(!main) return;
  var L = Array.prototype.slice.call(main.querySelectorAll('.gb-layer')), cur = 0, lock = 0;
  var depthEl = document.querySelector('.gb-depth');
  function byId(id){ for(var i=0;i<L.length;i++) if(L[i].id===id) return i; return -1; }
  function show(i, fromHash){
    if(i<0||i>=L.length) return; cur=i;
    L.forEach(function(el,k){ el.classList.toggle('is-now',k===i); el.classList.toggle('is-past',k<i && el.dataset.depth*1 < L[i].dataset.depth*1); el.setAttribute('aria-hidden', k===i?'false':'true'); });
    if(depthEl){ depthEl.innerHTML=''; var d=L[i].dataset.depth*1, max=0; L.forEach(function(e){max=Math.max(max,e.dataset.depth*1)}); for(var k=0;k<=max;k++){ var dot=document.createElement('i'); if(k<=d) dot.className='on'; depthEl.appendChild(dot);} }
    if(!fromHash){ var h = L[i].id ? '#'+L[i].id : location.pathname; history.replaceState(null,'',h); }
    var f = L[i].querySelector('a,button'); if(f && document.activeElement && document.activeElement!==document.body) f.focus({preventScroll:true});
  }
  function zin(){
    var el=L[cur], star=el.querySelector('.gb-star:focus') || el.querySelector('.gb-star');
    if(el.classList.contains('gb-sky') || !star){ var n=cur+1; if(n<L.length) return show(n); }
    if(star){ var go=star.getAttribute('data-go'); if(go) return show(byId(go)); location.href=star.href; }
  }
  function zout(){
    var el=L[cur], p=el.getAttribute('data-parent');
    if(p!==null) return show(p*1);
    if(cur>0) return show(cur-1);
    location.href = main.getAttribute('data-out') || '/';
  }
  function step(dir){ var t=Date.now(); if(t-lock<650) return; lock=t; dir>0?zin():zout(); }
  window.addEventListener('wheel',function(e){ e.preventDefault(); if(Math.abs(e.deltaY)<4) return; step(e.deltaY<0?1:-1); },{passive:false});
  var pinch=0; window.addEventListener('touchstart',function(e){ if(e.touches.length===2) pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); },{passive:true});
  window.addEventListener('touchmove',function(e){ if(e.touches.length===2 && pinch){ e.preventDefault(); var d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); if(Math.abs(d-pinch)>60){ step(d>pinch?1:-1); pinch=d; } } },{passive:false});
  var ty=null; window.addEventListener('touchstart',function(e){ if(e.touches.length===1) ty=e.touches[0].clientY; },{passive:true});
  window.addEventListener('touchend',function(e){ if(ty===null) return; var dy=(e.changedTouches[0].clientY-ty); ty=null; if(Math.abs(dy)>70) step(dy<0?1:-1); },{passive:true});
  document.addEventListener('keydown',function(e){ var k=e.key; if(k==='+'||k==='='||k==='ArrowDown'||k==='PageDown'||k===' ') {e.preventDefault(); step(1);} else if(k==='-'||k==='ArrowUp'||k==='PageUp'||k==='Escape'||k==='Backspace'&&e.target===document.body){e.preventDefault(); step(-1);} });
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-zoom]'); if(b){ step(b.dataset.zoom==='in'?1:-1); return; } var a=e.target.closest('[data-go]'); if(a){ e.preventDefault(); show(byId(a.dataset.go)); } });
  window.addEventListener('hashchange',function(){ var i=byId(location.hash.slice(1)); show(i<0?0:i,true); });
  var start = location.hash ? byId(location.hash.slice(1)) : 0; show(start<0?0:start,true);
})();
