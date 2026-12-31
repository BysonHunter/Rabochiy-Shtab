const names={
 'vermeer-light':'Вермеер, светлая',
 'vermeer-dark':'Вермеер, тёмная',
 'steam-light':'Стимпанк, светлая',
 'steam-dark':'Стимпанк, тёмная',
 'atlas':'Атлас'
};
const initial='vermeer-light';
export function makeWebThemes(wideWeb){
 const root=document.documentElement;
 const launch=document.getElementById('webThemeLaunch');
 const dialog=document.getElementById('webThemeDialog');
 const clock=document.getElementById('mastClock');
 const bar=document.querySelector('.bar'), hero=document.querySelector('.hero');
 const art=document.getElementById('webSteamArt');
 let identity='', choice=initial, role='';
 // This optional appearance is offered to the personal owner only. Existing
 // browser profile keys and the Android native chooser remain untouched.
 const atlasOption=document.createElement('button');
 atlasOption.type='button';atlasOption.dataset.webChoice='atlas';atlasOption.hidden=true;
 atlasOption.setAttribute('aria-pressed','false');
 atlasOption.innerHTML='<i aria-hidden="true"></i><span>Атлас <small>Ежедневник</small></span>';
 dialog.querySelector('.web-theme-choices').append(atlasOption);
 const atlas=mountAtlasWebDock();
 const options=[...dialog.querySelectorAll('button[data-web-choice]')];
 function sync(){
  const allowed=Boolean(identity&&wideWeb());
  // Native shells own their clock and theme. Never reparent the Android clock.
  launch.hidden=!allowed;
  const active=allowed&&(choice!=='atlas'||role==='andrey')?choice:initial, steam=active.startsWith('steam-');
  atlasOption.hidden=role!=='andrey';
  atlas.sync(active==='atlas');
  if(active===initial)delete root.dataset.shtabWebTheme;
  else if(root.dataset.shtabWebTheme!==active)root.dataset.shtabWebTheme=active;
  art.hidden=!steam;
  if(steam&&art.getAttribute('src')!=='/web-steam-compass.webp')art.setAttribute('src','/web-steam-compass.webp');
  if(steam&&clock.parentElement===bar)hero.append(clock);
  else if(!steam&&clock.parentElement===hero&&!root.classList.contains('shtab-mobile'))bar.append(clock);
  if(!allowed&&dialog.open)dialog.close();
  if(allowed){
   launch.title='Тема: '+names[choice];
   for(const option of options)option.setAttribute('aria-pressed',String(option.dataset.webChoice===choice));
  }
 }
 function storageKey(){return 'rabochiy-shtab.web-theme.'+identity;}
 function setProfile(nextRole,key){
  role=nextRole;
  const next=(role==='andrey'||role==='marina')?key:'';
  if(next!==identity){
   identity=next;choice=initial;
   try{const saved=identity&&localStorage.getItem(storageKey());if(Object.hasOwn(names,saved)&&(saved!=='atlas'||role==='andrey'))choice=saved;}catch{}
  }
  sync();
 }
 launch.onclick=()=>{if(identity&&wideWeb()&&!dialog.open)dialog.showModal();};
 document.getElementById('webThemeClose').onclick=()=>dialog.close();
 for(const option of options)option.onclick=()=>{
  if(!identity||!wideWeb()||(option.dataset.webChoice==='atlas'&&role!=='andrey'))return;
  choice=option.dataset.webChoice;
  try{localStorage.setItem(storageKey(),choice);}catch{}
  sync();dialog.close();launch.focus({preventScroll:true});
  if(choice==='atlas')document.querySelector('[data-view=day]')?.click();
 };
 window.addEventListener('storage',e=>{
  if(identity&&e.key===storageKey()){
   choice=Object.hasOwn(names,e.newValue)&&(e.newValue!=='atlas'||role==='andrey')?e.newValue:initial;sync();
  }
 });
 return {sync,setProfile};
}

// The dock is purely a navigation surface. Each action delegates to existing
// controls instead of implementing another data-changing path.
function mountAtlasWebDock(){
 const by=id=>document.getElementById(id);
 const icons={
  today:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18"/><circle cx="12" cy="16" r="2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-13 5h1m6 0h1"/>',
  tasks:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  reminder:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  notes:'<path d="M7 3h10a3 3 0 0 1 3 3v9l-6 6H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm7 18v-4a2 2 0 0 1 2-2h4M8 9h8m-8 4h4"/>',
  projects:'<path d="M3 19V6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  purchase:'<path d="M2 4h3l3 11h11l3-8H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>',
  contacts:'<circle cx="12" cy="8" r="3"/><path d="M5 20v-1a7 5 0 0 1 14 0v1"/>',
  add:'<path d="M12 4v16M4 12h16"/>', menu:'<path d="M9 5h12M9 12h12M9 19h12"/><circle cx="4" cy="5" r=".7"/><circle cx="4" cy="12" r=".7"/><circle cx="4" cy="19" r=".7"/>',
  close:'<path d="m6 9 6 6 6-6"/>'
 };
 const svg=(key)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+icons[key]+'</svg>';
 const root=document.documentElement;
 const heading=document.createElement('span');heading.className='atlas-web-title';heading.textContent='Рабочий штаб';heading.hidden=true;
 document.querySelector('.bar').append(heading);
 const nav=document.createElement('nav');nav.id='atlas-web-dock';nav.hidden=true;
 nav.setAttribute('aria-label','Разделы Атласа');
 const tray=document.createElement('div');tray.id='atlas-web-dock-tray';tray.hidden=true;
 const trigger=document.createElement('button');trigger.type='button';trigger.className='atlas-dock-menu';trigger.innerHTML=svg('menu');
 trigger.setAttribute('aria-label','Открыть панель разделов');trigger.setAttribute('aria-controls',tray.id);trigger.setAttribute('aria-expanded','false');
 const action=(id)=>{const target=by(id);if(!target||target.hidden||target.disabled)return false;target.click();return true;};
 const navItems=[
  ['День','today',()=>{action('topPlan');document.querySelector('[data-view=day]')?.click();},'topPlan'],
  ['Календарь','calendar',()=>{action('topPlan');document.querySelector('[data-view=month]')?.click();},'topPlan'],
  ['Задачи','tasks',()=>action('topTodos'),'topTodos'],
  ['Дела','reminder',()=>action('topReminders'),'topReminders'],
  ['Записки','notes',()=>action('topNotes'),'topNotes'],
  ['Проекты','projects',()=>action('topProjects'),'topProjects'],
  ['Покупки','purchase',()=>action('topBuy'),'topBuy'],
  ['Контакты','contacts',()=>action('topContacts'),'topContacts']
 ];
 const mapped=[];
 for(const [label,key,run,id] of navItems){
   const b=document.createElement('button');b.type='button';b.innerHTML=svg(key)+'<span>'+label+'</span>';b.title=label;b.onclick=run;
   tray.append(b);mapped.push([b,id,key]);
 }
 const plus=document.createElement('button');plus.type='button';plus.className='atlas-dock-add';plus.innerHTML=svg('add');plus.setAttribute('aria-label','Добавить');
 plus.onclick=()=>action('triCreate');
 nav.append(tray,trigger,plus);document.body.append(nav);
 const expand=(open,focus=false)=>{
   nav.classList.toggle('is-open',open);tray.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
   trigger.setAttribute('aria-label',open?'Свернуть панель разделов':'Открыть панель разделов');trigger.innerHTML=svg(open?'close':'menu');
   if(focus)(open?tray.querySelector('button:not([hidden])'):trigger)?.focus({preventScroll:true});
 };
 trigger.onclick=()=>expand(tray.hidden,true);
 nav.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tray.hidden){e.preventDefault();expand(false,true);}});
 const sync=active=>{
   heading.hidden=nav.hidden=!active; if(!active){expand(false);return;}
   const board=root.classList.contains('nb-visible');
   heading.textContent=board?'План дня':'Рабочий штаб';
   for(const [b,id,key] of mapped){
     const target=by(id);b.hidden=!!target?.hidden;b.disabled=!!target?.disabled;
     if(key==='today'||key==='calendar')b.setAttribute('aria-current',(key==='today'&&board||key==='calendar'&&!board)?'page':'false');
   }
   plus.disabled=!!by('triCreate')?.disabled;
 };
 // Profile sharing updates original controls after theme sync. Reflect those
 // flags without modifying their permissions or opening dialogs.
 const observer=new MutationObserver(()=>{if(!nav.hidden)sync(true);});
 for(const id of ['topPlan','topTodos','topReminders','topNotes','topProjects','topBuy','topContacts','triCreate']){
   const target=by(id);if(target)observer.observe(target,{attributes:true,attributeFilter:['hidden','disabled']});
 }
 observer.observe(root,{attributes:true,attributeFilter:['class']});
 return {sync};
}
