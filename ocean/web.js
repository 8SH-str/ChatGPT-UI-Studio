// Apply only to fixed navigation labels. Never change text nodes or model pickers.
const oceanTheme = (() => {
  const targets='header a[href="/"],nav a[href="/"],nav a[href="/codex"],aside a[href="/codex"],main h1';
  const labels=new Map([['ChatGPT','DeepSeek'],['Codex','DeepSeek Harness'],['ChatGPT Codex','DeepSeek Harness']]);
  const excluded='[data-message-author-role],article,.markdown,form,[contenteditable],pre,code,[role="dialog"],[data-testid*="model"]';
  const media=matchMedia('(forced-colors: active)');
  const icon='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="3 3 54 40"><path fill-rule="evenodd" d="'+DeepOcean.logo+'"/></svg>')+'")';
  let enabled=false,main,layer,scene,request=0;
  function cleanLabel(el){
    el.removeAttribute('data-dsh-label');
    el.removeAttribute('data-dsh-anchor');
    el.style.removeProperty('--dsh-logo');
  }
  function detach(){
    scene?.destroy();layer?.remove();
    main?.removeAttribute('data-dsh-main');main?.removeAttribute('data-dsh-position');
    main=layer=scene=null;
  }
  function sync(){
    request=0;
    const next=document.querySelector('main');
    if(main!==next || layer?.parentNode!==main)detach();
    if(!main && next){
      main=next;
      if(getComputedStyle(main).position==='static')main.setAttribute('data-dsh-position','');
      main.setAttribute('data-dsh-main','');
      layer=document.createElement('div');layer.className='dsh-water';layer.setAttribute('aria-hidden','true');
      main.append(layer);scene=DeepOcean.mount(layer);
    }
    for(const el of document.querySelectorAll(targets+',[data-dsh-label]')){
      const allowed=el.matches(targets)&&!el.closest(excluded)&&!el.childElementCount;
      const replacement=allowed && labels.get(el.textContent.trim());
      if(!replacement){if(el.hasAttribute('data-dsh-label'))cleanLabel(el);continue}
      if(!el.hasAttribute('data-dsh-label')){
        if(getComputedStyle(el).position==='static')el.setAttribute('data-dsh-anchor','');
        el.style.setProperty('--dsh-logo',icon);
      }
      el.dataset.dshLabel=replacement;
    }
  }
  function schedule(){
    if(!request)request=requestAnimationFrame(sync);
  }
  const observer=new MutationObserver(records=>{
    for(const r of records){
      const target=r.target.nodeType===1?r.target:r.target.parentElement;
      if(target?.closest(excluded))continue;
      if(r.type==='characterData'&&!r.target.parentElement?.matches(targets))continue;
      if(r.target===main||!main?.isConnected||!layer?.isConnected||
         target?.closest('header,aside,nav,h1')||
         [...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(targets)||n.querySelector(targets)))){
        schedule();return;
      }
    }
  });
  function update(){
    const active=enabled&&!media.matches;
    if(active===document.documentElement.hasAttribute('data-dsh'))return;
    document.documentElement.toggleAttribute('data-dsh',active);
    if(active){
      sync();observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
    }else{
      observer.disconnect();cancelAnimationFrame(request);request=0;
      detach();document.querySelectorAll('[data-dsh-label]').forEach(cleanLabel);
    }
  }
  media.addEventListener('change',update);
  return value=>{enabled=value;update()};
})();
