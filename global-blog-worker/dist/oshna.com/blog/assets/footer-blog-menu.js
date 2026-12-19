/* Footer pop-up menu for the blog. One snippet for every site: add
   <script src="/blog/assets/footer-blog-menu.js" data-base="/blog" defer></script>
   before </body>. It finds the page's own <footer> and adds one small "Blog" button that opens a pop-up
   with the blog, use cases, resources and the feeds. Nothing is added to the header. Uses chakras.css tokens. MIT. */
(function(){
  var me=document.currentScript, base=((me&&me.dataset.base)||'/blog').replace(/\/$/,'');
  if(window.__gbm) return; window.__gbm=1;
  /* The footer may be built later by the site's own shell script, or rebuilt once. Keep watching for 8 seconds
     and put the button back if it is missing. */
  function mount(){ var f=document.querySelector('footer'); if(f && !f.querySelector('.gbm')) build(f); }
  var mo=new MutationObserver(mount); mo.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(function(){ mo.disconnect(); },8000);
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount); else mount();
  var styled=false;
  function build(foot){
  var css=document.createElement('style');
  css.textContent='.gbm{position:relative;display:inline-block;margin-left:auto}.gbm>button{font:inherit;font-size:.8rem;padding:4px 12px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);cursor:pointer}'+
    '.gbm-pop{position:absolute;right:0;bottom:calc(100% + 8px);min-width:200px;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:0 8px 24px var(--line);display:none;z-index:50;text-align:left}'+
    '.gbm.open .gbm-pop{display:block;animation:gbm-in .25s ease}.gbm-pop a{display:block;padding:8px 10px;border-radius:10px;color:var(--ink);text-decoration:none;font-size:.9rem}.gbm-pop a:hover,.gbm-pop a:focus{background:var(--bg)}'+
    '.gbm-pop small{display:block;padding:6px 10px 2px;color:var(--ink-soft);font-size:.72rem;letter-spacing:.06em;text-transform:uppercase}'+
    '@keyframes gbm-in{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}';
  if(!styled){ document.head.appendChild(css); styled=true; }
  var w=document.createElement('span'); w.className='gbm';
  w.innerHTML='<button type="button" aria-haspopup="true" aria-expanded="false">Blog</button><span class="gbm-pop" role="menu">'+
    '<a role="menuitem" href="'+base+'/">All posts</a><a role="menuitem" href="'+base+'/#use-cases">Use cases</a><a role="menuitem" href="'+base+'/#resources">Resources</a>'+
    '<small>Follow</small><a role="menuitem" href="'+base+'/feed.xml">RSS feed</a><a role="menuitem" href="'+base+'/feed.json">JSON feed</a></span>';
  var btn=w.querySelector('button');
  btn.addEventListener('click',function(e){ e.stopPropagation(); var o=w.classList.toggle('open'); btn.setAttribute('aria-expanded',o); });
  document.addEventListener('click',function(){ w.classList.remove('open'); btn.setAttribute('aria-expanded','false'); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') w.classList.remove('open'); });
  foot.appendChild(w);
  }
})();
