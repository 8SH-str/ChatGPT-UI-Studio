// Track the scene's containers only. Never inspect page text.
const oceanTheme = (() => {
  const media=matchMedia('(forced-colors: active)');
  let enabled=false,main,layer,scene,request=0;
  function detach(){
    scene?.destroy();layer?.remove();
    main?.removeAttribute('data-dsh-main');main?.removeAttribute('data-dsh-position');
    main=layer=scene=null;
  }
  function sync(){
    request=0;
    const next=document.querySelector('main');
    if(main!==next || layer?.parentNode!==main || !layer?.querySelector("canvas"))detach();
    if(!main && next){
      main=next;
      if(getComputedStyle(main).position==='static')main.setAttribute('data-dsh-position','');
      main.setAttribute('data-dsh-main','');
      layer=document.createElement('div');layer.className='dsh-water';layer.setAttribute('aria-hidden','true');
      main.append(layer);scene=DeepOcean.mount(layer);
    }
    // Observe direct children along the ancestor chain, including SPA swaps.
    // While waiting for the first main, it can appear at any depth.
    observer.disconnect();
    if(!main){
      observer.observe(document.documentElement,{childList:true,subtree:true});
      return;
    }
    for(let node=layer;node;node=node.parentElement){
      observer.observe(node,{childList:true});
    }
  }
  const observer=new MutationObserver(()=>{
    if(!request)request=requestAnimationFrame(sync);
  });
  function update(){
    const active=enabled&&!media.matches;
    if(active===document.documentElement.hasAttribute('data-dsh'))return;
    document.documentElement.toggleAttribute('data-dsh',active);
    if(active){
      sync();
    }else{
      observer.disconnect();cancelAnimationFrame(request);request=0;
      detach();
    }
  }
  media.addEventListener('change',update);
  return value=>{enabled=value;update()};
})();
