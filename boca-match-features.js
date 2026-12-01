(() => {
  'use strict';
  const core=window.BocaMatchCore, q=(s,p=document)=>p.querySelector(s);
  const storage=(name,fallback)=>{try{return JSON.parse(localStorage.getItem('boca:'+name))??fallback}catch{return fallback}};
  const save=(name,value)=>{try{localStorage.setItem('boca:'+name,JSON.stringify(value))}catch{}};
  const choices=['Juventus','Milan','Inter','Napoli','Real Madrid','Barcelona'];
  const namesAr=['يوفنتوس','ميلان','إنتر','نابولي','ريال مدريد','برشلونة'];
  const t=(en,ar)=>document.documentElement.lang==='ar'?ar:en;
  let spoilers=storage('spoilers',false), teams=storage('priorityTeams',[]), following=storage('playersFollowed',{}), alerts=storage('playerAlerts',[]), seen=storage('playerEventIds',[]), revealed=false, hadMatch=false, version=0;
  teams=Array.isArray(teams)?teams.filter(x=>choices.includes(x)):[]; alerts=Array.isArray(alerts)?alerts:[]; seen=Array.isArray(seen)?seen:[];
  if(!following||typeof following!=='object'||Array.isArray(following))following={};
  const active=()=>spoilers&&!revealed;
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
  function button(text,fn,pressed){const n=el('button','boca-feature-button',text);n.type='button';n.addEventListener('click',fn);if(pressed!=null)n.setAttribute('aria-pressed',String(pressed));return n}
  function section(title,description){const n=el('section','boca-feature-card');n.append(el('h2','',title));if(description)n.append(el('p','',description));return n}
  function setSpoilers(value){spoilers=value;revealed=false;save('spoilers',value);version++;update();}
  function redraw(order=false){version++;if(order)window.dispatchEvent(new Event('boca:order'));update();}
  function insert(host,id,key,make,where='beforeend'){
    if(!host)return;
    let old=q('#'+id,host);if(old?.dataset.featureKey===key)return;
    const n=make();n.id=id;n.dataset.featureKey=key;n.dataset.noTranslate='';
    if(old){
      const reset=old.matches('details')&&old.open;if(reset)n.open=true;
      const focused=old.contains(document.activeElement), controls=[...old.querySelectorAll('button,a,summary')], index=controls.indexOf(document.activeElement);
      old.replaceWith(n);if(focused&&index>=0)n.querySelectorAll('button,a,summary')[index]?.focus({preventScroll:true});
    }else if(typeof where==='string')host.insertAdjacentElement(where,n);
    else where.insertAdjacentElement('afterend',n);
  }
  function optionButton(){return button(spoilers?t('Spoiler-free: on','بدون حرق: مفعّل'):t('Spoiler-free: off','بدون حرق: مطفأ'),()=>setSpoilers(!spoilers),spoilers);}
  function notifications(){
    const n=section(t('Player alerts','تنبيهات اللاعبين'),t('Follow players from their profiles. Alerts appear here when a connected feed confirms a start, substitution on, or goal. This demo has no live feed.','تابع اللاعبين من ملفاتهم. التنبيهات تظهر هنا لما مصدر بيانات مرتبط يؤكد مشاركة أساسية أو دخول بديل أو هدف. النسخة التجريبية ما بيها مصدر مباشر.'));
    const followed=Object.entries(following);
    if(followed.length){const list=el('div','boca-feature-options');for(const [id,name] of followed)list.append(button(name+' ×',()=>{delete following[id];save('playersFollowed',following);redraw();},true));n.append(list);}
    else n.append(el('p','',t('No players followed yet.','بعدك ما تابعت أي لاعب.')));
    if(alerts.length){const list=el('ul','boca-feature-list');
      for(const a of alerts){
        if(spoilers&&a.kind==='goal')continue;
        const labels={starting:t('Starts','أساسي'),substitute:t('Came on','دخل بديل'),goal:t('Scored','سجّل')};
        list.append(el('li','',a.name+' · '+(labels[a.kind]||'')));
      }
      if(list.children.length)n.append(list);
      n.append(button(t('Clear alerts','مسح التنبيهات'),()=>{alerts=[];save('playerAlerts',alerts);redraw();}));
    }
    const helper=el('p','',t('Browser notifications are optional and work while Boca is open.','إشعارات المتصفح اختيارية وتشتغل وبوكا مفتوح.'));
    if('Notification' in window&&Notification.permission==='default'){
      n.append(button(t('Enable browser alerts','تفعيل إشعارات المتصفح'),async()=>{try{await Notification.requestPermission()}catch{}finally{redraw()}}),helper);
    }
    return n;
  }
  function priorities(){
    const n=section(t('Priority teams','أندية الأولوية'),t('Favorite teams first, then matches marked live.','أنديتك المفضلة أولاً، وبعدها المباريات المعلّمة كمباشرة.'));
    const list=el('div','boca-feature-options');
    choices.forEach((name,i)=>list.append(button(t(name,namesAr[i]),()=>{
      teams=teams.includes(name)?teams.filter(x=>x!==name):[...teams,name];save('priorityTeams',teams);redraw(true);
    },teams.includes(name))));
    n.append(list);return n;
  }
  function homeControls(){
    const n=el('div','boca-feature-home');
    const d=el('details','boca-feature-fold');d.append(el('summary','',t('My matchday','مبارياتي أولاً')),priorities(),notifications(),button(t('Browse leagues','تصفّح الدوريات'),()=>window.dispatchEvent(new Event('boca:leagues'))));
    n.append(optionButton(),d);return n;
  }
  function prepare(data){
    const n=el('details','boca-feature-fold');n.append(el('summary','',t('Before kickoff','قبل الصافرة')));
    const card=section(t('Match briefing','معاينة المباراة'));
    const rows=[
      [t('Official lineups','التشكيلات الرسمية'),data?.officialLineups],
      [t('Confirmed absences','الغيابات المؤكدة'),data?.confirmedAbsences],
      [t('Last five matches','آخر خمس مباريات'),data?.recentForm]
    ];
    for(const [label,value] of rows){
      const row=el('div','boca-feature-info');row.append(el('strong','',label),el('span','',value||t('Not available from a verified source','ما متوفر من مصدر موثوق')));card.append(row);
    }
    const link=core.safeSource(data?.sourceUrl);
    if(link){const a=el('a','boca-feature-link',t('Open official source','افتح المصدر الرسمي'));a.href=link;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
    n.append(card);return n;
  }
  function summary(data){
    const n=el('details','boca-feature-fold boca-reveal-summary');n.append(el('summary','',t('Match recap','ملخص المباراة')));
    const card=section(t('Match recap','ملخص المباراة'));
    if(data?.finalScore){
      card.append(el('p','boca-feature-score',data.finalScore));
      if(Array.isArray(data.goals)&&data.goals.length){const list=el('ul','boca-feature-list');for(const g of data.goals)if(typeof g==='string')list.append(el('li','',g));card.append(list);}
      const link=core.safeSource(data.highlightsUrl);
      if(link){const a=el('a','boca-feature-link',t('Watch official highlights','شاهد اللقطات الرسمية'));a.href=link;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
    }else{
      card.append(el('p','',t('No verified final score, goals or highlights for this demo fixture.','ماكو نتيجة نهائية أو أهداف أو لقطات رسمية موثقة لهذي المباراة التجريبية.')));
      const archive=section(t('From the archive · 6 September 2026','من الأرشيف · ٦ أيلول ٢٠٢٦'),t('A separate, real Serie A match.','مباراة حقيقية ثانية من الدوري الإيطالي.'));
      archive.append(el('strong','boca-feature-score',t('Juventus 1–1 Milan','يوفنتوس ١–١ ميلان')));
      const goals=el('ul','boca-feature-list');goals.append(el('li','',t('68′ Cissé · Milan','٦٨′ سيسيه · ميلان')),el('li','',t('90+2′ Gatti · Juventus','٩٠+٢′ غاتّي · يوفنتوس')));archive.append(goals);
      const a=el('a','boca-feature-link',t('Official Serie A highlights','اللقطات الرسمية للدوري الإيطالي'));a.href='https://www.legaseriea.it/videos/serie-a-2026-2027-juventus-milan';a.target='_blank';a.rel='noopener noreferrer';archive.append(a);card.append(archive);
    }
    n.append(card);return n;
  }
  const verifiedFixtures=new Map();
  function matchExtras(){
    const n=el('div','boca-feature-match');
    const settings=el('div','boca-feature-actions');settings.append(optionButton());
    if(spoilers)settings.append(button(revealed?t('Hide match details','أخفِ تفاصيل المباراة'):t('Reveal this match','اكشف تفاصيل المباراة'),()=>{revealed=!revealed;redraw();},revealed));
    const data=verifiedFixtures.get(q('#root .scoreboard')?.dataset.bocaFixture);
    n.append(settings,prepare(data),summary(data));return n;
  }
  function followControl(id,name){
    const n=el('div','boca-feature-player');
    const followed=Object.hasOwn(following,id);
    n.append(button(followed?t('Following player','تتابع اللاعب'):t('Follow player','تابع اللاعب'),()=>{
      if(Object.hasOwn(following,id))delete following[id];else following[id]=name;
      save('playersFollowed',following);redraw();
    },followed));return n;
  }
  function update(){
    const match=q('#root .scoreboard'), current=Boolean(match), profile=q('#root .pp-profile');
    if(hadMatch&&!current)revealed=false;hadMatch=current;
    document.documentElement.classList.toggle('boca-spoilers',active());
    const key=document.documentElement.lang+'-'+version;
    const home=q('#root .hm-home .hm-heading');
    if(home)insert(home.parentElement,'boca-home-features',key,homeControls,home);
    if(match)insert(match.parentElement,'boca-match-features',key,matchExtras,match);
    const watch=q('#root .watch-panel');
    if(watch)insert(watch,'boca-watch-together',key,()=>{
      const n=section(t('Watch with a friend','شاهد ويا صديق'),t('Create a voice room and use the demo clip or a video you both have permission to watch.','سوِّ غرفة صوتية وجرّب المقطع التجريبي أو فيديو مسموح لكم تشاهدوه.'));
      const a=el('a','boca-feature-link',t('Open watch room','افتح غرفة المشاهدة'));a.href='/call.html?match=demo-juventus-milan';n.append(a);return n;
    },'afterbegin');
    if(profile?.dataset.bocaPlayer){const name=q('.pp-identity h2',profile)?.textContent?.trim();if(name)insert(profile,'boca-player-features',key+'-'+profile.dataset.bocaPlayer,()=>followControl(profile.dataset.bocaPlayer,name),'afterbegin');}
  }
  function acceptPlayerEvent(e){
    if(!core.genuineEvent(e,Object.keys(following))||seen.includes(e.id))return false;
    seen=[e.id,...seen].slice(0,250);save('playerEventIds',seen);
    const name=following[e.playerId];alerts=[{id:e.id,name,kind:e.kind},...alerts].slice(0,40);save('playerAlerts',alerts);redraw();
    if(!(spoilers&&e.kind==='goal')){
      const label={starting:t('Starts','أساسي'),substitute:t('Came on','دخل بديل'),goal:t('Scored','سجّل')}[e.kind];
      let toast=q('#boca-player-alert-live');
      if(!toast){toast=el('div','boca-feature-toast');toast.id='boca-player-alert-live';toast.setAttribute('role','status');document.body.append(toast);}
      toast.textContent=name+' · '+label;toast.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>toast.hidden=true,4500);
      if('Notification' in window&&Notification.permission==='granted'){try{new Notification('Boca',{body:name+' · '+label,tag:'boca-'+e.id})}catch{}}
    }return true;
  }
  window.BocaFeatures={
    orderFixtures:fixtures=>core.sortFixtures(fixtures,teams),
    acceptPlayerEvent,
    isSpoilerFree:()=>spoilers,
    acceptFixtureDetails(id,payload){
      if(typeof id!=='string'||!payload||payload.verified!==true||!core.safeSource(payload.sourceUrl))return false;
      verifiedFixtures.set(id,payload);redraw();return true;
    }
  };
  let scheduled=false;
  const queue=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;update();});}};
  function init(){new MutationObserver(queue).observe(q('#root'),{childList:true,subtree:true,characterData:true});new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});update();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
