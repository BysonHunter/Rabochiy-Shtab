const boot=window.__shtabBoot;
delete window.__shtabBoot;
if(!boot||!document.head||!document.body)return 'pending';
const root=document.documentElement;
const by=id=>document.getElementById(id);
let rule=by('shtab-mobile-style');
if(!rule){rule=document.createElement('style');rule.id='shtab-mobile-style';rule.textContent=boot.css;document.head.append(rule);}
// The live app sets this artwork only after an authenticated Andrey profile
// loads in the Android shell. It is an appearance signal, not authorization.
root.dataset.shtabClassic=boot.dark?'dark':'light';
const own=({0:0,1:0,2:2,3:2,4:4,5:5,6:6,7:7,8:8,9:9})[boot.personalTheme]??2;
// The native chooser owns all appearance on this APK. Legacy settings must not override it.
root.dataset.shtabPersonal="native-"+own;
root.setAttribute("data-shtab-native-theme-menu","");
function setTheme(personal){
 root.toggleAttribute('data-shtab-personal-owner',Boolean(personal));
 const selected=Number(root.dataset.shtabPersonal.replace(/^native-/,""));
 const marina=!personal&&root.hasAttribute('data-shtab-marina-steam');
 root.toggleAttribute('data-shtab-eink',Boolean(personal)&&selected===7);
 root.toggleAttribute('data-shtab-onenote-native',Boolean(personal)&&selected===8);
 root.toggleAttribute('data-shtab-atlas-native',Boolean(personal)&&selected===9);
 root.toggleAttribute('data-steam',personal?selected===2:marina);
 root.toggleAttribute('data-shtab-ios',Boolean(personal)&&selected===4);
 root.toggleAttribute('data-shtab-ubuntu',Boolean(personal)&&selected===5);
 root.toggleAttribute('data-shtab-valley',Boolean(personal)&&selected===6);
 root.dataset.shtabTheme=personal?(selected===5?'dark':'light'):(marina?'light':root.dataset.shtabClassic);
}
const appearanceHint=root.dataset.shtabBootAppearance;
const hinted=appearanceHint==='personal'||appearanceHint==='classic';
const ready=()=>hinted?appearanceHint:'legacy';
setTheme(hinted?appearanceHint==='personal':root.hasAttribute('data-shtab-personal-owner'));
if(window.__shtabMobile)return ready();
const body=document.body, day=by('dayPlan'), intro=body.querySelector('.hero'), overview=by('overview');
if(!day||!intro||!overview){if(document.querySelector('input[name=password]'))root.classList.add('shtab-auth');return 'nonboard';}
// Let the native agenda refresh after confirmed edits, without exposing its data to JS.
const agendaFetch=window.fetch.bind(window);
// Report just the active Marina palette to the toolbar, never account data.
if(Number.isSafeInteger(boot.generation)){
 let last=false,seq=0;
 const syncMarinaPalette=()=>{
  const active=!root.hasAttribute('data-shtab-personal-owner')&&root.hasAttribute('data-shtab-marina-steam');
  if(last===active)return;
  last=active;
  agendaFetch('/__shtab_mobile/marina-appearance?g='+boot.generation+'&s='+(++seq)+'&v='+(active?'1':'0'),{cache:'no-store'}).catch(()=>{});
 };
 new MutationObserver(syncMarinaPalette).observe(root,{attributes:true,attributeFilter:['data-shtab-marina-steam','data-shtab-personal-owner']});
 syncMarinaPalette();
}
// Mirror only visibility and a bounded unread count to the Android toolbar.
const inlineBell=by('inlineNotices');
if(inlineBell&&Number.isSafeInteger(boot.generation)){
 let sent=null, seq=0;
 function syncBell(){
  const raw=Number(inlineBell.querySelector('span')?.textContent);
  const count=inlineBell.hidden?-1:Number.isSafeInteger(raw)&&raw>0?Math.min(100,raw):0;
  if(sent===count)return;
  sent=count;
  const serial=++seq;
  agendaFetch('/__shtab_mobile/notice-badge?g='+boot.generation+'&s='+serial+'&n='+count,{cache:'no-store'})
   .then(r=>{if(r.ok)root.setAttribute('data-native-notices','');})
   .catch(()=>{});
 }
 new MutationObserver(syncBell).observe(inlineBell,{attributes:true,attributeFilter:['hidden'],subtree:true,childList:true,characterData:true});
 syncBell();
}

const agendaRoutes=new Set(['/api/calendar','/api/calendar/marina','/api/tasks','/api/incoming','/api/transfers','/api/reminders']);
window.fetch=function(input,init){
 const result=agendaFetch(input,init);
 try{
  const path=new URL(typeof input==='object'&&input?.url?input.url:input,location.href);
  const method=String(init?.method??input?.method??'GET').toUpperCase();
  if(path.origin===location.origin&&agendaRoutes.has(path.pathname)&&['POST','PUT','PATCH','DELETE'].includes(method))
   result.then(r=>{if(r.ok)agendaFetch('/__shtab_mobile/agenda-updated',{cache:'no-store'}).catch(()=>{});},()=>{});
 }catch{}
 return result;
};

const clock=by('mastClock');
if(clock)intro.append(clock);
const art=intro.querySelector('.hero-art');
function syncAppearance(){
 const personal=hinted?appearanceHint==='personal':/Android/i.test(navigator.userAgent)&&art?.getAttribute('src')==='vermeer-workshop.webp';
 setTheme(personal);
}
if(art)new MutationObserver(syncAppearance).observe(art,{attributes:true,attributeFilter:['src']});
syncAppearance();
const paths={
 today:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/><rect x="7" y="14" width="4" height="4" rx="1" fill="currentColor" stroke="none"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-13 5h1m6 0h1"/>',
 purchases:'<path d="M2 4h3l3 11h11l3-8H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>',
 contacts:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h3m-3 5h3m-3 5h3m3-1c1-3 6-3 7 0"/><circle cx="13" cy="9" r="2"/>',
 notes:'<path d="M7 3h10a3 3 0 0 1 3 3v9l-6 6H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm7 18v-4a2 2 0 0 1 2-2h4M8 9h8m-8 4h4"/>'
};
const svg=path=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
const tabs=[['today','Сегодня'],['calendar','Календарь'],['purchases','Покупки'],['notes','Записки']];
if(by('topContacts')){tabs.push(['contacts','Контакты']);root.setAttribute('data-native-contacts','');}
const nav=document.createElement('nav');
nav.id='shtab-nav';nav.setAttribute('aria-label','Разделы');
nav.inert=true;nav.setAttribute('aria-hidden','true');
const dismiss=document.createElement('button');
dismiss.type='button';dismiss.id='shtab-drawer-close';dismiss.setAttribute('aria-label','Закрыть панель разделов');
dismiss.innerHTML='<span class="shtab-icon">'+svg('<path d="m6 6 12 12M18 6 6 18"/>')+'</span>';
nav.append(dismiss);
const shade=document.createElement('div');
shade.id='shtab-drawer-shade';shade.setAttribute('aria-hidden','true');
const edge=document.createElement('button');
edge.type='button';edge.id='shtab-edge';edge.setAttribute('aria-label','Открыть панель разделов');
edge.setAttribute('aria-controls',nav.id);edge.setAttribute('aria-expanded','false');
edge.innerHTML=svg('<path d="m14 7-5 5 5 5"/>');
body.append(shade,edge);
function drawer(open,{restore=false}={}){
 if(open===nav.classList.contains('is-open'))return;
 const refocus=restore && nav.contains(document.activeElement);
 if(!open && refocus){
  if(root.hasAttribute('data-shtab-atlas-native'))requestAnimationFrame(()=>by('shtab-atlas-native-dock')?.querySelector('.atlas-native-toggle')?.focus({preventScroll:true}));
  else edge.focus({preventScroll:true});
 }
 nav.classList.toggle('is-open',open);
 shade.classList.toggle('is-open',open);
 nav.inert=!open;
 nav.setAttribute('aria-hidden',String(!open));
 edge.setAttribute('aria-expanded',String(open));
 if(open){
  const first=nav.querySelector('button[aria-current=page]:not([hidden])')||dismiss;
  first.focus({preventScroll:true});
 }
}
edge.addEventListener('click',()=>drawer(!nav.classList.contains('is-open'),{restore:true}));
dismiss.addEventListener('click',()=>drawer(false,{restore:true}));
shade.addEventListener('click',()=>drawer(false,{restore:true}));
nav.addEventListener('click',e=>{
 if(e.target.closest?.('button:not(#shtab-drawer-close)'))drawer(false,{restore:true});
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&nav.classList.contains('is-open')){
  e.preventDefault();e.stopPropagation();drawer(false,{restore:true});
 }
},true);
// The small edge handle is separate from the calendar's date-swipe regions.
function swipe(area,direction,action){
 let start=null,suppressTouchClick=false;
 area.addEventListener('click',e=>{
  if(suppressTouchClick && (e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)){
   e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
 area.addEventListener('touchstart',e=>{
  suppressTouchClick=false;
  start=e.touches.length===1?{id:e.touches[0].identifier,x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
 },{passive:true});
 area.addEventListener('touchmove',e=>{if(e.touches.length>1)start=null;},{passive:true});
 area.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 area.addEventListener('touchend',e=>{
  const from=start;start=null;
  if(!from||e.touches.length)return;
  const to=Array.from(e.changedTouches).find(t=>t.identifier===from.id);
  if(!to)return;
  const dx=(to.clientX-from.x)*direction,dy=Math.abs(to.clientY-from.y);
  if(Math.abs(dx)>8||dy>8){
   suppressTouchClick=true;
   if(e.cancelable)e.preventDefault();
  }
  if(dx>=38&&dx>=dy*1.6)action();
 },{passive:false});
}
swipe(edge,-1,()=>drawer(true));
swipe(nav,1,()=>drawer(false,{restore:true}));
for(const [id,title] of tabs){
 const b=document.createElement('button');b.type='button';b.dataset.tab=id;
 b.innerHTML='<span class="shtab-icon">'+svg(paths[id])+(id==='purchases'?'<i id="shtab-count" hidden></i>':'')+'</span><span>'+title+'</span>';
 b.setAttribute('aria-label',title);
 b.addEventListener('click',()=>{if(id==='contacts'){drawer(false,{restore:true});by('topContacts')?.click();}else show(id);});nav.append(b);
}
// Move the existing project editor, preserving its handler and account visibility.
const projects=by('openProjectsCompact');
if(projects){
 const glyph=projects.querySelector('svg');
 if(glyph){
  const icon=document.createElement('span');icon.className='shtab-icon';icon.setAttribute('aria-hidden','true');
  glyph.before(icon);icon.append(glyph);
 }
 nav.insertBefore(projects,nav.querySelector('[data-tab=purchases]'));
}
body.append(nav);
const fab=document.createElement('button');fab.id='shtab-fab';fab.type='button';fab.innerHTML=svg('<path d="M12 5v14M5 12h14"/>');
body.append(fab);
const actions={today:['new','Новая задача'],calendar:['addLesson','Добавить пару'],purchases:['purchaseTitle','Добавить покупку'],notes:['addNote','Новая записка']};
const stat=by('purchaseOpenCount'), badge=by('purchaseBadge');
const shopping=by('purchases');
const buyShortcut=document.createElement('button');
buyShortcut.type='button';buyShortcut.id='shtab-steam-buy';
buyShortcut.innerHTML=svg(paths.purchases)+'<span>Покупки</span><b id="shtab-steam-buy-count" hidden></b>';
buyShortcut.onclick=()=>show('purchases');
day.querySelector('[aria-labelledby="scheduleLabel"]')?.after(buyShortcut);
// Android-only presentation of the existing personal day. Keep original
// buttons, handlers, ids, and network operations for menus and widget links.
const notebookTimeline=by('timeline'), notebookDays=by('days'), notebookDate=by('dateText');
const notebookPane=notebookTimeline?.closest('section');
if(notebookTimeline&&notebookPane){
 const counts=document.createElement('div');
 counts.className='shtab-plan-counts';counts.setAttribute('role','group');counts.setAttribute('aria-label','Итоги выбранного дня');
 counts.innerHTML='<span>'+svg(paths.calendar)+'<span>Пары <b data-count="lessons"></b></span></span>'+
  '<span>'+svg('<path d="m3 6 2 2 3-4m-5 9 2 2 3-4m-5 9 2 2 3-4M11 6h10m-10 7h10m-10 7h10"/>')+'<span>Задачи <b data-count="tasks"></b></span></span>'+
  '<span>'+svg('<path d="M8 4h12v16H4V8m4-4v4H4m4-4-4 4m4 5 2 2 4-4"/>')+'<span>Дела <b data-count="deals"></b></span></span>';
 (notebookPane.closest('.layout')||notebookPane).before(counts);
 const valleyCounts=document.createElement('div');
 valleyCounts.className='valley-summary';valleyCounts.hidden=true;
 valleyCounts.setAttribute('role','group');valleyCounts.setAttribute('aria-label','Итоги выбранного дня');
 valleyCounts.innerHTML='<span>'+svg('<path d="m2 9 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m3-1v6"/>')+'<b data-valley-lessons></b></span><span>'+svg(qTick())+'<b data-valley-done></b></span>';
 function qTick(){return '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>';}
 counts.after(valleyCounts);
 const valleyLessons=valleyCounts.querySelector('[data-valley-lessons]'),valleyDone=valleyCounts.querySelector('[data-valley-done]');
 const labels=['lessons','tasks','deals'].map(kind=>counts.querySelector('[data-count='+kind+']'));
 const atlasCounts=document.createElement('div');atlasCounts.className='atlas-native-counts';
 atlasCounts.setAttribute('role','group');atlasCounts.setAttribute('aria-label','Итоги выбранного дня');
 const atlasKinds=[['Пары',paths.calendar],['Задачи',qTick()],['Дела','<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18"/>'],['Покупки',paths.purchases]];
 for(const [label,path] of atlasKinds){const c=document.createElement('span');c.setAttribute('aria-label',label+': 0');c.innerHTML='<i>'+svg(path)+'<b>0</b></i><small>'+label+'</small>';atlasCounts.append(c);}
 valleyCounts.after(atlasCounts);
 const atlasValues=[...atlasCounts.querySelectorAll('b')];
 function updateCounts(){
  const totals=[0,0,0,0];let ready=0;
  for(const row of notebookTimeline.children){
   if(!row.classList.contains('row'))continue;
   if(row.classList.contains('lesson'))totals[0]++;
   else if(row.classList.contains('task'))totals[1]++;
   else if(row.classList.contains('kind-reminder'))totals[2]++;
   else if(row.classList.contains('kind-purchase'))totals[3]++;
   if(row.matches('.done:is(.task,.kind-reminder)'))ready++;
  }
  labels.forEach((label,i)=>{const value=String(totals[i]);if(label.textContent!==value)label.textContent=value;});
  const loose=by('todayUnplannedPurchases');
  const atlasTotals=totals.slice();
  if(loose&&!loose.hidden)atlasTotals[3]+=loose.querySelectorAll('li.purchase-checklist-row').length;
  atlasValues.forEach((label,i)=>{const value=String(atlasTotals[i]);if(label.textContent!==value){label.textContent=value;label.closest('span').setAttribute('aria-label',atlasKinds[i][0]+': '+value);}});
  valleyCounts.hidden=!root.hasAttribute('data-shtab-valley');
  const n=totals[0], mod=n%10, plural=n%100>=11&&n%100<=14?'пар':mod===1?'пара':mod>=2&&mod<=4?'пары':'пар';
  const lv=n+' '+plural, dv=ready+' из '+(totals[1]+totals[2])+' готово';
  if(valleyLessons.textContent!==lv)valleyLessons.textContent=lv;
  if(valleyDone.textContent!==dv)valleyDone.textContent=dv;
 }
 const countsObserver=new MutationObserver(updateCounts);
 countsObserver.observe(notebookTimeline,{childList:true});
 const loose=by('todayUnplannedPurchases');if(loose)countsObserver.observe(loose,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
 countsObserver.observe(root,{attributes:true,attributeFilter:['data-shtab-valley']});
 updateCounts();
 root.setAttribute('data-native-plan-counts','');
}
if(notebookTimeline&&notebookDays&&notebookDate&&notebookPane){
 const header=document.createElement('header');
 header.className='shn-heading';header.hidden=true;
 header.innerHTML='<div class="shn-title-row"><h2>План дня</h2><button class="shn-today" type="button">Сегодня</button></div><div class="shn-page-nav" aria-label="Листать по дням"><button type="button" aria-label="Предыдущий день">‹</button><time aria-live="polite"></time><button type="button" aria-label="Следующий день">›</button></div>';
 day.prepend(header);
 const [prev,next]=header.querySelectorAll('.shn-page-nav button'), dateLabel=header.querySelector('time');
 const inkDate=document.createElement('div');
 inkDate.className='shn-ink-date';inkDate.hidden=true;
 inkDate.innerHTML='<strong></strong><span></span>';
 dateLabel.after(inkDate);
 const inkDateFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'long'});
 const inkWeekdayFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'long'});
 header.querySelector('.shn-today').addEventListener('click',()=>by('today')?.click());
 const sheet=document.createElement('div');sheet.className='shn-sheet-heading';sheet.hidden=true;
 sheet.innerHTML='<div class="shn-sheet-title"><h3>Расписание</h3><span hidden class="shn-completed"></span></div><div class="shn-columns" aria-hidden="true"><span>Время</span><span>Событие</span></div>';
 notebookTimeline.before(sheet);
 const done=sheet.querySelector('.shn-completed');
 const freeToggle=document.createElement('button');
 freeToggle.type='button';freeToggle.className='reference-free-toggle';
 freeToggle.textContent='Свободные окна';freeToggle.setAttribute('aria-pressed','false');
 freeToggle.addEventListener('click',()=>{
  const shown=day.toggleAttribute('data-reference-free');
  freeToggle.setAttribute('aria-pressed',String(shown));
 });
 const atlasEye=document.createElement('button');atlasEye.type='button';atlasEye.className='atlas-native-eye';
 atlasEye.setAttribute('aria-label','Только невыполненные');atlasEye.setAttribute('aria-controls','timeline');
 atlasEye.innerHTML=svg('<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/><path class="atlas-eye-slash" d="M4 3l16 18"/>');
 const syncAtlasEye=()=>{const source=by('dayOpenOnly');atlasEye.hidden=!source||source.hidden;atlasEye.setAttribute('aria-pressed',source?.getAttribute('aria-pressed')||'false');};
 atlasEye.onclick=()=>by('dayOpenOnly')?.click();
 const eyeSource=by('dayOpenOnly');if(eyeSource)new MutationObserver(syncAtlasEye).observe(eyeSource,{attributes:true,attributeFilter:['aria-pressed','hidden']});
 sheet.querySelector('.shn-sheet-title').append(atlasEye,freeToggle);syncAtlasEye();

 const selected=()=>notebookDays.querySelector('[aria-pressed=true]')?.dataset.id;
 const dateFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'short',day:'numeric',month:'long'});
 const valleyDate=document.createElement('span');valleyDate.className='valley-date';valleyDate.hidden=true;
 valleyDate.setAttribute('aria-hidden','true');clock?.append(valleyDate);
 const valleyDateFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});

 function step(button,offset){
  const day=selected();
  if(!day||!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
  const target=new Date(day+'T00:00:00Z');target.setUTCDate(target.getUTCDate()+offset);
  button.dataset.action='day';button.dataset.id=target.toISOString().slice(0,10);
 }
 prev.addEventListener('click',()=>step(prev,-1));
 next.addEventListener('click',()=>step(next,1));
 const refreshNotebook=()=>{
  syncAtlasEye();
  const visible=root.hasAttribute('data-shtab-personal-owner')&&!day.hidden;
  header.hidden=sheet.hidden=!visible;
  if(!visible){notebookPane.removeAttribute('data-shn');return;}
  notebookPane.setAttribute('data-shn','');
  const iso=selected(), label=iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?(root.hasAttribute('data-shtab-atlas-native')?valleyDateFormat:dateFormat).format(new Date(iso+'T00:00:00Z')):notebookDate.textContent;
  if(dateLabel.textContent!==label)dateLabel.textContent=label;
  dateLabel.dateTime=iso||'';
  const ink=root.hasAttribute('data-shtab-eink')&&Boolean(iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso));
  dateLabel.hidden=ink;inkDate.hidden=!ink;
  if(ink){
   const selectedDate=new Date(iso+'T00:00:00Z');
   const title=inkDateFormat.format(selectedDate), weekday=inkWeekdayFormat.format(selectedDate);
   if(inkDate.firstElementChild.textContent!==title)inkDate.firstElementChild.textContent=title;
   if(inkDate.lastElementChild.textContent!==weekday)inkDate.lastElementChild.textContent=weekday;
   inkDate.setAttribute('aria-label',title+', '+weekday);
  }
  valleyDate.hidden=!root.hasAttribute('data-shtab-valley');
  const valleyLabel=iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?valleyDateFormat.format(new Date(iso+'T00:00:00Z')):label;
  if(valleyDate.textContent!==valleyLabel)valleyDate.textContent=valleyLabel;

  let total=0, completed=0;
  for(const row of notebookTimeline.querySelectorAll(':scope > .row')){
   const classes=row.classList;
   if(classes.contains('task')||classes.contains('kind-reminder')){++total;if(classes.contains('done'))++completed;}
   if(row.hasAttribute('data-shn-row'))continue;
   const type=classes.contains('lesson')?'Пара':classes.contains('task')?'Задача':classes.contains('kind-reminder')?'Дело':classes.contains('kind-purchase')?'Покупка':'';
   const copy=row.querySelector('.plan-copy'), time=row.querySelector('.time');
   if(type&&copy){const badge=document.createElement('span');badge.className='shn-kind';badge.textContent=type;copy.prepend(badge);}
   if(time){
    const value=time.textContent.trim(), range=value.match(/^(\d{2}:\d{2})[–—-](\d{2}:\d{2})$/);
    if(range){
     const finish=document.createElement('small');finish.textContent='до '+range[2];
     time.replaceChildren(document.createTextNode(range[1]),finish);
     time.setAttribute('aria-label',value);
    }else if(!/^\d{2}:\d{2}$/.test(value)){time.classList.add('shn-untimed');}
   }
   if(classes.contains('kind-purchase')&&copy?.querySelector('small')?.textContent==='Покупка · не занимает окно')copy.querySelector('small').remove();
   row.setAttribute('data-shn-row','');
  }
  done.hidden=!total;
  const count='Готово '+completed+' из '+total;
  if(done.textContent!==count)done.textContent=count;
 };
 const notebookObserver=new MutationObserver(refreshNotebook);
 notebookObserver.observe(notebookTimeline,{childList:true});
 notebookObserver.observe(notebookDays,{childList:true});
 notebookObserver.observe(day,{attributes:true,attributeFilter:['hidden']});
 notebookObserver.observe(root,{attributes:true,attributeFilter:['data-shtab-personal-owner','data-shtab-valley','data-shtab-eink','data-shtab-atlas-native']});
 refreshNotebook();
}

if(shopping){
 const banner=document.createElement('div');banner.className='shtab-buy-banner';
 banner.innerHTML='<div><small>ОСТАЛОСЬ КУПИТЬ</small><strong id="shtab-buy-total"></strong></div>'+svg(paths.purchases);
 shopping.querySelector('.purchase-body')?.prepend(banner);
}
function refresh(){
 const n=Number(stat?.textContent||0);
 const total=by('shtab-buy-total');
 if(total) {const label=n+' '+(n%100>=11&&n%100<=14?'позиций':n%10===1?'позиция':n%10>=2&&n%10<=4?'позиции':'позиций');if(total.textContent!==label)total.textContent=label;}
 const counter=by('shtab-count'); if(String(n)!==counter.textContent)counter.textContent=n;
 counter.hidden=!!badge?.hidden||!n;
 const shortcutCount=by('shtab-steam-buy-count');
 if(shortcutCount){shortcutCount.hidden=!!badge?.hidden;if(shortcutCount.textContent!==String(n))shortcutCount.textContent=String(n);}
 const current=actions[root.dataset.shtabTab];const btn=current&&by(current[0]);
 fab.hidden=!btn;fab.disabled=!!btn?.disabled;fab.setAttribute('aria-label',current?.[1]||'');
}
function show(next){
 drawer(false,{restore:true});
 if(!Object.prototype.hasOwnProperty.call(actions,next)&&next!=='settings')next='today';
 root.dataset.shtabTab=next;
 for(const b of nav.children){if(b.dataset.tab===next)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 if(next==='notes'||next==='purchases'){const d=by(next);if(d)d.open=true;}
 refresh();window.scrollTo(0,0);
}
// Four quick actions mirror the reference docks. The full swipe drawer is unchanged.
const quickDock=document.createElement('nav');
quickDock.id='shtab-reference-dock';
quickDock.setAttribute('aria-label','Быстрые разделы');
const qIcon={
 home:'<path d="m3 11 9-7 9 7v9h-6v-6H9v6H3z"/>',
 tasks:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
 stats:'<path d="M5 19v-5m5 5V8m5 11V5m4 14V3"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2 2m8.8 8.8 2 2M5.6 18.4l2-2m8.8-8.8 2-2"/>'
};
for(const [theme,items] of [
 ['ios', [['Календарь',paths.calendar,()=>show('calendar'),true],['Задачи',qIcon.tasks,()=>by('openTodos')?.click()],['Записки',paths.notes,()=>show('notes')],['Контакты',paths.contacts,()=>by('topContacts')?.click()]]],
 ['ubuntu', [['Сегодня',qIcon.home,()=>{show('today');by('today')?.click();},true],['Задачи',qIcon.tasks,()=>by('openTodos')?.click()],['Календарь',qIcon.stats,()=>show('calendar')],['Настройки',qIcon.settings,()=>show('settings')]]]
]){
 const group=document.createElement('div');group.dataset.referenceDock=theme;
 for(const [label,path,click,active] of items){
  const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',label);
  button.innerHTML=svg(path);button.addEventListener('click',click);
  if(active)button.classList.add('ref-main');
  group.append(button);
 }
 quickDock.append(group);
}
body.append(quickDock);
const valleyDock=document.createElement('nav');valleyDock.id='shtab-valley-dock';
valleyDock.hidden=true;valleyDock.setAttribute('aria-label','Быстрые разделы Next Valley');
for(const [label,path,click,add] of [
 ['Разделы','<path fill="currentColor" stroke="none" d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/>',()=>drawer(!nav.classList.contains('is-open'),{restore:true})],
 ['Календарь',paths.calendar,()=>show('calendar')],
 ['Записки',paths.notes,()=>show('notes')],
 ['Новая задача','<path d="M12 5v14M5 12h14"/>',()=>fab.click(),true]
]){
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);
 if(add){b.className='valley-add';b.disabled=fab.disabled;}
 b.innerHTML=svg(path);b.addEventListener('click',click);valleyDock.append(b);
}
body.append(valleyDock);
function syncValleyDock(){
 valleyDock.hidden=!root.hasAttribute('data-shtab-valley')||root.dataset.shtabTab!=='today'||day.hidden||nav.classList.contains('is-open');
 valleyDock.lastElementChild.disabled=fab.hidden||fab.disabled;
}
const valleyObserver=new MutationObserver(syncValleyDock);
valleyObserver.observe(root,{attributes:true,attributeFilter:['data-shtab-valley','data-shtab-tab']});
valleyObserver.observe(day,{attributes:true,attributeFilter:['hidden']});
valleyObserver.observe(nav,{attributes:true,attributeFilter:['class']});
valleyObserver.observe(fab,{attributes:true,attributeFilter:['hidden','disabled']});
syncValleyDock();
// Atlas: independent presentation, with real application actions and no data copies.
const atlasDock=document.createElement('nav');atlasDock.id='shtab-atlas-native-dock';
atlasDock.setAttribute('aria-label','Быстрые разделы Атласа');atlasDock.hidden=true;
const atlasStrip=document.createElement('div');atlasStrip.className='atlas-native-strip';atlasStrip.id='shtab-atlas-native-strip';atlasStrip.hidden=true;
const atlasToggle=document.createElement('button');atlasToggle.type='button';atlasToggle.className='atlas-native-toggle';
atlasToggle.setAttribute('aria-controls',atlasStrip.id);atlasToggle.setAttribute('aria-expanded','false');
const atlasAdd=document.createElement('button');atlasAdd.type='button';atlasAdd.className='atlas-native-add';atlasAdd.setAttribute('aria-label','Добавить');
atlasAdd.innerHTML=svg('<path d="M12 5v14M5 12h14"/>');
const atlasGlyph='<path d="M9 5h12M9 12h12M9 19h12"/><circle cx="4" cy="5" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="19" r=".8"/>';
const atlasEnabled=()=>root.hasAttribute('data-shtab-atlas-native')&&root.hasAttribute('data-shtab-personal-owner');
const atlasOpen=()=>atlasDock.classList.contains('is-open');
function atlasExpand(open){
 atlasDock.classList.toggle('is-open',open);atlasStrip.hidden=!open;atlasStrip.inert=!open;
 atlasToggle.setAttribute('aria-expanded',String(open));atlasToggle.setAttribute('aria-label',open?'Свернуть панель':'Развернуть панель');
 atlasToggle.innerHTML=svg(open?'<path d="m6 9 6 6 6-6"/>':atlasGlyph);
 if(!open&&atlasStrip.contains(document.activeElement))atlasToggle.focus({preventScroll:true});
}
for(const [id,title,path,action] of [
 ['today','День',paths.today,()=>show('today')], ['calendar','Календарь',paths.calendar,()=>show('calendar')],
 ['tasks','Задачи',qIcon.tasks,()=>by('openTodos')?.click()], ['notes','Записки',paths.notes,()=>show('notes')],
 ['projects','Проекты','<path d="M3 6h7l2 3h9v10H3z"/>',()=>by('openProjectsCompact')?.click()],
 ['more','Ещё',atlasGlyph,()=>drawer(true)]
]){
 const button=document.createElement('button');button.type='button';button.dataset.atlasTab=id;
 button.setAttribute('aria-label',title);button.innerHTML=svg(path)+'<small>'+title+'</small>';
 button.onclick=action;atlasStrip.append(button);
}
atlasToggle.onclick=()=>atlasExpand(!atlasOpen());
atlasAdd.onclick=()=>{
 if(root.dataset.shtabTab==='today'){
  const add=by('shtab-valley-calendar-dock')?.querySelector('.valley-add');
  if(add&&!add.disabled){add.click();return;}
 }
 if(!fab.hidden&&!fab.disabled)fab.click();
};
atlasDock.append(atlasStrip,atlasToggle,atlasAdd);body.append(atlasDock);atlasExpand(false);
function syncAtlasDock(){
 const enabled=atlasEnabled();atlasDock.hidden=!enabled||nav.classList.contains('is-open');
 if(!enabled&&atlasOpen())atlasExpand(false);
 atlasAdd.disabled=fab.hidden||fab.disabled;
 for(const b of atlasStrip.children){if(b.dataset.atlasTab===root.dataset.shtabTab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
}
const atlasObserver=new MutationObserver(syncAtlasDock);
atlasObserver.observe(root,{attributes:true,attributeFilter:['data-shtab-atlas-native','data-shtab-personal-owner','data-shtab-tab']});
atlasObserver.observe(nav,{attributes:true,attributeFilter:['class']});
atlasObserver.observe(fab,{attributes:true,attributeFilter:['hidden','disabled']});syncAtlasDock();
fab.onclick=()=>{const current=actions[root.dataset.shtabTab];const btn=current&&by(current[0]);if(!btn)return;if(btn.tagName==='INPUT'){btn.focus();btn.scrollIntoView({block:'center'});}else btn.click();};
const ob=new MutationObserver(refresh);
for(const el of [stat,badge,...Object.values(actions).map(x=>by(x[0]))]){
 if(el)ob.observe(el,{attributes:true,attributeFilter:['disabled','hidden'],childList:true,subtree:true,characterData:true});
}
let widgetNavigation=0;
function openWidget(kind,id,instance){
 const run=++widgetNavigation;
 const expected=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Moscow'}).format(new Date());
 const dayButton=by('today'), personal=by('myCalendar');
 if(personal?.getAttribute('aria-pressed')==='false')personal.click();
 show(kind==='purchase'?'purchases':'today');
 dayButton?.click();
 if(kind==='purchase'){
  const pending=document.querySelector('#purchases [data-purchase-view="open"]');
  if(pending?.getAttribute('aria-pressed')==='false')pending.click();
  const filter=by('purchaseFilter');
  if(filter&&filter.value!=='all'){filter.value='all';filter.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 if(!id)return;
 let attempts=0;
 const t=setInterval(()=>{
  if(run!==widgetNavigation||++attempts>22){clearInterval(t);return;}
  if(personal?.getAttribute('aria-pressed')==='false')return;
  const selector=kind==='purchase'?'#purchases [data-purchase-id],#purchases [data-checklist-open]':
    kind==='lesson'?'#timeline button[data-cal="move"]':
    kind==='reminder'?'#timeline button[data-event-id]':
    '#timeline button[data-action="editTask"],#queue button[data-action="editTask"]';
  const event=[...document.querySelectorAll(selector)].find(b=>{
   const d=b.dataset;
   if(kind==='purchase')return d.purchaseId===id||d.checklistOpen===id;
   if(kind==='lesson')return d.ref===id+'|'+instance;
   if(kind==='reminder')return d.eventType==='reminder'&&d.eventId===id;
   if(d.id!==id)return false;
   const source=b.closest('.row')?.querySelector('[data-instance-day]')?.dataset.instanceDay;
   return !source||!instance||source===instance;
  });
  const calendarEntry=[...document.querySelectorAll('#overviewBody button[data-event-id]')].find(b=>
    b.dataset.eventId===id&&b.dataset.eventType===kind&&(!b.dataset.eventOriginal||b.dataset.eventOriginal===instance)&&
    b.dataset.eventDay===expected);
  const target=event||calendarEntry;
  if(!target||target.disabled)return;
  clearInterval(t);
  if(kind==='purchase'){
   const row=target.closest('li');
   row?.scrollIntoView({block:'center'});
   if(row?.animate)row.animate([{backgroundColor:'#ba925b66'},{backgroundColor:'transparent'}],{duration:1400});
  }else if(!document.querySelector('dialog[open]'))target.click();
 },240);
}
window.__shtabMobile={show,openWidget,back(){
 const dialog=document.querySelector('dialog[open]');
 if(dialog){if(typeof dialog.requestClose==='function')dialog.requestClose();else dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true;}
 if(nav.classList.contains('is-open')){drawer(false,{restore:true});return true;}
 if(atlasEnabled()&&atlasOpen()){atlasExpand(false);return true;}
 if(root.dataset.shtabTab!=='today'){show('today');return true;}
 return false;
}};
body.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href="#dayPlan"]');
 if(!a)return;
 e.preventDefault();show('today');day.scrollIntoView({block:'start'});day.focus({preventScroll:true});
});
root.classList.add('shtab-mobile');
show(boot.tab);
return ready();
