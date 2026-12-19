/* Starts the shared Approve / Feedback picker on blog pages (data-op items). Optional: the page works without it. */
(function(){
  var me=document.currentScript, site=(me&&me.dataset.site)||'blog';
  function go(){ if(!window.ObjectPicker) return; try{ window.ObjectPicker.init({ site: site, roots: {}, kindOf: function(){return 'Text';}, skip: function(){return true;},
    voice: 'plain words, short sentences, no dashes, no AI wording, the business voice', mount: document.querySelector('[data-op-mount]') }); }catch(e){} }
  if(document.readyState==='complete') go(); else window.addEventListener('load',go);
})();
