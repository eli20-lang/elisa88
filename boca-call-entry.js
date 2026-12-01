(()=>{
  function setup(){
    const trophy=document.querySelector('#root .bottom-nav button[aria-label="Leagues"], #root .bottom-nav button[aria-label="الدوريات"]');
    if(trophy&&!trophy.dataset.bocaCall){
      trophy.dataset.bocaCall='1'; trophy.setAttribute('aria-label',document.documentElement.lang==='ar'?'مكالمة':'Call'); trophy.setAttribute('title','Call / مكالمة');
      trophy.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15.4v3.1a2.5 2.5 0 0 1-2.7 2.5A18 18 0 0 1 3 5.7 2.5 2.5 0 0 1 5.5 3h3.1a1.5 1.5 0 0 1 1.5 1.3l.5 3.2a1.5 1.5 0 0 1-.4 1.3l-1.6 1.6a15 15 0 0 0 5 5l1.6-1.6a1.5 1.5 0 0 1 1.3-.4l3.2.5a1.5 1.5 0 0 1 1.3 1.5Z"/></svg>';
    }
    const mobileCall=document.querySelector('#root .bottom-nav button[data-boca-call]');
    if(mobileCall){
      const name=document.documentElement.lang==='ar'?'مكالمة':'Call';
      if(mobileCall.getAttribute('aria-label')!==name)mobileCall.setAttribute('aria-label',name);
    }
    const header=document.querySelector('#root .desktop-nav');
    if(header&&!header.querySelector('.boca-nav-call')){
      const btn=document.createElement('button');btn.className='boca-nav-call';btn.textContent='Call';btn.setAttribute('aria-label','Call');header.append(btn);
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('#root .bottom-nav button[data-boca-call], #root .desktop-nav .boca-nav-call');
    if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();window.location.assign('/call.html');
  },true);
  let scheduled=false;
  const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;setup()})});
  function init(){setup();const root=document.querySelector('#root');if(root)observer.observe(root,{childList:true,subtree:true});observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
