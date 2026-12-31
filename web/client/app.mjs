import {openNewContact,openContactById} from './contacts.mjs';
import {makeAtlasPanels} from './atlas-panels.mjs';
import {makeWebThemes} from './web-themes.mjs';
import {makeTriad,planMore} from './triad.mjs';
import {makeNotes} from './notes.mjs';
import {agenda,gaps,time,shift,fits,windowStart,windowEnd,withinLesson,creditsCombined,availableMoveStart} from './model.mjs';
import {makeSchedule} from './schedule.mjs';
import {today,moscowTime,monday,dateOK,boardMoveDateAllowed,isDiffCredit,taskRepeatLabels,reminderLatest,reminderNextDay,reminderInstanceOnDay,reminderInstancesOnDay,removeTaskFromDay,moveTaskToDay,validateReminderRepeat,validateInboxTask,taskRepeatsOn,taskOccurrence,taskOccurrencesOn,updateTaskOccurrence} from './calendar.mjs';
import {makeGoogleCalendar,eventOrder,external,externalLabel} from './calendar-client.mjs';
import {viewDates,navDate,renderOverview,renderDaySheet,calendarEvents,fullDay,reminderCheckbox} from './overview.mjs';
const $=s=>document.querySelector(s), legacyKey='rabochiy-shtab.demo.1', dateObj=s=>new Date(s+'T12:00:00Z');
const dayFormatters=new Map();
const fmt=(s,opts)=>{
 const key=JSON.stringify(opts);
 let formatter=dayFormatters.get(key);
 if(!formatter){formatter=new Intl.DateTimeFormat('ru-RU',{...opts,timeZone:'UTC'});dayFormatters.set(key,formatter);}
 return formatter.format(dateObj(s));
};
const short=s=>fmt(s,{day:'numeric',month:'short'});
const long=s=>fmt(s,{weekday:'long',day:'numeric',month:'long'});
const catWaveButton=$('.cat-wave-button'), catWaveKey='rabochiy-shtab.cat-wave-paused';
let catWavePaused=false;
try{catWavePaused=localStorage.getItem(catWaveKey)==='1';}catch{}
function showCatWaveState(){
 const label=catWavePaused?'Возобновить взмах лапки':'Остановить взмах лапки';
 catWaveButton.toggleAttribute('data-static',catWavePaused);
 catWaveButton.setAttribute('aria-label',label);
 catWaveButton.title=label;
}
if(catWaveButton){
 showCatWaveState();
 catWaveButton.addEventListener('click',()=>{
  catWavePaused=!catWavePaused;
  try{localStorage.setItem(catWaveKey,catWavePaused?'1':'0');}catch{}
  showCatWaveState();
 });
}
let uiToday=today();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ownerProjects=['Преподавание','SUD NEXT','Монография','Личное'], noProject='Без проекта';
const cleanProject=x=>String(x??'').normalize('NFC').trim().replace(/\s+/gu,' ');
const projectFold=x=>cleanProject(x).toLocaleLowerCase('ru');
let savedProjects=[], projectAliases=new Map(), hiddenDefaultProjects=new Set(), projectsEpoch=0;
const displayProject=name=>projectAliases.get(projectFold(name))??cleanProject(name);
function acceptProjects(data){savedProjects=data.projects??[];projectAliases=new Map(data.projectAliases??[]);hiddenDefaultProjects=new Set(data.hiddenDefaultProjects??[]);}
function projectChoices(current,includeReceived=false){
 const initial=inboxRole==='andrey'?ownerProjects.filter(n=>!hiddenDefaultProjects.has(projectFold(n))):[];
 const defaults=new Set(ownerProjects.map(projectFold));
 const ownNames=tasks.map(t=>t.project).filter(n=>inboxRole==='andrey'||!defaults.has(projectFold(n)));
 const taskNames=includeReceived?[...ownNames,...inbox.map(t=>t.project)]:ownNames;
 const names=[...initial,...savedProjects,...taskNames,current,noProject].map(displayProject).filter(Boolean);
 const unique=new Map();
 for(const name of names)if(!unique.has(projectFold(name)))unique.set(projectFold(name),name);
 return [...unique.values()];
}
function optionsForProject(current){
 return projectChoices(current).map(p=>`<option value="${esc(p)}" ${projectFold(p)===projectFold(displayProject(current))?'selected':''}>${esc(p)}</option>`).join('');
}
const boardScreen=matchMedia('(min-width: 950px)');
const desktopBoard=()=>boardScreen.matches&&!/Android|iPhone|iPad/i.test(navigator.userAgent)&&!document.documentElement.classList.contains('shtab-mobile');
const webThemes=makeWebThemes(desktopBoard);
/* Personal Android appearance, entirely local. No calendar or user data writes. */
function makePersonalOneNote({own}) {
 const root=document.documentElement;
 const flags=[['data-steam','2'],['data-shtab-ios','4'],['data-shtab-ubuntu','5'],['data-shtab-valley','6'],['data-shtab-eink','7']];
 let panel=null, on=null, off=null, identity='', preferred=null, applied=false, locked=false;
 const stored=()=>identity+'.mobileOneNote.v1';
 const allowed=()=>Boolean(own()&&root.classList.contains('shtab-mobile')&&root.hasAttribute('data-shtab-personal-owner')&&/^[024567]$/.test(root.dataset.shtabPersonal||''));
 const mark=(a,v)=>{if(root.hasAttribute(a)!==v)root.toggleAttribute(a,v);};
 const scheme=v=>{if(root.dataset.shtabTheme!==v)root.dataset.shtabTheme=v;};
 function mount(){
  if(panel)return;
  const place=document.querySelector('main .accountData');
  if(!place)return;
  panel=document.createElement('section');
  panel.className='pane';panel.id='personalOneNoteSettings';panel.hidden=true;
  panel.setAttribute('aria-labelledby','personalOneNoteHeading');
  panel.innerHTML='<header><span class="one-note-glyph" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15"/></svg></span><h2 id="personalOneNoteHeading">Оформление</h2></header><div class="one-note-options" role="group" aria-label="Личная тема"><button type="button" class="secondary" data-one-note-choice="on" aria-pressed="false"><strong>OneNote</strong><small>Светлая бумага · сиреневые акценты</small></button><button type="button" class="secondary" data-one-note-choice="off" aria-pressed="true"><strong>Тема приложения</strong><small>Вернуться к выбору из меню ⋮</small></button></div>';
  on=panel.querySelector('[data-one-note-choice=on]');off=panel.querySelector('[data-one-note-choice=off]');
  on.onclick=()=>choose(true);off.onclick=()=>choose(false);
  place.before(panel);
 }
 function choose(value) {
  if(!allowed()||!identity)return;
  preferred=value?root.dataset.shtabPersonal:null;
  try { if(preferred!==null)localStorage.setItem(stored(),preferred);else localStorage.removeItem(stored()); } catch{}
  sync();
  if(value)window.__shtabMobile?.show('today');
 }
 function sync(){
  if(locked)return;
  const next=own()||'';
  if(next!==identity){
   identity=next;preferred=null;
   if(next)try{const p=localStorage.getItem(stored());if(/^[024567]$/.test(p||''))preferred=p;}catch{}
  }
  const eligible=Boolean(identity&&allowed());
  if(eligible)mount();
  if(panel)panel.hidden=!eligible;
  const base=root.dataset.shtabPersonal;
  if(eligible&&preferred!==null&&preferred!==base){
   preferred=null;try{localStorage.removeItem(stored());}catch{}
  }
  const active=eligible&&preferred!==null&&preferred===base;
  locked=true;
  try{
   mark('data-shtab-onenote',active);
   if(active){
    for(const [a] of flags)mark(a,false);
    scheme('light');
   }else if(applied&&root.hasAttribute('data-shtab-personal-owner')){
    for(const [a,id] of flags) mark(a,base===id);
    scheme(base==='5'?'dark':'light');
   }
   applied=active;
   if(on){
    const state=String(active);
    if(on.getAttribute('aria-pressed')!==state)on.setAttribute('aria-pressed',state);
    const alt=String(!active);
    if(off.getAttribute('aria-pressed')!==alt)off.setAttribute('aria-pressed',alt);
   }
  }finally{locked=false;}
 }
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class','data-shtab-personal-owner','data-shtab-personal','data-shtab-theme',...flags.map(x=>x[0])]});
 return {sync};
}

const personalOneNote=makePersonalOneNote({own:()=>inboxRole==='andrey'&&!schedule.isShared()?scope:''});
// A new desktop web load always starts with today + two calendar days.
const defaultCalendarView=()=>desktopBoard()?(document.documentElement.dataset.shtabWebTheme==='atlas'?'day':'triad'):'month';
let calendarView=defaultCalendarView(), monthAnchor=uiToday, triMonth=uiToday, renderedGrid='', purchaseView='open';
boardScreen.addEventListener('change',()=>{if(!desktopBoard()&&calendarView==='triad')calendarView='month';render();});
let date=uiToday,tasks=[],scope='',marker='',mode={},timer;
let atlasPanels=null;
let personalRun=0, personalPending=false, personalSaving=false, personalReady=false, localImport=[], localSkipped=0, taskSyncMessage='';
let inbox=[], inboxRole=null, inboxError='', inboxPending=false, inboxEpoch=0, inboxStamp=0, formBusy=false;
const marinaSteamPicks=new Map();
const marinaSteamRoot=document.documentElement;
const marinaSteam=()=>inboxRole==='marina'&&marinaSteamRoot.hasAttribute('data-shtab-marina-steam');
const planLook=()=>marinaSteamRoot.hasAttribute('data-shtab-personal-owner')||marinaSteam();
const google=makeGoogleCalendar({render,authorized:()=>inboxRole==='andrey'&&!schedule.isShared(),mobile:()=>document.documentElement.classList.contains('shtab-mobile')||/; wv\)/i.test(navigator.userAgent)});
const allTasks=()=>[...tasks,...inbox].map(t=>{const project=displayProject(t.project);return project===t.project?t:{...t,project};});
const findTask=id=>allTasks().find(t=>t.id===id);
const recipient=()=>inboxRole==='andrey'?'Марине':inboxRole==='marina'?'Андрею':'';
const sender=t=>t.from==='andrey'?'От Андрея':t.from==='marina'?'От Марины':'';
async function inboxRequest(method='GET', value){
 const r=await fetch('/api/incoming',{method,cache:'no-store',...(value?{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Не удалось обработать задачу.');return data;
}
async function refreshInbox(force=false){
 if(!inboxRole||inboxPending||(!force&&Date.now()-inboxStamp<3000))return;
 const who=inboxRole,epoch=++inboxEpoch,previous=JSON.stringify(inbox),problem=inboxError;inboxPending=true;inboxStamp=Date.now();
 try{const data=await inboxRequest();if(epoch===inboxEpoch&&who===inboxRole){inbox=data.items;inboxError='';}}
 catch(e){if(epoch===inboxEpoch&&who===inboxRole)inboxError='Не удалось обновить полученные задачи.';}
 finally{if(epoch===inboxEpoch){inboxPending=false;if(force||previous!==JSON.stringify(inbox)||problem!==inboxError||$('#refreshInbox').disabled)render();}}
}
async function taskRequest(method='GET',fields={},key=scope.slice(-64),reset=marker){
 const opts=method==='GET'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,key,reset})};
 const r=await fetch('/api/tasks',{method,cache:'no-store',...opts}), data=await r.json();
 if(!r.ok)throw Error(data.error||'Не удалось обновить личные задачи.');
 if(data.key!==key||data.reset!==reset){
  if(scope.slice(-64)===key&&marker===reset)schedule.read({quiet:true});
  throw Error('Аккаунт или данные изменились. Обнови страницу.');
 }
 return data;
}
function migrationBatches(items){
 const batches=[];let batch=[],size=0;
 for(const t of items){
  const n=new TextEncoder().encode(JSON.stringify(t)).length;
  if(batch.length&&(batch.length>=80||size+n>450000)){batches.push(batch);batch=[];size=0;}
  batch.push(t);size+=n+1;
 }
 if(batch.length)batches.push(batch);
 return batches;
}
async function refreshPersonal(){
 if(!scope||personalPending||personalSaving)return;
 const owner=scope, key=scope.slice(-64), reset=marker, run=++personalRun;
 const previous=JSON.stringify([tasks,savedProjects,[...projectAliases],[...hiddenDefaultProjects]]),status=taskSyncMessage, catalogue=projectsEpoch;
 personalPending=true;
 try{
  const fresh=await taskRequest('GET',{},key,reset);
  if(run!==personalRun||owner!==scope)return;
  tasks=fresh.items;if(catalogue===projectsEpoch)acceptProjects(fresh);
  for(const batch of migrationBatches(localImport)){
   const migrated=await taskRequest('POST',{tasks:batch},key,reset);
   if(run!==personalRun||owner!==scope)return;
   tasks=migrated.items;if(catalogue===projectsEpoch)acceptProjects(migrated);
  }
  if(localImport.length){
   if(!localSkipped)try{localStorage.setItem(owner+'.cloudImport',reset)}catch{}
   localImport=[];
  }
  personalReady=true;
  taskSyncMessage=localSkipped?'Некоторые старые задачи не удалось перенести. Их копии остались в этом браузере.':'Личные задачи синхронизированы';
 }catch(e){if(run===personalRun)taskSyncMessage=e.message;}
 finally{if(run===personalRun){personalPending=false;if(previous!==JSON.stringify([tasks,savedProjects,[...projectAliases],[...hiddenDefaultProjects]])||status!==taskSyncMessage)render();}}
}
async function saveTask(old,next){
 if(!old?.assigned){
  if(!personalReady||personalPending||personalSaving)throw Error('Личные задачи ещё обновляются. Повтори через секунду.');
  const owner=scope, key=scope.slice(-64), reset=marker, run=++personalRun;
  personalSaving=true;
  let retry=false;
  try{
   const fresh=await taskRequest(next?'PUT':'DELETE',{id:(old??next).id,revision:old?.revision??0,...(next?{task:next}:{})},key,reset);
   if(run===personalRun&&owner===scope){tasks=fresh.items;acceptProjects(fresh);}
  }catch(e){retry=true;throw e;}
  finally{if(run===personalRun){personalSaving=false;if(retry)refreshPersonal();}}
  return;
 }
 ++inboxEpoch;inboxPending=false;
 const identity=scope;
 try{
  const x=await inboxRequest(next?'PUT':'DELETE',{id:old.id,revision:old.revision,...(next?{task:next}:{})});
  if(scope!==identity)return;
  ++inboxEpoch;inboxPending=false;
  inbox=next?inbox.map(t=>t.id===old.id?x.task:t):inbox.filter(t=>t.id!==old.id);
 }catch(e){if(scope===identity)refreshInbox(true);throw e;}
}

// The installed Android shell adds this class after applying its native stylesheet.
const workshopHero = $('.hero-art');
const workshopRoot = document.documentElement;
const workshopAndroid = /Android/i.test(navigator.userAgent);
function updateWorkshopHero(){
 if(!workshopHero)return;
 const active=workshopAndroid&&inboxRole==='andrey'&&workshopRoot.classList.contains('shtab-mobile')&&Boolean(document.getElementById('shtab-mobile-style'));
 const next=active?'vermeer-workshop.webp':'vermeer-room.webp';
 if(workshopHero.getAttribute('src')!==next)workshopHero.setAttribute('src',next);
}
if(workshopAndroid)new MutationObserver(updateWorkshopHero).observe(workshopRoot,{attributes:true,attributeFilter:['class']});

function loadProfile(profile,reset=''){
 if(!profile?.key||!/^[a-f0-9]{64}$/.test(profile.key))throw Error('Не удалось определить аккаунт.');
 const key='rabochiy-shtab.tasks.'+profile.key;
 if(scope!==key){resetReminders();resetNotices();resetTransfers();inbox=[];inboxPending=false;inboxError='';inboxStamp=0;++inboxEpoch;}
 inboxRole=profile.calendarRole??null;updateWorkshopHero();webThemes.setProfile(inboxRole,profile.key);if(scope!==key&&atlasWeb())calendarView='day';refreshInbox();
 if(scope===key&&marker===reset)return;
 scope=key;marker=reset;notes.setOwner(key);tasks=[];savedProjects=[];projectAliases=new Map();hiddenDefaultProjects=new Set();
 refreshNotices();refreshTransfers();reminderRequest();localImport=[];localSkipped=0;
 ++personalRun;personalReady=false;personalPending=false;personalSaving=false;
 taskSyncMessage='Подключаю синхронизацию задач…';
 try{
  if(localStorage.getItem(scope+'.cloudImport')!==marker){
   const raw=localStorage.getItem(scope), saved=raw?JSON.parse(raw):null;
   const source=saved?.reset===marker&&Array.isArray(saved.tasks)?saved.tasks:
    !raw&&!marker&&profile.legacy?JSON.parse(localStorage.getItem(legacyKey)||'null'):[];
   for(const t of Array.isArray(source)?source:[]){
    try{
     if(!/^[a-zA-Z0-9._~-]{1,120}$/.test(t?.id??'')||t.assigned)throw Error();
     localImport.push({...validateInboxTask({...t,due:t.due??'',done:t.done??false}),id:t.id});
    }catch{localSkipped++;}
   }
  }
 }catch{localSkipped++;}
 refreshPersonal();
}
let activePlanFlip=null;
const setDate=(d,keepMonth=false)=>{stopPlanReverseFallback();if(activePlanFlip&&!activePlanFlip.applying)cancelPlanFlip();date=d;if(!keepMonth){monthAnchor=d;triMonth=d;}render()};
const schedule=makeSchedule({getDate:()=>date,setDate,repaint:render,taskRows:d=>agenda(d,allTasks(),[]),getTasks:allTasks,tasksReady:()=>personalReady,onProfile:loadProfile});
const current=()=>agenda(date,allTasks(),schedule.rows(date));
const unplanned=()=>allTasks().map(t=>taskOccurrence(t,date)).filter(t=>t&&!t.hiddenOnDay&&!t.done&&!t.plan).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'));
const free=()=>gaps(current());
const slotAt=start=>free().find(x=>x.start===start&&x.end-x.start>=15);
const minuteOf=clock=>{const [h,m]=(clock||'').split(':').map(Number);return h*60+m;};
function planMarkers(day){
 if(schedule.isShared())return [];
 return [
  ...reminderItems.flatMap(r=>reminderInstancesOnDay(r,day).map(instanceDay=>({id:r.id,type:'reminder',instanceDay,start:r.time?minuteOf(r.time):null,title:r.title,done:r.completed?.includes(instanceDay)===true}))),
  ...schedule.purchases().filter(p=>!p.done&&p.plan?.date===day).map(p=>({id:p.id,type:'purchase',start:p.plan.start,title:p.title,purchase:p}))
 ];
}
// One pending intent per displayed occurrence. Keep saved data authoritative.
const dayMarks=new Map();
const dayMarkKey=(kind,id,day,instance)=>JSON.stringify([scope,marker,kind,id,day,instance]);
function dayCheck(row,day,kind){
 const key=dayMarkKey(kind,row.id,day,row.instanceDay??day);
 let html=reminderCheckbox(row,day).replace('class="day-reminder-check"','class="day-reminder-check day-mark-'+kind+'"');
 if(kind==='task')html=html.replace('data-complete-reminder=','data-complete-task=');
 return dayMarks.has(key)?html.replace('type="button"','type="button" disabled aria-busy="true"'):html;
}
const loosePurchases=document.createElement('section');
loosePurchases.id='todayUnplannedPurchases';loosePurchases.hidden=true;
loosePurchases.setAttribute('aria-labelledby','todayUnplannedPurchasesLabel');
loosePurchases.innerHTML='<header><h3 id="todayUnplannedPurchasesLabel">Купить:</h3><span data-loose-count></span></header><ul></ul>';
$('#timeline').after(loosePurchases);
function showLoosePurchases(){
 const ownMobile=(inboxRole==='andrey'||marinaSteam())&&document.documentElement.classList.contains('shtab-mobile')&&!schedule.isShared();
 const list=ownMobile&&date>=uiToday&&schedule.isReady()?schedule.purchases().filter(x=>!x.done&&!x.plan):[];
 loosePurchases.hidden=!list.length;
 if(!list.length){if(loosePurchases.querySelector('ul').childElementCount)loosePurchases.querySelector('ul').replaceChildren();return;}
 const count=String(list.length), counter=loosePurchases.querySelector('[data-loose-count]');
 if(counter.textContent!==count)counter.textContent=count;
 const content=loosePurchases.querySelector('ul');
 const html=list.map(x=>'<li class="purchase-checklist-row">'+purchaseLink(x)+'</li>').join('');
 if(content._rendered!==html||!content.childElementCount){content.innerHTML=html;content._rendered=html;}
}
async function togglePlanCheckbox(button,kind){
 if(schedule.isShared()||!schedule.canWrite()||!scope)return;
 const owner=scope, reset=marker, {planDay:day,instanceDay=day}=button.dataset;
 const id=kind==='task'?button.dataset.completeTask:button.dataset.completeReminder;
 const key=dayMarkKey(kind,id,day,instanceDay);
 if(dayMarks.has(key))return;
 const done=button.getAttribute('aria-checked')!=='true';
 const focus=document.activeElement===button;
 dayMarks.set(key,{done});
 button.setAttribute('aria-checked',String(done));button.disabled=true;button.setAttribute('aria-busy','true');
 const web=Boolean(button.closest('.nb-sheet'));
 button.closest(web?'.nb-row':'.row')?.classList.toggle(web?'nb-done':'done',done);
 if(web&&focus&&done&&(atlasWeb()?atlasPlanPrefs().openOnly:dayFilterStates.get(owner)))$('[data-nb-filter]')?.focus({preventScroll:true});
 const active=()=>owner===scope&&reset===marker&&!schedule.isShared()&&schedule.canWrite();
 let problem='';
 try{
  const until=Date.now()+10000;
  const busy=()=>kind==='task'?personalPending||personalSaving:reminderBusy;
  while(active()&&busy()&&Date.now()<until)await new Promise(ok=>setTimeout(ok,50));
  if(!active())return;
  if(busy())throw Error('Синхронизация пока не ответила. Попробуй ещё раз.');
  if(kind==='reminder'){
   const item=reminderItems.find(r=>r.id===id);
   if(!item||!reminderInstanceOnDay(item,day,instanceDay))throw Error('Дело уже изменилось. Проверь расписание.');
   if((item.completed?.includes(instanceDay)===true)!==done
      &&!await reminderRequest('PATCH',{id,revision:item.revision,completeDay:day,instanceDay,done})){
    throw Error(reminderError||'Дело не сохранилось.');
   }
  }else{
   const t=findTask(id),occ=t&&taskOccurrence(t,day,instanceDay);
   if(!occ||occ.hiddenOnDay)throw Error('Задача уже изменилась. Проверь расписание.');
   if(Boolean(occ.done)!==done)await saveTask(t,t.repeat?updateTaskOccurrence(t,instanceDay,{done}):{...t,done});
  }
 }catch(e){problem=e.message;}
 finally{
  dayMarks.delete(key);
  if(owner===scope&&reset===marker){
   if(web)$('#overviewBody')._lastMarkup=null;
   change(problem);
   if(focus&&!schedule.isShared()&&document.activeElement===document.body)Array.from($(web?'#overview':'#timeline').querySelectorAll('[data-complete-'+kind+']')).find(b=>
    (kind==='task'?b.dataset.completeTask:b.dataset.completeReminder)===id&&b.dataset.planDay===day&&b.dataset.instanceDay===instanceDay&&!b.closest('[data-open-only] .nb-done'))?.focus({preventScroll:true});
  }
 }
}
const mins=m=>m>=60?`${Math.floor(m/60)} ч${m%60?' '+m%60+' мин':''}`:`${m} мин`;
const btn=(label,action,id,more='')=>`<button type="button" class="ghost" data-action="${action}" data-id="${esc(id)}" ${more}>${label}</button>`;
function deadline(t){return !t.due?'Без срока':t.due<date?'Просрочено · '+short(t.due):t.due===date?'Срок сегодня':'До '+short(t.due)}
function summary(rows,avail){
 const lessons=rows.filter(r=>r.type==='lesson').length,tasks=rows.filter(r=>r.type==='task');
 return [[lessons,'занятий','Пары'],[mins(Math.max(0,...avail.map(w=>w.end-w.start))),'самое длинное окно','Окно'],[`${tasks.filter(x=>x.done).length}/${tasks.length}`,'задач выполнено','Задачи']]
  .map(([value,label,compact],i)=>`<div class="stat${i===1?' stat-window':''}"><b>${value}</b><span class="stat-label">${label}</span><span class="stat-compact-label" aria-hidden="true">${compact}</span></div>`).join('');
}
const notes=makeNotes({peer:()=>inboxRole==='andrey'?'marina':inboxRole==='marina'?'andrey':null,onRead:id=>{if(noticeItems.some(n=>n.id===id&&!n.read))void refreshNotices([id]);}});
function noteControl(e,how){
 if(schedule.isShared()||!scope||!e.id)return '';
 const kind=e.type==='reminder'?'reminder':['task','allDay','deadline'].includes(e.type)?'task':null;
 if(!kind)return '';
 return `<button type="button" class="${how==='menu'?'ghost':'entity-note-icon'}" data-shtab-note-entity="${kind}" data-shtab-note-id="${esc(e.id)}" ${how==='menu'?'data-shtab-note-menu':'data-shtab-note-badge '+(how==='list'?'data-shtab-note-always':'hidden')+' aria-label="Прикрепить записку"'}>${how==='menu'?'Прикрепить записку':notes.glyph}</button>`;
}
/* The mobile shell already renders the same notebook for Andrey.
   Keep the shared object model and actions, and only decorate Marina's own plan. */
let marinaNotebook=null;
function refreshMarinaNotebook(){
 const root=document.documentElement, day=$('#dayPlan'), timeline=$('#timeline');
 const visible=inboxRole==='marina'&&root.classList.contains('shtab-mobile')&&!day.hidden;
 if(!visible){
  if(marinaNotebook){marinaNotebook.header.hidden=marinaNotebook.sheet.hidden=true;}
  day.removeAttribute('data-marina-notebook');
  timeline.closest('section')?.removeAttribute('data-shn-marina-pane');
  return;
 }
 if(!marinaNotebook){
  const header=document.createElement('header'),sheet=document.createElement('div');
  header.className='shn-heading';header.dataset.marinaHeading='';
  header.innerHTML='<div class="shn-title-row"><h2>План дня</h2><button class="shn-today" type="button">Сегодня</button></div><div class="shn-page-nav" aria-label="Листать по дням"><button type="button" aria-label="Предыдущий день">‹</button><time aria-live="polite"></time><button type="button" aria-label="Следующий день">›</button></div>';
  header.querySelector('.shn-today').onclick=()=>setDate(uiToday);
  const [prev,next]=header.querySelectorAll('.shn-page-nav button');
  prev.onclick=()=>turnPlanDay(shift(date,-1));next.onclick=()=>turnPlanDay(shift(date,1));
  sheet.className='shn-sheet-heading';
  sheet.innerHTML='<div class="shn-sheet-title"><h3>Расписание</h3><span hidden class="shn-completed"></span></div><div class="shn-columns" aria-hidden="true"><span>Время</span><span>Событие</span></div>';
  const freeToggle=document.createElement('button');
  freeToggle.type='button';freeToggle.className='reference-free-toggle';freeToggle.textContent='Свободные окна';freeToggle.hidden=true;
  sheet.querySelector('.shn-sheet-title').append(freeToggle);
  day.prepend(header);timeline.before(sheet);
  marinaNotebook={header,sheet,freeToggle,label:header.querySelector('time'),done:sheet.querySelector('.shn-completed')};
 }
 const {header,sheet,label,done,freeToggle}=marinaNotebook;
 header.hidden=sheet.hidden=false;
 freeToggle.hidden=!marinaSteam();
 if(marinaSteam())mountClassicFreeToggle();
 day.setAttribute('data-marina-notebook','');
 timeline.closest('section')?.setAttribute('data-shn-marina-pane','');
 label.dateTime=date;label.textContent=fmt(date,{weekday:'short',day:'numeric',month:'long'});
 let total=0,finished=0;
 for(const row of timeline.querySelectorAll(':scope > .row')){
  const cls=row.classList;
  if(cls.contains('task')||cls.contains('kind-reminder')){++total;if(cls.contains('done'))++finished;}
  if(row.hasAttribute('data-shn-row'))continue;
  const type=cls.contains('lesson')?'Пара':cls.contains('task')?'Задача':cls.contains('kind-reminder')?'Дело':cls.contains('kind-purchase')?'Покупка':'';
  const copy=row.querySelector('.plan-copy'),clock=row.querySelector('.time');
  if(type&&copy){const badge=document.createElement('span');badge.className='shn-kind';badge.textContent=type;copy.prepend(badge);}
  if(clock){
   const value=clock.textContent.trim(), range=value.match(/^(\d{2}:\d{2})[–—-](\d{2}:\d{2})$/);
   if(range){const end=document.createElement('small');end.textContent='до '+range[2];clock.replaceChildren(document.createTextNode(range[1]),end);clock.setAttribute('aria-label',value);}
   else if(!/^\d{2}:\d{2}$/.test(value))clock.classList.add('shn-untimed');
  }
  if(cls.contains('kind-purchase')&&copy?.querySelector('small')?.textContent==='Покупка · не занимает окно')copy.querySelector('small').remove();
  row.setAttribute('data-shn-row','');
 }
 done.hidden=!total;done.textContent='Готово '+finished+' из '+total;
}
new MutationObserver(refreshMarinaNotebook).observe(document.documentElement,{attributes:true,attributeFilter:['class']});

const dayFilterStates=new Map();
const atlasWeb=()=>document.documentElement.dataset.shtabWebTheme==='atlas';
function atlasPlanPrefs(){
 let prefs={};try{prefs=JSON.parse(localStorage.getItem(scope+'.atlasWebPlanView.v1')||'{}')||{};}catch{}
 return {openOnly:prefs.openOnly===true,free:prefs.free!==false};
}
function atlasPlanSave(change){
 if(!scope||!atlasWeb()||schedule.isShared())return;
 try{localStorage.setItem(scope+'.atlasWebPlanView.v1',JSON.stringify({...atlasPlanPrefs(),...change}));}catch{}
}

const mobilePlanView=new Map();
function readMobilePlanView(key){
 if(!key)return {};
 if(!mobilePlanView.has(key)){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key+'.mobilePlanView.v1')||'null');}catch{}
  const next={};
  if(typeof saved?.openOnly==='boolean')next.openOnly=saved.openOnly;
  if(typeof saved?.free==='boolean')next.free=saved.free;
  mobilePlanView.set(key,next);
 }
 return mobilePlanView.get(key);
}
function setMobilePlanView(key,change){
 const next={...readMobilePlanView(key),...change};
 mobilePlanView.set(key,next);
 try{localStorage.setItem(key+'.mobilePlanView.v1',JSON.stringify(next));}catch{}
}
const dayFilter=document.createElement('button');
dayFilter.type='button';
dayFilter.id='dayOpenOnly';
dayFilter.hidden=true;
const dayIcon=(paths)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths+'</svg>';
dayFilter.setAttribute('aria-label','Только невыполненные');
dayFilter.title='Только невыполненные';
dayFilter.innerHTML=dayIcon('<path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/><path class="shn-eye-off" d="M4 3l16 18"/>');
function mountDayIcons(){
 const row=$('#dayPlan .shn-heading:not([hidden]) .shn-title-row');
 const today=row?.querySelector('.shn-today');
 if(!today)return;
 let controls=row.querySelector('.shn-day-controls');
 if(!controls){
  controls=document.createElement('div');controls.className='shn-day-controls';
  today.before(controls);controls.append(today);
 }
 if(!today.hasAttribute('data-day-icon')){
  today.setAttribute('data-day-icon','');today.setAttribute('aria-label','Сегодня');today.title='Сегодня';
  today.innerHTML=dayIcon('<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M7.5 3.5v4m9-4v4M3.5 10h17"/><circle cx="12" cy="15.3" r="1.25" fill="currentColor" stroke="none"/>');
 }
 if(dayFilter.parentElement!==controls)controls.prepend(dayFilter);
}

dayFilter.setAttribute('aria-controls','timeline');
$('#timeline').before(dayFilter);
function syncDayFilter(){
 const day=$('#dayPlan'),show=!!scope&&!schedule.isShared()&&!day.hidden&&document.documentElement.classList.contains('shtab-mobile');
 dayFilter.hidden=!show;
 const active=show&&readMobilePlanView(scope).openOnly===true;
 dayFilter.setAttribute('aria-pressed',String(active));
 $('#timeline').toggleAttribute('data-open-only',active);
 if(show)mountDayIcons();
 mountClassicFreeToggle();
}
dayFilter.onclick=()=>{
 if(dayFilter.hidden||!scope||schedule.isShared())return;
 setMobilePlanView(scope,{openOnly:readMobilePlanView(scope).openOnly!==true});
 syncDayFilter();
};
new MutationObserver(()=>{syncDayFilter();showLoosePurchases();}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
// The native shell can mount its heading after the page script starts.
function dockPersonalDayClock(){
 const root=document.documentElement;
 const clock=$('#mastClock'), hero=$('.hero');
 if(!clock||!hero)return;
 const active=root.classList.contains('shtab-mobile')&&root.dataset.shtabStyle==='vermeer'&&planLook();
 // The Android shell inserts the notebook header after the page initializes.
 const row=active?$('#dayPlan .shn-heading:not([hidden]) .shn-title-row'):null;
 if(row){
  if(row.firstElementChild!==clock)row.prepend(clock);
  root.toggleAttribute('data-personal-plan-clock',clock.parentElement===row);
 }else{
  if(root.hasAttribute('data-personal-plan-clock')&&clock.parentElement!==hero)hero.append(clock);
  root.removeAttribute('data-personal-plan-clock');
 }
}
new MutationObserver(dockPersonalDayClock).observe(document.documentElement,{
 attributes:true,attributeFilter:['class','data-shtab-style','data-steam','data-shtab-personal-owner','data-shtab-marina-steam','data-shtab-tab']
});

new MutationObserver(()=>{mountDayIcons();dockPersonalDayClock();}).observe($('#dayPlan'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
dockPersonalDayClock();


function syncPlanPastTimes(nowDay,nowClock){
 const root=document.documentElement;
 if(!root.classList.contains('shtab-mobile')||!['andrey','marina'].includes(inboxRole)||schedule.isShared())return;
 if(nowDay===undefined){const now=new Date();nowDay=today(now);nowClock=moscowTime(now);}
 const clockMinute=minuteOf(nowClock);
 for(const row of document.querySelectorAll('#timeline > .row')){
  const label=row.querySelector(':scope > .time[data-time-cutoff]');
  const elapsed=date<nowDay||(date===nowDay&&label&&Number(label.dataset.timeCutoff)<=clockMinute);
  row.toggleAttribute('data-plan-past-row',Boolean(elapsed));
 }
}
new MutationObserver(()=>syncPlanPastTimes()).observe(document.documentElement,{
 attributes:true,attributeFilter:['class','data-steam','data-shtab-personal-owner']
});

function syncAtlasTime(nowDay=today(),nowClock=moscowTime(new Date())){
 if(!atlasWeb())return;
 const minute=minuteOf(nowClock), sheet=$('.nb-lines');
 if(!sheet)return;
 const marker=sheet.querySelector('.atlas-now');
 for(const row of sheet.querySelectorAll(':scope > [data-atlas-start]')){
  row.toggleAttribute('data-atlas-past',date<nowDay||(date===nowDay&&Number(row.dataset.atlasEnd)<=minute));
  row.toggleAttribute('data-atlas-current',date===nowDay&&Number(row.dataset.atlasStart)<=minute&&Number(row.dataset.atlasEnd)>minute);
 }
 if(!marker)return;
 marker.querySelector('time').textContent=nowClock;
 marker.querySelector('time').dateTime=nowClock;
 const before=[...sheet.querySelectorAll(':scope > [data-atlas-start]')].find(row=>Number(row.dataset.atlasStart)>minute);
 if(before){if(marker.nextElementSibling!==before)sheet.insertBefore(marker,before);}
 else if(sheet.lastElementChild!==marker)sheet.append(marker);
}

function render(){
 const other=schedule.isShared(), modern=desktopBoard();
 personalOneNote.sync();
 $('#openTodos').hidden=other;$('#openReminders').hidden=other;
 if(other&&$('#reminderDialog').open)$('#reminderDialog').close();
 if(other&&$('#todoDialog').open)$('#todoDialog').close();
 mountMobileUI();
 renderTodos();renderReminders();
 renderNotices();renderTransfers();
 if(schedule.isShared()&&transfersDialog.open)transfersDialog.close();
 if(!modern&&calendarView==='triad')calendarView='month';
 document.documentElement.classList.toggle('tri-desktop',modern);webThemes.sync();
 document.documentElement.classList.toggle('tri-visible',modern&&calendarView==='triad');
 const notebook=modern&&calendarView==='day';
 document.documentElement.classList.toggle('nb-visible',notebook);
 for(const id of ['topTodos','topReminders','topProjects','topBuy','topNotes','openProjectsCompact'])$('#'+id).hidden=other;
 $('#triCreate').disabled=!schedule.canWrite();
 $('.dashboard').classList.toggle('shared-calendar',other);
 $('#dayPlan').hidden=other;$('#purchases').hidden=other;$('#myData').hidden=other;$('#new').hidden=other;
 $('#openPurchases').hidden=other;notes.setShared(other);
 $('#overviewLabel').textContent=other?'Календарь Марины':'Календарь';
 $('.overview .eyebrow').textContent=other?'ЗАНЯТИЯ':'ПАРЫ И ЗАДАЧИ';
 $('#overview').classList.toggle('only-lessons',other);
 const markers=planMarkers(date), events=other?[]:current(),avail=schedule.isReady()?free():[];
 const days=Array.from({length:7},(_,i)=>shift(monday(date),i));
 $('#days').innerHTML=days.map(d=>`<button class="day" type="button" data-action="day" data-id="${d}" aria-label="${long(d)}" aria-pressed="${d===date}"><span>${fmt(d,{weekday:'short'})}</span><b>${dateObj(d).getUTCDate()}</b></button>`).join('');
 $('#dateText').textContent=long(date);
 $('.hours').textContent=time(windowStart)+'–'+time(windowEnd);
 $('h1').textContent=modern?(calendarView==='triad'?'Ближайшие дни':'Календарь'):(date===uiToday?'Сегодня':fmt(date,{day:'numeric',month:'long'}));
 $('.hero .eyebrow').textContent=modern?fmt(date,{month:'long',year:'numeric'}).replace(/\s*г\.$/,'').toLocaleUpperCase('ru'):'ПЛАНИРОВЩИК';
 $('.hero .vermeer-date').textContent=long(date);
 $('#stats').hidden=other;
 $('#stats').innerHTML=summary(events,avail);
 $('#new').disabled=!personalReady||!schedule.isReady();$('#refreshInbox').hidden=!recipient();$('#refreshInbox').disabled=inboxPending;
 const showGaps=avail.filter(w=>w.end-w.start>=15).map(w=>({...w,type:'free'}));
 $('#timeline').innerHTML=[...events,...showGaps,...markers,...google.on(date)].sort((a,b)=>external(a)||external(b)?eventOrder(a,b):a.start-b.start).map(r=>{
  if(external(r))return `<article class="row kind-google plan-marker"><span class="time">${r.allDay?'Весь день':time(r.start)+(r.end===r.start?'':'–'+time(r.end))}</span><div class="plan-copy"><strong>${esc(r.title)}</strong><small>${externalLabel(r)}</small></div></article>`;
  const mark=dayMarks.get(dayMarkKey(r.type,r.id,date,r.instanceDay??date));
  if(mark)r={...r,done:mark.done};
  const label=`<span class="time" data-time-cutoff="${r.end}">${time(r.start)}–${time(r.end)}</span>`;
  if(r.type==='free'){
   return `<article class="row free">${label}<div class="plan-copy"><strong>Свободное окно</strong><small>${mins(r.end-r.start)}</small></div>${planMore('Свободное окно, '+time(r.start))}<div class="actions plan-actions">${btn('Запланировать','slot',r.start,schedule.canWrite()?'':'disabled')}</div></article>`;
  }
  if(r.type==='reminder'||r.type==='purchase'){
   return `<article class="row plan-marker kind-${r.type}${r.done?' done':''}"><span class="time"${r.start==null?'':' data-time-cutoff="'+r.start+'"'}>${r.start==null?'Без времени':time(r.start)}</span><div class="plan-copy"><strong>${r.purchase?purchaseLink(r.purchase):esc(r.title)+noteControl(r,'badge')}</strong>${r.detail?`<small>${esc(r.detail)}</small>`:''}</div>${r.type==='reminder'&&schedule.canWrite()?dayCheck(r,date,'reminder') :''}${planMore(r.title)}<div class="actions plan-actions"><button type="button" class="ghost" data-event-id="${esc(r.id)}" data-event-type="${r.type}" data-event-day="${date}" ${r.type==='reminder'?'data-direct-edit':''}>${r.type==='reminder'?'Изменить дело':'Перейти к покупкам'}</button>${r.type==='reminder'?reminderRemoveButton(r.id,date,r.instanceDay):''}${noteControl(r,'menu')}</div></article>`;
  }
  const action=r.type==='lesson'?schedule.lessonActions(r):btn(r.done?'Вернуть':'Готово','toggle',r.id,`data-instance-day="${r.instanceDay??date}"`)+btn('Убрать из этого дня','remove',r.id,`data-plan-day="${date}" data-instance-day="${r.instanceDay??date}"`);
  return `<article class="row ${r.type}${r.done?' done':''}">${label}<div class="plan-copy"><strong>${esc(r.title)}${noteControl(r,'badge')}</strong><small>${esc(r.detail)}${r.done?' · выполнено':''}${r.repeat?' · '+taskRepeatLabels[r.repeat.kind]:''}${r.combineLesson&&events.some(x=>x.type==='lesson'&&withinLesson(r,x))?' · Совмещено с парой':''}${r.type==='task'&&events.some(x=>x.type==='task'&&creditsCombined(r,x))?' · Совмещено с другим дифзачётом':''}</small></div>${r.type==='task'&&schedule.canWrite()?dayCheck(r,date,'task'):''}${planMore(r.title)}<div class="actions plan-actions">${action}${r.type==='task'?btn('Изменить задачу','editTask',r.id):''}${noteControl(r,'menu')}</div></article>`;
 }).join('')||'<p class="empty">На этот день ничего не запланировано.</p>';
 if(!schedule.isReady())$('#timeline').insertAdjacentHTML('beforeend','<p class="empty">Свободные окна появятся после загрузки календаря.</p>');
 if($('#taskSyncStatus').textContent!==taskSyncMessage)$('#taskSyncStatus').textContent=taskSyncMessage;
 const list=unplanned(); $('#counter').textContent=list.length;$('#inboxStatus').textContent=inboxError;
 $('#queue').innerHTML=list.map(t=>`<article class="qitem"><div class="queue-title"><strong>${esc(t.title)}${noteControl({...t,type:'task'},'badge')}</strong>${t.assigned?'':transferBadge('task',t.id)}${t.assigned?` <span class="task-sender">${sender(t)}</span>`:''}</div><p><span class="tag">${esc(t.project)}</span> · ${mins(t.duration)} · <span class="${t.due&&t.due<date?'late':''}">${esc(t.repeat?taskRepeatLabels[t.repeat.kind]:deadline(t))}</span>${t.combineLesson&&isDiffCredit(t.title)?' · Можно совместить с парой':''}${t.combineCredits&&isDiffCredit(t.title)?' · Можно совместить с дифзачётом':''}</p>${planMore(t.title)}<div class="queue-actions plan-actions">${btn('Запланировать','plan',t.id)}${t.repeat?btn('Готово','toggle',t.id):''}${t.assigned?btn('Изменить','editTask',t.id)+btn('Удалить','deleteTask',t.id):recipient()?btn('Отправить '+recipient(),'sendTask',t.id):''}${noteControl({...t,type:'task'},'menu')}</div></article>`).join('')||'<p class="empty">Нет задач без времени.</p>';
 if(!schedule.isReady()||!personalReady) $('#queue').querySelectorAll('[data-action=plan]').forEach(x=>{x.disabled=true});
 refreshMarinaNotebook();
 showLoosePurchases();
 syncDayFilter();
 syncPlanPastTimes();
 renderCalendarOverview(other,notebook);
 renderPurchases();
 if($('#projectListDialog')?.open)renderProjects();
 schedule.render();
 syncAtlasPanels();
}
// The installed mobile shell hides the calendar outside its Calendar tab.
function mobileCalendarHidden(){
 const root=document.documentElement;
 return root.classList.contains('shtab-mobile')&&root.dataset.shtabTab!=='calendar';
}
function renderCalendarOverview(other=schedule.isShared(),notebook=desktopBoard()&&calendarView==='day'){
 const hideMobileOverview=mobileCalendarHidden();
 const span=hideMobileOverview?[date]:calendarView==='month'?viewDates(monthAnchor,'month'):calendarView==='week'?viewDates(date,'week'):calendarView==='triad'?[date,shift(date,1),shift(date,2)]:[date];
 const availableDays=span.includes(date)?span:[date];
 google.request(availableDays[0],shift(availableDays.at(-1),1));
 const common={date,today:uiToday,tasks:visibleTasks(),other,lessonsOn:schedule.rows,markersOn:d=>[...planMarkers(d),...google.on(d)],ready:schedule.isReady(),editable:schedule.canWrite(),noteControl};
 const overview=calendarView==='triad'?makeTriad({...common,anchor:triMonth,tasksReady:personalReady,canMove:common.editable&&!other&&personalReady}):notebook?renderDaySheet({...common,anchor:triMonth,tasksReady:personalReady,dayIcon,
  openOnly:!!scope&&!other&&(atlasWeb()?atlasPlanPrefs().openOnly:dayFilterStates.get(scope)===true),
  atlas:atlasWeb(),freeVisible:!scope||other||atlasPlanPrefs().free,
  unplannedPurchases:atlasWeb()&&!other&&date>=uiToday?schedule.purchases().filter(p=>!p.done&&!p.plan):[],
  purchaseLink,
  markState:e=>{
   const kind=e.type==='reminder'?'reminder':['task','allDay','deadline'].includes(e.type)?'task':null;
   const pending=kind&&dayMarks.get(dayMarkKey(kind,e.id,date,e.instanceDay??date));
   return pending?{...e,done:pending.done}:e;
  },
  completion:(e,day)=>e.type==='reminder'?dayCheck(e,day,'reminder'):personalReady&&['task','allDay','deadline'].includes(e.type)?dayCheck(e,day,'task'):''
 }):renderOverview({...common,mode:calendarView,anchor:monthAnchor,selectedOnly:hideMobileOverview});
 $('#periodTitle').textContent=overview.title;
 const box=$('#overviewBody');
 if(overview.grid){
  if(renderedGrid!==overview.grid){
   box.innerHTML=overview.grid+'<div class="selected-day-region"></div>';
   renderedGrid=overview.grid;
   // The month grid replaced the board, even if its next markup would be identical.
   box._lastMarkup=null;
  }
  box.querySelectorAll('.month-cell').forEach(cell=>{const selected=cell.dataset.overviewDay===date;cell.classList.toggle('is-selected',selected);cell.setAttribute('aria-pressed',String(selected));});
  box.querySelector('.selected-day-region').innerHTML=overview.detail;
 }else{
  const focused=box.contains(document.activeElement)?document.activeElement.dataset:null;
  if((calendarView!=='triad'&&!notebook)||box._lastMarkup!==overview.body){box.innerHTML=overview.body;box._lastMarkup=calendarView==='triad'||notebook?overview.body:null;}
  if((calendarView==='triad'||notebook)&&focused){
   const element=[...box.querySelectorAll('[data-tri-day],[data-tri-month],[data-nb-step],[data-nb-today],[data-nb-filter],[data-atlas-free]')].find(e=>(focused.triDay&&e.dataset.triDay===focused.triDay)||(focused.triMonth&&e.dataset.triMonth===focused.triMonth)||(focused.nbStep&&e.dataset.nbStep===focused.nbStep)||(focused.nbToday!==undefined&&e.dataset.nbToday!==undefined)||(focused.nbFilter!==undefined&&e.dataset.nbFilter!==undefined)||(focused.atlasFree!==undefined&&e.dataset.atlasFree!==undefined));
   element?.focus({preventScroll:true});
  }
  renderedGrid='';
 }
 $('#periodPrev').setAttribute('aria-label', {month:'Предыдущий месяц',week:'Предыдущая неделя',day:'Предыдущий день',triad:'Предыдущие три дня'}[calendarView]);
 $('#periodNext').setAttribute('aria-label', {month:'Следующий месяц',week:'Следующая неделя',day:'Следующий день',triad:'Следующие три дня'}[calendarView]);
 notes.targetButtons();
 syncAtlasTime();
 $('#overview').querySelectorAll('[data-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===calendarView)));
}
if(/Android/i.test(navigator.userAgent)){
 // The existing APK signals tab changes through this attribute; no APK upgrade needed.
 // Rebuild the month from current data when the Calendar tab actually opens.
 const root=document.documentElement;
 let hidden=mobileCalendarHidden();
 new MutationObserver(()=>{
  const next=mobileCalendarHidden();
  if(next===hidden)return;
  hidden=next;
  renderCalendarOverview();
 }).observe(root,{attributes:true,attributeFilter:['class','data-shtab-tab']});
}
function change(msg){
 render();if(msg){clearTimeout(timer);$('#notice').textContent=msg;timer=setTimeout(()=>{$('#notice').textContent=''},4400)}
}
const comboField=t=>`<div class="lesson-overlap" data-combine-area ${isDiffCredit(t?.title)?'':'hidden'}>
 <label class="inline-check"><input name="combineLesson" type="checkbox" ${t?.combineLesson&&isDiffCredit(t.title)?'checked':''}>Совместить с парой</label>
 <div data-pair-area hidden></div>
 <label class="inline-check"><input name="combineCredits" type="checkbox" ${t?.combineCredits&&isDiffCredit(t.title)?'checked':''}>Совместить с другим дифзачётом</label>
 <div data-credit-area hidden></div>
 <p class="formNote">Дифзачёт можно провести внутри пары или начать одновременно с другим дифзачётом. Накладки с обычными задачами по-прежнему запрещены.</p></div>`;
function updateCombo(){
 const f=$('#form'),area=f.querySelector('[data-combine-area]');if(!area)return;
 const title=f.elements.namedItem('title')?.value??findTask(mode.arg)?.title;
 const enabled=isDiffCredit(title),pair=f.elements.namedItem('combineLesson'),credit=f.elements.namedItem('combineCredits');
 area.hidden=!enabled;
 for(const box of [pair,credit]){box.disabled=!enabled;if(!enabled)box.checked=false;}
 const pairArea=area.querySelector('[data-pair-area]'),creditArea=area.querySelector('[data-credit-area]');
 const when=f.elements.namedItem('planStart')??f.elements.namedItem('start');
 const dateInput=f.elements.namedItem('planDate');
 const day=dateInput&&!dateInput.disabled?dateInput.value:date;
 const hasTime=enabled&&when&&!when.disabled;
 pairArea.hidden=!hasTime||!pair.checked;
 creditArea.hidden=!hasTime||!credit.checked;
 if(pairArea.hidden)pairArea.replaceChildren();
 else {
  const duration=Number(f.elements.namedItem('duration')?.value??findTask(mode.arg)?.duration);
  const rows=dateOK(day)?schedule.rows(day).filter(x=>x.end-x.start>=duration&&x.start>=windowStart&&x.start+duration<=windowEnd):[];
  pairArea.innerHTML=rows.length?`<label>Пара по расписанию<select name="pairPick"><option value="">Выбрать пару</option>${rows.map((r,i)=>`<option value="${i}" data-start="${time(r.start)}">${time(r.start)}–${time(r.end)} · ${esc(r.title)}${r.group?' · '+esc(r.group):''}</option>`).join('')}</select></label>`:`<p class="formNote">${day?'На эту дату нет пары, в которую помещается задача.':'Укажи дату, чтобы выбрать пару.'}</p>`;
 }
 if(creditArea.hidden)creditArea.replaceChildren();
 else{
  const current=mode.kind==='editTask'||mode.kind==='plan'?mode.arg:null;
  const rows=dateOK(day)?allTasks().filter(t=>t.id!==current&&t.plan?.date===day&&isDiffCredit(t.title)).sort((a,b)=>a.plan.start-b.plan.start):[];
  creditArea.innerHTML=rows.length?`<label>Дифзачёт в плане<select name="creditPick"><option value="">Выбрать дифзачёт</option>${rows.map((r,i)=>`<option value="${i}" data-start="${time(r.plan.start)}">${time(r.plan.start)}–${time(r.plan.start+r.duration)} · ${esc(r.title)}</option>`).join('')}</select></label>`:`<p class="formNote">${day?'На эту дату пока нет других запланированных дифзачётов.':'Укажи дату, чтобы выбрать дифзачёт.'}</p>`;
 }
}
function applyCombo(task,f){
 for(const key of ['combineLesson','combineCredits']){
  if(f.has(key)&&isDiffCredit(task.title))task[key]=true;
  else delete task[key];
 }
}
function fitMessage(task){
 return task.combineCredits?'Проверь время: у совмещённых дифзачётов должно быть одинаковое начало, без накладки на обычные задачи. Если это время пары, включи и «Совместить с парой».':
  task.combineLesson?'Выбери свободное время или помести дифзачёт целиком внутрь пары без пересечения с другой задачей.':
  'Задача не помещается в это окно или пересекается с другим событием.';
}
function open(kind,arg,slotStart){
 if(formBusy)return;
 const fromSlot=Number.isInteger(slotStart);
 const w=fromSlot?slotAt(slotStart):(['slot','slotTask','slotReminder','slotPurchase'].includes(kind)?slotAt(arg):null);
 if((fromSlot||kind.startsWith('slot'))&&(!w||!schedule.canWrite()||schedule.isShared()))return;
 mode={kind,arg,slotStart:fromSlot?slotStart:null,day:date,sendId:crypto.randomUUID(),scope,marker,revision:typeof arg==='string'?findTask(arg)?.revision:undefined};$('#formError').textContent='';let fields='',sub='Подтвердить';
 if(kind==='new'||kind==='editTask'){
  if(fromSlot&&!personalReady)return;
  const t=kind==='editTask'?findTask(arg):null;if(kind==='editTask'&&!t)return;
  const target=t?.repeat?.start??t?.plan?.date??(kind==='new'&&typeof arg==='string'?arg:'');
  $('#modalTitle').textContent=t?(t.repeat?'Изменить серию задач':'Изменить задачу'):'Новая задача';sub=t?'Сохранить':target?'Добавить задачу':'Добавить во входящие';
  fields=(kind==='new'&&!fromSlot&&recipient()?`<label>Кому<select name="recipient"><option value="self">Себе</option><option value="other">${recipient()}</option></select></label>`:'')+`<label>Название<input name="title" maxlength="100" required placeholder="Например, проверить отчёты" value="${esc(t?.title)}"></label><div class="task-project-field"><label>Проект<select name="project">${optionsForProject(t?.project)}</select></label><button type="button" class="ghost" id="showNewProject" aria-expanded="false" aria-controls="newProjectFields">＋ Новый проект</button><button type="button" class="ghost" id="renameTaskProject">Переименовать проект</button><div id="newProjectFields" hidden><label>Название проекта<input name="projectTitle" maxlength="60" placeholder="Например, Учебные материалы"></label><button type="button" class="secondary" id="saveNewProject">Создать проект</button></div></div><label>Длительность, мин<input name="duration" type="number" min="5" max="${fromSlot?Math.min(540,w.end-w.start):540}" step="5" value="${t?.duration??(fromSlot?Math.min(30,Math.floor((w.end-w.start)/5)*5):30)}" required></label><label>Повторение<select name="repeatKind">${Object.entries(taskRepeatLabels).map(([v,n])=>`<option value="${v}" ${(t?.repeat?.kind??'once')===v?'selected':''}>${n}</option>`).join('')}</select></label>
  <label data-task-repeat-count hidden>Количество появлений<input name="repeatCount" type="number" min="1" max="999" step="1" inputmode="numeric" placeholder="Без ограничения" value="${esc(t?.repeat?.count)}" aria-describedby="taskRepeatCountHint" disabled><small id="taskRepeatCountHint" class="formNote">Первая дата считается. Оставь пустым для повторения без ограничения.</small></label>
  <label data-task-due>Дедлайн (необязательно)<input name="due" type="date" value="${esc(t?.due??target)}"></label>
  <div class="pair" data-task-planning><label><span data-first-date>Дата в плане</span><input name="planDate" type="date" value="${esc(target||date)}" ${fromSlot?'readonly':''}></label><label>${fromSlot?'Начало в окне':'Начало (необязательно)'}<input name="planStart" type="time" value="${fromSlot?time(w.start):t?.plan?time(t.plan.start):''}" ${fromSlot?`required min="${time(w.start)}" max="${time(w.end-5)}"`:''}></label></div>
  <label data-next-repeat hidden>Следующая дата повторения<input name="repeatNext" type="date" value="${esc(t?.repeat?.next)}"></label>
  <p class="formNote" data-task-planning-note>Без времени повтор виден в календаре на весь день.</p>${comboField(t)}`;

 }else if(kind==='sendTask'){
  const t=findTask(arg);if(!t||t.assigned||!recipient())return;
  $('#modalTitle').textContent='Отправить задачу '+recipient()+'?';sub='Отправить '+recipient();
  fields=`<p><strong>${esc(t.title)}</strong><br>${esc(t.project)} · ${mins(t.duration)} · ${esc(deadline(t))}</p><p class="formNote">У получателя появится копия. Твой экземпляр и его время в календаре не изменятся.</p>`;
 }else if(kind==='deleteTask'){
  const t=findTask(arg);if(!t)return;
  $('#modalTitle').textContent=t.repeat?'Удалить всю серию?':'Удалить задачу?';sub=t.repeat?'Удалить серию':'Удалить задачу';fields=`<p>«${esc(t.title)}» исчезнет из календаря и списка задач.${t.repeat?' Это удалит все её повторы.':''}</p>`;
 }else if(kind==='slot'){
  const ready=personalReady, available=ready&&unplanned().some(t=>t.duration<=w.end-w.start);
  $('#modalTitle').textContent='Свободное окно '+time(w.start)+'–'+time(w.end);
  fields=`<p class="formNote">${esc(long(date))} · ${mins(w.end-w.start)}</p><div class="slot-choices">
  <button type="button" class="slot-kind kind-task" data-slot-kind="new" ${ready?'':'disabled'}><strong>Задача</strong><small>Создать и занять время в календаре</small></button>
  ${available?`<button type="button" class="slot-kind kind-task" data-slot-kind="slotTask"><strong>Из списка задач</strong><small>Выбрать задачу, которая помещается в окно</small></button>`:''}
  <button type="button" class="slot-kind kind-reminder" data-slot-kind="slotReminder"><strong>Дело</strong><small>Напомнить, не занимая время в календаре</small></button>
  <button type="button" class="slot-kind kind-purchase" data-slot-kind="slotPurchase"><strong>Покупки</strong><small>Выбрать из списка или добавить покупку</small></button></div>`;
 }else if(kind==='slotReminder'){
  $('#modalTitle').textContent='Добавить дело';sub='Добавить в план';
  const saved=reminderItems.filter(r=>!r.day).map(r=>`<option value="${esc(r.id)}">${esc(r.title)}</option>`).join('');
  fields=`<p class="formNote">${esc(long(date))} · ${time(w.start)} МСК. Без длительности.</p>
  ${saved?`<label>Из списка дел<select name="slotSavedReminder"><option value="">Новое дело</option>${saved}</select></label>`:''}
  <label>О чём напомнить<input name="slotReminderTitle" maxlength="140" placeholder="Например, позвонить в деканат"></label>`;
 }else if(kind==='slotPurchase'){
  $('#modalTitle').textContent='Запланировать покупки';sub='Добавить в план';
  const pending=schedule.purchases().filter(p=>!p.done);
  fields=`<p class="formNote">${esc(long(date))} · ${time(w.start)} МСК. Без длительности.</p>
  ${pending.length?`<fieldset class="slot-shopping"><legend>Что нужно купить</legend>${pending.map(p=>`<label><input type="checkbox" name="slotPurchaseId" value="${esc(p.id)}"><span>${esc(p.title)}${p.plan?` <small> · в плане: ${esc(short(p.plan.date))}, ${time(p.plan.start)}</small>`:''}</span></label>`).join('')}</fieldset>`:''}
  <label>Новая покупка<input name="slotPurchaseTitle" maxlength="120" placeholder="Например, Продукты"></label><label>Пункты нового списка (по одному на строку)<textarea name="slotPurchaseItems" rows="3" maxlength="2050"></textarea></label>`;
 }else if(kind==='slotTask'){
  $('#modalTitle').textContent='Окно '+time(w.start)+'–'+time(w.end);sub='Поставить в план';
  fields=`<label>Задача<select name="id" required>${unplanned().filter(t=>t.duration<=w.end-w.start).map(t=>`<option value="${esc(t.id)}">${esc(t.title)} · ${mins(t.duration)}</option>`).join('')}</select></label><label>Начало<input type="time" name="start" value="${time(w.start)}" min="${time(w.start)}" max="${time(w.end-5)}" step="60" required></label>`;
 }else{
  const t=findTask(arg);if(!t)return;
  $('#modalTitle').textContent='Запланировать задачу';sub='Поставить в план';
  const w=free().find(x=>x.end-x.start>=t.duration);
  fields=`<p style="margin:0"><strong>${esc(t.title)}</strong><br>${mins(t.duration)} · ${esc(long(date))}</p><label>Начало<input type="time" name="start" value="${w?time(w.start):''}" min="${time(windowStart)}" max="${time(windowEnd-t.duration)}" step="60" required></label>${w?'':'<p class="empty">Сегодня нет обычного окна нужной длины.</p>'}${comboField(t)}`;
 }
 if(kind!=='slot'&&(fromSlot||kind.startsWith('slot')))fields+=`<button type="button" class="ghost" data-slot-back>← Что добавить</button>`;
 $('#dialog').toggleAttribute('data-task-editor',['new','editTask','sendTask','deleteTask','slotTask','slotReminder'].includes(kind)||(!kind.startsWith('slot')&&Boolean(findTask(arg))));
 $('#fields').innerHTML=fields;$('#submit').textContent=sub;$('#submit').hidden=kind==='slot';updateTaskFields();updateCombo();if(!$('#dialog').open)$('#dialog').showModal();$('#fields input:not([type=checkbox]),#fields select,#fields [data-slot-kind]:not([disabled])')?.focus();
}
$('#fields').addEventListener('click',e=>{
 if(e.target.closest('[data-slot-back]')&&mode.day===date){open('slot',mode.slotStart??mode.arg);return;}
 const b=e.target.closest('[data-slot-kind]');if(!b||b.disabled||mode.kind!=='slot'||mode.day!==date)return;
 if(b.dataset.slotKind==='new')open('new',date,mode.arg);
 else open(b.dataset.slotKind,mode.arg);
});
$('#fields').addEventListener('change',e=>{
 if(e.target.name==='slotSavedReminder'){
  const field=$('#fields input[name=slotReminderTitle]'), item=reminderItems.find(x=>x.id===e.target.value);
  field.disabled=Boolean(item);field.value=item?.title??'';
 }
});
function close(){if(!formBusy)$('#dialog').close()}
$('#dialog').addEventListener('cancel',e=>{if(formBusy)e.preventDefault()});
function updateTaskFields(){
 const f=$('#form'),repeat=f.elements.namedItem('repeatKind');if(!repeat)return;
 const recurring=repeat.value!=='once',send=f.elements.namedItem('recipient')?.value==='other';
 const count=f.elements.namedItem('repeatCount'),limited=recurring&&repeat.value!=='custom';
 count.disabled=!limited;count.closest('label').hidden=!limited;
 const showDate=recurring||(!send&&(mode.kind==='editTask'||!!mode.arg));
 const p=f.querySelector('[data-task-planning]'),d=f.elements.namedItem('planDate'),start=f.elements.namedItem('planStart');
 p.hidden=!showDate;
 d.disabled=!showDate;d.required=recurring;
 start.parentElement.hidden=send;start.disabled=!showDate||send;
 const duration=Number(f.elements.namedItem('duration').value);
 const bound=mode.slotStart!==null?slotAt(mode.slotStart):null;
 start.min=time(bound?.start??windowStart);start.max=time((bound?.end??windowEnd)-(Number.isInteger(duration)&&duration>=5&&duration<=540?duration:5));
 f.querySelector('[data-first-date]').textContent=recurring?'Первая дата':'Дата в плане';
 const single=f.querySelector('[data-task-due]');single.hidden=recurring;f.elements.namedItem('due').disabled=recurring;
 const next=f.querySelector('[data-next-repeat]'),nextDate=f.elements.namedItem('repeatNext');
 next.hidden=repeat.value!=='custom';nextDate.disabled=next.hidden;nextDate.required=!next.hidden;
 const note=f.querySelector('[data-task-planning-note]');note.hidden=!recurring||send;
}
$('#fields').addEventListener('change',e=>{
 if(e.target.name==='pairPick'||e.target.name==='creditPick'){
  const option=e.target.selectedOptions[0],when=$('#form').elements.namedItem('planStart')??$('#form').elements.namedItem('start');
  if(option?.dataset.start&&when){when.value=option.dataset.start;
   const other=$('#form').elements.namedItem(e.target.name==='pairPick'?'creditPick':'pairPick');
   if(other?.selectedOptions[0]?.dataset.start!==when.value&&other)other.value='';
  }
  return;
 }
 if(e.target.name==='combineLesson'||e.target.name==='combineCredits'){updateCombo();return;}
 if(e.target.name==='repeatKind'){updateTaskFields();updateCombo();return;}
 if(e.target.name!=='recipient')return;
 const sending=e.target.value==='other';
 $('#submit').textContent=sending?'Отправить '+recipient():(mode.arg?'Добавить задачу':'Добавить во входящие');
 updateTaskFields();updateCombo();
});
$('#fields').addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(button?.id==='showNewProject'){
  const group=$('#newProjectFields');group.hidden=!group.hidden;
  button.setAttribute('aria-expanded',String(!group.hidden));
  if(!group.hidden)group.querySelector('input').focus();else group.querySelector('input').value='';
 }
 if(button?.id==='saveNewProject')createProject();
 if(button?.id==='renameTaskProject')openProjectRename($('select[name=project]').value);
});
$('#fields').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.name==='projectTitle'&&!e.isComposing){e.preventDefault();createProject();}});
async function createProject(){
 if(formBusy||mode.scope!==scope||mode.marker!==marker||!personalReady)return;
 const input=$('#newProjectFields input'), select=$('select[name="project"]');
 const project=input.value.normalize('NFC').trim().replace(/\s+/gu,' '), folded=projectFold(project);
 $('#formError').textContent='';
 if(!project||project.length>60||folded===projectFold(noProject)){$('#formError').textContent='Введи название проекта до 60 символов.';input.focus();return;}
 const owner=scope, reset=marker;
 const button=$('#saveNewProject');button.disabled=true;
 try{
  await withTaskForm(async()=>{
   let existing=projectChoices().find(p=>projectFold(p)===projectFold(displayProject(project)));
   if(!existing){
    const fresh=await taskRequest('PATCH',{project},owner.slice(-64),reset);
    if(scope!==owner||marker!==reset)throw Error('Аккаунт изменился. Открой задачу заново.');
    ++projectsEpoch;acceptProjects(fresh);
    existing=savedProjects.find(p=>projectFold(p)===folded);
    if(!existing)throw Error('Не удалось создать проект.');
   }
   const previous=select.value;
   select.innerHTML=optionsForProject(previous);
   select.value=existing;input.value='';$('#newProjectFields').hidden=true;
   $('#showNewProject').setAttribute('aria-expanded','false');
   select.focus();
  });
 }finally{button.disabled=false;}
}
$('#fields').addEventListener('input',e=>{if(e.target.name==='duration')updateTaskFields();if(['title','duration','planDate'].includes(e.target.name))updateCombo();});
async function withTaskForm(action){
 formBusy=true;$('#submit').disabled=true;$('#cancel').disabled=true;$('#close').disabled=true;
 try{await action();}
 catch(e){$('#formError').textContent=e.message;}
 finally{formBusy=false;$('#submit').disabled=false;$('#cancel').disabled=false;$('#close').disabled=false;}
}
const entry=$('#calendarEntry');
function visibleTasks(){return schedule.isShared()?[]:allTasks();}
const entryAction=(label,kind)=>`<button type="button" class="ghost" data-entry-action="${kind}">${label}</button>`;
let entryContext;
const entryEvents=day=>[...calendarEvents(day,visibleTasks(),schedule.rows(day)),...planMarkers(day)];
const reminderRemoveButton=(id,day,instanceDay=day)=>`<button type="button" class="ghost" data-remove-reminder="${esc(id)}" data-plan-day="${day}" data-instance-day="${instanceDay}">Убрать из этого дня</button>`;
function showEntry(day,target=null){
 if(!schedule.canWrite())return;
 entryContext={day,target};const list=entryEvents(day);
 $('#calendarEntryTitle').textContent=target?.title??fullDay(day);
 if(!target)$('#calendarEntryBody').innerHTML=`<p class="formNote">Выбери, что добавить или изменить.</p><div class="entry-actions">${entryAction('＋ Добавить пару','newLesson')}${schedule.isShared()?'':entryAction('＋ Добавить задачу','newTask')+(atlasWeb()?entryAction('＋ Добавить дело','atlasReminder')+entryAction('＋ Добавить покупку','atlasPurchase')+entryAction('＋ Новая записка','atlasNote')+entryAction('＋ Новый контакт','atlasContact'):'')}</div>`+
  (list.length?`<ul class="entry-events">${list.map((x,i)=>`<li><button type="button" class="secondary" data-entry-index="${i}"><strong>${esc(x.title)}</strong><small>${x.type==='deadline'?'Дедлайн':x.start==null?'Без времени':x.end==null?time(x.start):time(x.start)+'–'+time(x.end)}</small></button></li>`).join('')}</ul>`:'');
 else if(target.type==='lesson')$('#calendarEntryBody').innerHTML=`<p class="formNote">${esc(fullDay(day))} · ${time(target.start)}–${time(target.end)}${target.detail?' · '+esc(target.detail):''}</p><div class="entry-actions">${entryAction('Изменить эту пару','move')}${entryAction('Удалить эту пару','cancel')}${target.repeat!=='once'?entryAction('Изменить всю серию','edit'):''}</div>`;
 else if(target.type==='reminder')$('#calendarEntryBody').innerHTML=`<p class="formNote">${esc(fullDay(day))}</p><div class="entry-actions">${entryAction('Убрать из этого дня','removeReminderDay')}${entryAction('Изменить дело','editReminder')}</div>`;
 else if(target.type==='purchase')$('#calendarEntryBody').innerHTML=`<div class="entry-actions">${entryAction('Перейти к покупкам','openPurchase')}</div>`;
 else $('#calendarEntryBody').innerHTML=`<p class="formNote">${esc(fullDay(day))}${target.type==='deadline'?' · Дедлайн':''}${sender(target)?' · '+sender(target):''}</p><div class="entry-actions">${target.repeat?entryAction(target.done?'Вернуть повтор':'Выполнить этот повтор','toggleOccurrence'):''}${entryAction(target.repeat?'Изменить серию':'Изменить задачу','editTask')}${entryAction('Убрать из этого дня','removeTaskDay')}${recipient()&&!findTask(target.id)?.assigned?entryAction('Отправить '+recipient(),'sendTask'):''}</div>`;
 if(!entry.open)entry.showModal();
}
$('#calendarEntryClose').onclick=()=>entry.close();
$('#calendarEntryBody').onclick=async e=>{
 const b=e.target.closest('button');if(!b||!entryContext)return;
 const {day,target}=entryContext;
 if('entryIndex'in b.dataset){const x=entryEvents(day)[Number(b.dataset.entryIndex)];if(x)showEntry(day,x);return;}
 const kind=b.dataset.entryAction;if(!kind)return;entry.close();
 if(kind==='newLesson')schedule.newLesson(day);
 else if(kind==='newTask')open('new',day);
 else if(kind==='atlasReminder'&&atlasWeb()&&!schedule.isShared()){openReminders();if($('#reminderDialog').open)$('#reminderForm input[name=reminderTitle]').focus();}
 else if(kind==='atlasPurchase'&&atlasWeb()&&!schedule.isShared()){openPurchaseSection();$('#purchaseTitle').focus();$('#purchaseTitle').scrollIntoView({block:'center'});}
 else if(kind==='atlasNote'&&atlasWeb()&&!schedule.isShared()){$('#topNotes').click();if(!$('#addNote').disabled)$('#addNote').click();}
 else if(kind==='atlasContact'&&atlasWeb()&&!schedule.isShared())openNewContact(null);
 else if(target?.type==='lesson')schedule.editLesson(day,target.id,target.original,kind);
 else if(target&&kind==='removeReminderDay')await removeReminderDay(target.id,day,target.instanceDay);
 else if(target&&kind==='editReminder')editReminder(target.id);
 else if(target&&kind==='openPurchase')openPurchaseSection();
 else if(target&&['toggleOccurrence','removeTaskDay'].includes(kind)){const t=findTask(target.id);if(t)await mutateDay(t,day,kind==='removeTaskDay'?'remove':'toggle',target.instanceDay);}
 else if(target)open(kind,target.id);
};
function openPurchaseSection(){
 const native=$('#shtab-nav [data-tab=purchases]');if(native)native.click();else $('#topBuy').click();
}
function editReminder(id){const item=reminderItems.find(r=>r.id===id);if(!schedule.isShared()&&item){openReminders();fillReminder(item);}}
function openEvent(el){
 const {eventDay:day,eventType,eventId,eventOriginal}=el.dataset;
 if(eventType==='reminder'&&el.hasAttribute('data-direct-edit')){editReminder(eventId);return;}
 if(eventType==='purchase'){if(!schedule.isShared())openPurchaseSection();return;}
 const item=entryEvents(day).find(e=>e.id===eventId&&e.type===eventType&&(eventType==='lesson'?e.original===eventOriginal:!eventOriginal||e.instanceDay===eventOriginal));
 if(item)showEntry(day,item);
}
const stepOverview=n=>setDate(calendarView==='triad'?shift(date,n*3):navDate(calendarView==='month'?monthAnchor:date,calendarView,n));
$('#periodPrev').addEventListener('click',()=>stepOverview(-1));
$('#periodNext').addEventListener('click',()=>stepOverview(1));
$('#periodToday').addEventListener('click',()=>setDate(uiToday));
// Mobile date gestures leave ordinary taps, vertical scrolling and pinch zoom alone.
function bindDateSwipe(region,step,plan=false){
 let start=null;
 const mobile=()=>document.documentElement.classList.contains('shtab-mobile');
 region.addEventListener('touchstart',e=>{
  start=null;
  if(plan)releasePlanEdge(true);
  if(!mobile()||e.touches.length!==1||e.target.closest('input,select,textarea,[contenteditable]'))return;
  const t=e.changedTouches[0];
  start={id:t.identifier,x:t.clientX,y:t.clientY};
 },{passive:true});
 if(plan)region.addEventListener('touchmove',e=>{
  if(!start||e.touches.length!==1){start=null;releasePlanEdge(false);return;}
  const t=e.touches[0];
  const dx=t.clientX-start.x,dy=t.clientY-start.y;
  if(t.identifier===start.id&&Math.abs(dx)>12&&Math.abs(dx)>1.5*Math.abs(dy))liftPlanEdge(dx,t.clientY);
  else releasePlanEdge(false);
 },{passive:true});
 region.addEventListener('touchcancel',()=>{start=null;if(plan)releasePlanEdge(false);},{passive:true});
 region.addEventListener('touchend',e=>{
  const from=start;start=null;
  if(!from||e.touches.length!==0){if(plan)releasePlanEdge(false);return;}
  const t=Array.from(e.changedTouches).find(t=>t.identifier===from.id);
  if(!t){if(plan)releasePlanEdge(false);return;}
  const dx=t.clientX-from.x,dy=t.clientY-from.y;
  const accepted=Math.abs(dx)>=55&&Math.abs(dx)>=Math.abs(dy)*1.5;
  if(plan)releasePlanEdge(accepted);
  if(!accepted)return;
  if(e.cancelable)e.preventDefault();
  step(dx<0?1:-1);
 },{passive:false});
}
// The selected date renders synchronously. This decorative fold never covers controls
// or owns input; it is removed before another date can animate.
// Only the paper pane participates; the dates, clock and controls stay live.
function cancelPlanFlip(){
 const flip=activePlanFlip;
 if(!flip)return;
 activePlanFlip=null;
 document.documentElement.removeAttribute('data-plan-paper-flip');
 if(flip.transition)flip.transition.skipTransition();
}
function turnPlanDay(next){
 const prior=date, towards=next>prior?1:-1;
 if(next===prior)return;
 stopPlanReverseFallback();
 if(activePlanFlip){
  // If two gestures arrive in the same frame the second still advances one day.
  const pending=activePlanFlip;
  const target=pending.committed?next:shift(pending.next,towards);
  cancelPlanFlip();
  return turnPlanDay(target);
 }
 const root=document.documentElement;
 const sheet=$('#timeline').closest('section');
 if(!root.classList.contains('shtab-mobile')||root.dataset.shtabTab!=='today'||
    $('#dayPlan').hidden||!sheet||matchMedia('(prefers-reduced-motion: reduce)').matches){
  setDate(next);return;
 }
 if(typeof document.startViewTransition!=='function'||!CSS.supports('view-transition-name','shtab-day-paper')){
  turnPlanDayFallback(next);return;
 }
 const rect=sheet.getBoundingClientRect();
 // An out-of-view paper should not block day navigation. Long visible days still flip.
 if(rect.bottom<8||rect.top>=window.innerHeight){
  turnPlanDayFallback(next);return;
 }
 const flip={next,committed:false,applying:false,transition:null};
 root.dataset.planPaperFlip=towards>0?'next':'prev';
 activePlanFlip=flip;
 const commit=()=>{
  if(activePlanFlip!==flip||flip.committed)return;
  flip.committed=true;flip.applying=true;
  try{setDate(next);}finally{flip.applying=false;}
 };
 try{
  flip.transition=document.startViewTransition(commit);
 }catch{
  cancelPlanFlip();
  turnPlanDayFallback(next);return;
 }
 flip.transition.ready.catch(()=>{
  if(activePlanFlip!==flip)return;
  // Some WebViews can accept a transition and then skip the snapshots.
  commit();
  activePlanFlip=null;root.removeAttribute('data-plan-paper-flip');
  playPlanPaperSweep(towards);
 });
 const finish=()=>{
  if(activePlanFlip!==flip)return;
  commit();activePlanFlip=null;root.removeAttribute('data-plan-paper-flip');
 };
 flip.transition.finished.then(finish,finish);
}

function turnPlanDayFallback(next){
 const prior=date;
 setDate(next);
 if(prior!==date)playPlanPaperSweep(next>prior?1:-1);
}
var planReverseFallback=null;
function stopPlanReverseFallback(){
 if(!planReverseFallback)return;
 planReverseFallback.cancel();planReverseFallback=null;
}
function playPlanPaperSweep(towards){
 const timeline=$('#timeline');
 timeline.querySelector(':scope > .plan-page-turn')?.remove();
 if(!document.documentElement.classList.contains('shtab-mobile')||
    $('#dayPlan').hidden||document.documentElement.dataset.shtabTab!=='today'||
    matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const rect=timeline.getBoundingClientRect();
 const top=Math.max(0,8-rect.top);
 const visibleHeight=Math.min(rect.bottom,window.innerHeight)-Math.max(rect.top,0);
 if(!rect.width||visibleHeight<37)return;
 if(towards<0){
  // If the WebView cannot capture snapshots, reveal the actual incoming
  // entries from the binding instead of moving a mirrored corner.
  if(typeof timeline.animate!=='function')return;
  const animation=timeline.animate([
   {clipPath:'inset(0 100% 0 0)',filter:'brightness(.86)'},
   {clipPath:'inset(0 0 0 0)',filter:'brightness(1)'}
  ],{duration:360,easing:'cubic-bezier(.27,.75,.32,1)'});
  planReverseFallback=animation;
  animation.onfinish=()=>{if(planReverseFallback===animation)planReverseFallback=null;};
  return;
 }
 const fold=document.createElement('span');
 fold.className='plan-page-turn';
 fold.dataset.direction=towards>0?'next':'prev';
 fold.setAttribute('aria-hidden','true');
 fold.style.setProperty('--fold-top',top+'px');
 fold.style.setProperty('--fold-height',Math.min(480,visibleHeight-9)+'px');
 fold.innerHTML='<i class="plan-page-curl"></i><i class="plan-page-glint"></i>';
 timeline.append(fold);
 fold.querySelector('.plan-page-curl').addEventListener('animationend',()=>fold.remove(),{once:true});
 setTimeout(()=>fold.remove(),540);
}

const planSwipePaper=$('#timeline');
const canAnimatePlan=()=>document.documentElement.dataset.shtabTab==='today'&&
 !$('#dayPlan').hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function liftPlanEdge(dx,y){
 if(!canAnimatePlan()||activePlanFlip)return;
 let curl=planSwipePaper.querySelector(':scope > .plan-swipe-curl');
 if(curl?.classList.contains('returning')){curl.remove();curl=null;}
 if(!curl){
  const r=planSwipePaper.getBoundingClientRect();
  const top=Math.max(2,4-r.top), height=Math.min(r.bottom,innerHeight)-Math.max(4,r.top);
  if(!r.width||height<30)return;
  curl=document.createElement('span');
  curl.className='plan-swipe-curl';curl.setAttribute('aria-hidden','true');
  curl.style.setProperty('--swipe-y',top+'px');
  curl.style.setProperty('--swipe-height',Math.max(28,height-4)+'px');
  // Use a viewport-sized piece of the paper, not the height of the entire day.
  curl.style.setProperty('--swipe-grab',Math.round(Math.max(8,Math.min(92,(y-Math.max(r.top,4))/height*100)))+'%');
  planSwipePaper.append(curl);
 }
 curl.dataset.direction=dx<0?'next':'prev';
 curl.style.setProperty('--swipe-width',Math.round(Math.min(innerWidth*.30,Math.abs(dx)*.56))+'px');
}
function releasePlanEdge(accepted){
 const curl=planSwipePaper.querySelector(':scope > .plan-swipe-curl');
 if(!curl)return;
 if(accepted){curl.remove();return;}
 curl.classList.add('returning');
 curl.style.setProperty('--swipe-width','0px');
 setTimeout(()=>curl.remove(),170);
}

bindDateSwipe($('#dayPlan'),n=>turnPlanDay(shift(date,n)),true);
bindDateSwipe($('#overview'),stepOverview);

$('#calendarManage').onclick=()=>{$('#calendar').open=true;$('#calendar').scrollIntoView({block:'start'});$('#calendarLabel').focus({preventScroll:true});};
const dragBoard=$('#overviewBody'), triMoveDialog=$('#triMoveDialog'), triMoveForm=$('#triMoveForm');
let boardDrag=null, boardMove=null, boardMoveBusy=false, dragControl=false;
function boardMoveSource(card){
 if(!card||calendarView!=='triad'||!desktopBoard()||schedule.isShared()||!schedule.canWrite())return null;
 const {moveKind:kind,moveId:id,moveFrom:from,moveInstance:instance}=card.dataset;
 const item=kind==='reminder'?reminderItems.find(x=>x.id===id):findTask(id);
 return item&&{kind,id,from,instance,scope,marker,revision:item.revision,title:item.title};
}
function allowedBoardDate(source,to){
 return Boolean(source&&boardMoveDateAllowed(source.from,to));
}
function clearBoardDrag(){
 boardDrag=null;
 dragBoard.querySelectorAll('.tri-drag-origin,.tri-drop-active,.tri-drop-ready').forEach(el=>el.classList.remove('tri-drag-origin','tri-drop-active','tri-drop-ready'));
}
function boardDropTarget(e){
 const el=e.target.closest('[data-drop-day]');
 return el&&allowedBoardDate(boardDrag,el.dataset.dropDay)?el:null;
}
dragBoard.addEventListener('pointerdown',e=>{dragControl=!!e.target.closest('button,a,input');});
dragBoard.addEventListener('dragstart',e=>{
 const card=e.target.closest('[data-move-kind]');
 // Controls remain clickable; the card itself is the drag handle.
 if(dragControl||e.target.closest('button,a,input')||boardMoveBusy||!e.dataTransfer){e.preventDefault();return;}
 boardDrag=boardMoveSource(card);
 if(!boardDrag){e.preventDefault();return;}
 closePlanMenu();
 e.dataTransfer.effectAllowed='move';
 e.dataTransfer.setData('application/x-shtab-board','move');
 // Wait one frame so the native preview is captured at full opacity.
 const current=boardDrag;
 requestAnimationFrame(()=>{
  if(boardDrag!==current)return;
  card.classList.add('tri-drag-origin');
  dragBoard.querySelectorAll('[data-drop-day]').forEach(el=>el.classList.toggle('tri-drop-ready',allowedBoardDate(current,el.dataset.dropDay)));
 });
});
dragBoard.addEventListener('dragover',e=>{
 if(!boardDrag)return;
 const el=boardDropTarget(e);
 dragBoard.querySelector('.tri-drop-active')?.classList.remove('tri-drop-active');
 if(!el)return;
 e.preventDefault();e.dataTransfer.dropEffect='move';el.classList.add('tri-drop-active');
});
dragBoard.addEventListener('dragleave',e=>{
 const active=dragBoard.querySelector('.tri-drop-active');
 if(active&&!active.contains(e.relatedTarget))active.classList.remove('tri-drop-active');
});
dragBoard.addEventListener('drop',async e=>{
 const el=boardDropTarget(e), source=boardDrag;
 if(source)e.preventDefault();
 clearBoardDrag();
 if(!el||e.dataTransfer.getData('application/x-shtab-board')!=='move')return;
 try{await commitBoardMove(source,el.dataset.dropDay);}
 catch(err){change(err.message);}
});
document.addEventListener('dragend',clearBoardDrag);
window.addEventListener('blur',clearBoardDrag);
async function commitBoardMove(source,to){
 if(boardMoveBusy)throw Error('Предыдущий перенос ещё сохраняется.');
 if(calendarView!=='triad'||!desktopBoard()||schedule.isShared()||!schedule.canWrite()||scope!==source.scope||marker!==source.marker)
  throw Error('Календарь изменился. Открой карточку заново.');
 if(!allowedBoardDate(source,to))throw Error('Из будущего можно перенести на сегодня. В остальных случаях выбери дату позже исходной и не раньше завтра.');
 boardMoveBusy=true;
 try{
  let message='';
  if(source.kind==='reminder'){
   const item=reminderItems.find(x=>x.id===source.id);
   if(!item||item.revision!==source.revision||!reminderInstanceOnDay(item,source.from,source.instance))throw Error('Дело изменилось. Открой карточку заново.');
   if(!await reminderRequest('PATCH',{id:item.id,revision:item.revision,moveDay:source.from,instanceDay:source.instance,to})){
    throw Error(reminderError||'Дела обновляются. Повтори через секунду.');
   }
   message='Дело перенесено на '+short(to)+'.';
  }else{
   const task=findTask(source.id);
   if(!task||task.revision!==source.revision)throw Error('Задача изменилась. Открой карточку заново.');
   const occ=taskOccurrence(task,source.from,source.instance);
   if(!occ||occ.hiddenOnDay)throw Error('Задачи уже нет в этом дне.');
   let start=null;
   if(occ.plan){
    start=availableMoveStart(allTasks(),occ,to,occ.plan.start,schedule.rows(to));
    if(start===null)throw Error('На '+short(to)+' нет свободного окна на '+mins(task.duration)+'. Задача осталась на прежней дате.');
   }
   await saveTask(task,moveTaskToDay(task,source.from,to,start,source.instance));
   message='Задача перенесена на '+short(to)+(start===null?'':', '+time(start)+'–'+time(start+task.duration))+'.';
  }
  if(scope!==source.scope||marker!==source.marker)return;
  if(to<date||to>shift(date,2))setDate(to);
  change(message);
 }finally{boardMoveBusy=false;}
}
$('#triMoveCancel').onclick=()=>{if(!boardMoveBusy)triMoveDialog.close();};
triMoveDialog.addEventListener('cancel',e=>{if(boardMoveBusy)e.preventDefault();});
triMoveForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(!boardMove||boardMoveBusy)return;
 const error=$('#triMoveError'),submit=triMoveForm.querySelector('button[type=submit]');
 error.textContent='';submit.disabled=true;
 try{await commitBoardMove(boardMove,triMoveForm.elements.newDay.value);triMoveDialog.close();}
 catch(err){error.textContent=err.message;}
 finally{submit.disabled=false;}
});
$('#overview').addEventListener('click',e=>{
 const move=e.target.closest('button[data-move-date]');
 if(move){
  boardMove=boardMoveSource(move.closest('[data-move-kind]'));
  if(!boardMove)return;
  closePlanMenu(true);
  const input=triMoveForm.elements.newDay;
  const current=today();
  input.min=boardMove.from>current?current:shift(current,1);
  input.value=input.min;$('#triMoveTitle').textContent=boardMove.title;$('#triMoveError').textContent='';
  triMoveDialog.showModal();return;
 }
 const view=e.target.closest('button[data-view]');
 if(view){if(view.dataset.view==='month'&&calendarView!=='month')monthAnchor=date;if(view.dataset.view==='triad'&&calendarView!=='triad')triMonth=date;calendarView=view.dataset.view;render();return;}
 const nbStep=e.target.closest('button[data-nb-step]');if(nbStep){stepOverview(Number(nbStep.dataset.nbStep));return;}
 const nbFilter=e.target.closest('button[data-nb-filter]');
 if(nbFilter){
  if(scope&&!schedule.isShared()){
   const active=atlasWeb()?!atlasPlanPrefs().openOnly:dayFilterStates.get(scope)!==true;
   if(atlasWeb())atlasPlanSave({openOnly:active});else dayFilterStates.set(scope,active);nbFilter.setAttribute('aria-pressed',String(active));
   $('#nbSchedule').toggleAttribute('data-open-only',active);
   // The next render must reconcile with the updated filter state.
   $('#overviewBody')._lastMarkup=null;
  }
  return;
 }
 if(e.target.closest('[data-atlas-buy]')){openPurchaseSection();return;}
 const atlasFree=e.target.closest('button[data-atlas-free]');
 if(atlasFree){if(scope&&atlasWeb()&&!schedule.isShared()){atlasPlanSave({free:!atlasPlanPrefs().free});render();}return;}
 if(e.target.closest('button[data-nb-today]')){setDate(uiToday);return;}
 const mini=e.target.closest('button[data-tri-day]');if(mini){setDate(mini.dataset.triDay);return;}
 const paging=e.target.closest('button[data-tri-month]');if(paging){triMonth=navDate(triMonth,'month',Number(paging.dataset.triMonth));render();return;}
 if(e.target.closest('[data-tri-expand]')){calendarView='month';setDate(date.slice(0,7)===triMonth.slice(0,7)?date:triMonth);return;}
 const slot=e.target.closest('button[data-tri-slot]');if(slot){if(slot.closest('.plan-actions'))closePlanMenu(true);if(!slot.disabled&&!schedule.isShared()){const {triDate,triSlot}=slot.dataset;setDate(triDate);open('slot',Number(triSlot));}return;}
 const event=e.target.closest('button[data-event-id]');if(event){if(event.closest('.plan-actions'))closePlanMenu(true);openEvent(event);return;}
 const add=e.target.closest('button[data-entry-day]');if(add){if(!add.disabled)showEntry(add.dataset.entryDay);return;}
 const day=e.target.closest('button[data-overview-day]');if(!day)return;
 const chosen=day.dataset.overviewDay;
 if(calendarView==='week'){
  calendarView='day';setDate(chosen);$('#selectedDayHeading')?.focus({preventScroll:true});
 }else setDate(chosen,true);
});
$('#overview').addEventListener('keydown',e=>{
 if(!desktopBoard()||calendarView!=='day'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.matches('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stepOverview(e.key==='ArrowLeft'?-1:1);}
});
$('#overview').addEventListener('dblclick',e=>{
 if(e.target.closest('.nb-sheet button'))return;
 const event=e.target.closest('[data-event-id]');
 if(event){openEvent(event);return;}
 const cell=e.target.closest('[data-overview-day],[data-tri-day]');
 if(cell){showEntry(cell.dataset.overviewDay??cell.dataset.triDay);return;}
 if(e.target.closest('.calendar-detail')&&!e.target.closest('button,a'))showEntry(date);
});
const purchasePoints=p=>p.items??[{title:p.title,done:p.done}];
function purchaseProgress(p){
 const rows=purchasePoints(p);
 return rows.filter(x=>x.done).length+' из '+rows.length+' куплено';
}
function purchaseLink(p){
 return `<button type="button" class="purchase-checklist-link" data-checklist-open="${esc(p.id)}" aria-haspopup="dialog"><span>${esc(p.title)}</span><small>${purchaseProgress(p)} <span aria-hidden="true">›</span></small></button>`;
}
function parsePurchaseLines(raw){
 const rows=String(raw??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(title=>({title,done:false}));
 validatePurchaseDraft(rows,true);
 return rows;
}
function validatePurchaseDraft(rows, allowEmpty=false){
 if((!allowEmpty&&!rows.length)||rows.length>20)throw Error('Добавь от 1 до 20 пунктов.');
 if(rows.some(r=>!r.title||r.title.length>100))throw Error('Укажи название каждого пункта, до 100 символов.');
 if(new TextEncoder().encode(JSON.stringify(rows)).length>3000)throw Error('Сократи названия пунктов.');
}
const checklistDialog=document.createElement('dialog');
checklistDialog.id='purchaseChecklistDialog';
checklistDialog.setAttribute('aria-labelledby','checklistTitle');
checklistDialog.innerHTML=`<div class="checklist-panel"><header><h2 id="checklistTitle">Список покупок</h2><button type="button" class="ghost" data-checklist-act="close" aria-label="Закрыть">×</button></header>
 <p data-checklist-progress aria-live="polite"></p><form><div data-checklist-content></div><div class="checklist-actions"></div></form><p data-checklist-error role="status"></p></div>`;
document.body.append(checklistDialog);
const checklistPart=sel=>checklistDialog.querySelector(sel);
let checklistState=null, checklistSaving=false;
const checklistValid=()=>checklistState&&checklistState.scope===scope&&checklistState.marker===marker&&!schedule.isShared();
function currentChecklist(){return checklistValid()?schedule.purchases().find(p=>p.id===checklistState.id):null;}
function drawChecklist(){
 const p=currentChecklist();
 if(!p){if(checklistDialog.open)checklistDialog.close();return;}
 checklistState.rendered=JSON.stringify(p);
 checklistPart('h2').textContent=p.title;
 checklistPart('[data-checklist-progress]').textContent=purchaseProgress(p);
 const draft=checklistState.draft;
 checklistPart('[data-checklist-content]').innerHTML=draft
 ? `<label class="checklist-name">Название списка<input name="title" maxlength="120" required value="${esc(draft.title)}"></label><ol>${draft.items.map((row,i)=>`<li><input aria-label="Пункт ${i+1}" data-checklist-name="${i}" value="${esc(row.title)}" maxlength="100" required><button type="button" class="ghost" data-checklist-remove="${i}" aria-label="Убрать пункт ${i+1}" ${draft.items.length<2?'disabled':''}>×</button></li>`).join('')}</ol>`
 : `<ol>${purchasePoints(p).map((row,i)=>`<li><label class="checklist-item"><input type="checkbox" data-checklist-tick="${i}" ${row.done?'checked':''}><span>${esc(row.title)}</span></label></li>`).join('')}</ol>`;
 checklistPart('.checklist-actions').innerHTML=draft
 ? `<button type="button" class="ghost" data-checklist-act="add" ${draft.items.length>=20?'disabled':''}>＋ Пункт</button><button type="button" class="ghost" data-checklist-act="cancel">Отмена</button><button type="submit" class="primary">Сохранить</button>`
 : `<button type="button" class="ghost" data-checklist-act="edit">Изменить список</button>`;
}
function openChecklist(id){
 if(schedule.isShared()||!scope||!schedule.purchases().some(p=>p.id===id)||checklistDialog.open)return;
 checklistState={id,scope,marker,draft:null};checklistPart('[data-checklist-error]').textContent='';
 drawChecklist();checklistDialog.showModal();
}
async function saveChecklist(p,patch){
 if(checklistSaving||!checklistValid())return;
 const state=checklistState;
 const error=checklistPart('[data-checklist-error]');
 checklistSaving=true;checklistDialog.setAttribute('aria-busy','true');checklistPart('form').inert=true;
 error.textContent='';
 try{
  // A background fetch may already be in flight when the user taps.
  const limit=Date.now()+2500;
  while(checklistValid()&&!schedule.canWrite()&&Date.now()<limit)await new Promise(r=>setTimeout(r,40));
  if(!checklistValid()||checklistState!==state)return;
  const fresh=currentChecklist();
  if(!fresh||JSON.stringify(purchasePoints(fresh))!==JSON.stringify(purchasePoints(p))||fresh.title!==p.title)throw Error('Список изменился на другом устройстве. Проверь обновлённые пункты.');
  const updated={...fresh,...patch};
  const items=purchasePoints(updated);
  updated.done=items.every(row=>row.done);
  if(!schedule.canWrite()||!await schedule.changePurchases(schedule.purchases().map(x=>x===fresh?updated:x),updated.done?'Список перенесён в «Куплено».':'Список покупок сохранён.')){
   throw Error($('#purchaseStatus').textContent||'Не удалось сохранить список.');
  }
  if(state===checklistState){state.draft=null;drawChecklist();error.textContent=updated.done?'Все пункты куплены. Список в разделе «Куплено».':'';}
 }catch(e){
  if(state===checklistState){
   if(!state.draft)drawChecklist();
   error.textContent=e.message;
   void schedule.read({quiet:true}).then(()=>{if(state===checklistState&&!state.draft&&checklistDialog.open&&!checklistSaving)drawChecklist();});
  }
 }finally{checklistSaving=false;checklistPart('form').inert=false;checklistDialog.removeAttribute('aria-busy');}
}
checklistDialog.addEventListener('cancel',e=>{if(checklistSaving)e.preventDefault();});
checklistDialog.addEventListener('close',()=>{if(!checklistDialog.open)checklistState=null;});
checklistDialog.addEventListener('input',e=>{
 const d=checklistState?.draft;if(!d)return;
 if(e.target.name==='title')d.title=e.target.value;
 if(e.target.matches('[data-checklist-name]'))d.items[Number(e.target.dataset.checklistName)].title=e.target.value;
});
checklistDialog.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||checklistSaving)return;
 const act=b.dataset.checklistAct;
 if(act==='close'){checklistDialog.close();return;}
 const p=currentChecklist();if(!p)return;
 const d=checklistState.draft;
 checklistPart('[data-checklist-error]').textContent='';
 if(act==='edit'){
  checklistState.draft={title:p.title,items:purchasePoints(p).map(x=>({...x})),original:JSON.stringify([p.title,purchasePoints(p)])};
  drawChecklist();checklistPart('[name=title]')?.focus();return;
 }
 if(act==='cancel'){checklistState.draft=null;drawChecklist();return;}
 if(act==='add'&&d&&d.items.length<20){
  d.items.push({title:'',done:false});drawChecklist();checklistPart(`[data-checklist-name="${d.items.length-1}"]`)?.focus();return;
 }
 if(b.dataset.checklistRemove!==undefined&&d&&d.items.length>1){d.items.splice(Number(b.dataset.checklistRemove),1);drawChecklist();}
});
checklistDialog.addEventListener('change',e=>{
 const p=currentChecklist(), i=e.target.dataset.checklistTick;
 if(!p||i===undefined||checklistSaving)return;
 const rows=purchasePoints(p),items=rows.map((row,k)=>k===Number(i)?{...row,done:e.target.checked}:row);
 void saveChecklist(p,{items});
});
checklistDialog.addEventListener('submit',e=>{
 e.preventDefault();
 const p=currentChecklist(),d=checklistState?.draft;if(!p||!d||checklistSaving)return;
 const items=d.items.map(x=>({...x,title:x.title.trim()})),title=d.title.trim();
 const error=checklistPart('[data-checklist-error]');
 if(!title){error.textContent='Укажи название списка.';return;}
 if(d.original!==JSON.stringify([p.title,purchasePoints(p)])){
  error.textContent='Список изменился на другом устройстве. Нажми «Отмена» и открой редактор заново.';return;
 }
 try{validatePurchaseDraft(items);}catch(ex){error.textContent=ex.message;return;}
 void saveChecklist(p,{title,items});
});
// Also works for the dynamically rendered timetable and shopping panel.
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-checklist-open]');
 if(!b)return;
 e.preventDefault();e.stopPropagation();openChecklist(b.dataset.checklistOpen);
},true);

let purchaseForFilter='all', purchaseDeleteId=null, purchaseDeleting=false, purchaseSending=false;
const purchaseDeleteDialog=$('#purchaseDeleteDialog');
function refreshPurchaseList(){
 if(!document.hidden&&!schedule.isShared()&&$('#purchases').open&&!purchaseSending)schedule.read({quiet:true});
}
$('#purchases').addEventListener('toggle',refreshPurchaseList);
window.addEventListener('focus',refreshPurchaseList);
setInterval(refreshPurchaseList,15000);
async function sendPurchaseToOther(id){
 const to=recipient(), area=$('#purchaseStatus');
 if(!to||schedule.isShared()||purchaseSending)return false;
 purchaseSending=true;renderPurchases();area.textContent='Отправляю…';
 try{
  const result=await fetch('/api/purchase-send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
  const data=await result.json();
  if(!result.ok||data.sent!==true)throw Error(data.error||'Подтверждение не получено.');
  refreshTransfers();
  area.textContent=data.alreadySent?'Эта покупка уже отправлена.':'Покупка отправлена '+to+' в список покупок.';
  return true;
 }catch(e){area.textContent='Покупка осталась у тебя. '+(e.message==='Failed to fetch'?'Не удалось связаться с сервером.':e.message)+' Можно повторить отправку из списка.';return false;}
 finally{purchaseSending=false;renderPurchases();}
}
const valleyPurchaseRoot=document.documentElement;
const valleyPurchaseStat=document.createElement('span');
valleyPurchaseStat.id='dayPendingPurchaseStat';
valleyPurchaseStat.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18l-2 11H5L3 9Zm4 0 2-5m8 5-2-5m-6 9v3m6-3v3"/></svg><span><span class="win-stat-label">Покупки (не куплено) </span><b></b></span>';
function syncValleyPurchaseStat(){
 const enabled=(inboxRole==='andrey'||marinaSteam())&&!schedule.isShared()&&schedule.isReady()
  &&valleyPurchaseRoot.classList.contains('shtab-mobile')&&planLook();
 const counts=$('#dayPlan .shtab-plan-counts');
 if(!enabled||!counts){counts?.removeAttribute('data-personal-counter-icons');valleyPurchaseStat.remove();return;}
 counts.setAttribute('data-personal-counter-icons','');
 for(const value of counts.querySelectorAll('b[data-count]')){
  const label=value.previousSibling;
  if(label?.nodeType!==Node.TEXT_NODE)continue;
  const name=document.createElement('span');name.className='win-stat-label';
  label.replaceWith(name);name.append(label);
 }
 if(valleyPurchaseStat.parentNode!==counts)counts.append(valleyPurchaseStat);
 const n=schedule.purchases().filter(x=>!x.done).length;
 const count=valleyPurchaseStat.querySelector('b');
 if(count.textContent!==String(n))count.textContent=String(n);
}
new MutationObserver(syncValleyPurchaseStat).observe(valleyPurchaseRoot,{
 attributes:true,attributeFilter:['class','data-shtab-personal-owner','data-shtab-marina-steam','data-shtab-valley','data-native-plan-counts']
});
function renderPurchases(){
 if(checklistDialog.open&&!checklistSaving&&!checklistState?.draft){
  const p=currentChecklist();if(!p||JSON.stringify(p)!==checklistState.rendered)drawChecklist();
 }
 syncValleyPurchaseStat();
 const items=schedule.purchases(), enabled=schedule.canWrite()&&!purchaseSending;
 const other=recipient(), showFor=!!other&&!schedule.isShared(), forInput=$('#purchaseFor'), filter=$('#purchaseFilter');
 $('#purchaseForWrap').hidden=!showFor;$('#purchaseFilterWrap').hidden=!showFor;
 forInput.disabled=!showFor||!enabled;
 forInput.options[1].textContent=other;filter.options[2].textContent=other;
 updatePurchaseNotice();
 if(!showFor){purchaseForFilter='all';filter.value='all';forInput.value='self';}
 const visible=items.filter(x=>purchaseForFilter==='all'||!!x.forOther===(purchaseForFilter==='other'));
 $('#purchaseSubmit').disabled=!enabled;
 const pending=items.filter(x=>!x.done).length, badge=$('#purchaseBadge');
 const badgeVisible=!schedule.isShared()&&schedule.isReady();
 badge.hidden=!badgeVisible;
 badge.textContent=badgeVisible?String(pending):'';
 $('#topBuyCount').textContent=String(pending);$('#topBuyCount').hidden=!badgeVisible;
 badge.classList.toggle('is-empty',pending===0);
 if(badgeVisible)$('#openPurchases').setAttribute('aria-label',`Покупки: осталось купить ${pending}`);
 else $('#openPurchases').removeAttribute('aria-label');
 $('#purchaseOpenCount').textContent=pending;
 $('#purchaseDoneCount').textContent=visible.filter(x=>x.done).length;
 $('#purchaseOpenCount').closest('button').setAttribute('aria-label','Нужно купить: '+visible.filter(x=>!x.done).length);
 $('#purchaseDoneCount').closest('button').setAttribute('aria-label','Куплено: '+visible.filter(x=>x.done).length);
 const filteredOpen=$('#purchaseFilteredOpen');filteredOpen.textContent=visible.filter(x=>!x.done).length;
 document.querySelectorAll('[data-purchase-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.purchaseView===purchaseView)));
 const markup=visible.filter(x=>x.done===(purchaseView==='done')).map(x=>`<li><strong>${purchaseLink(x)}${x.receivedFrom?'':transferBadge('purchase',x.id)}${x.receivedFrom?`<small class="purchase-plan-label">${x.receivedFrom==='marina'?'От Марины':'От Андрея'}</small>`:''}${x.plan&&!x.done?`<small class="purchase-plan-label">В плане · ${esc(short(x.plan.date))}, ${time(x.plan.start)} МСК</small>`:''}</strong><div class="actions">${x.plan&&!x.done?`<button type="button" class="ghost" data-clear-purchase-plan="${esc(x.id)}" ${enabled?'':'disabled'}>Снять с плана</button>`:''}${showFor?`<select class="purchase-recipient" data-purchase-for="${esc(x.id)}" aria-label="Для кого: ${esc(x.title)}" ${enabled?'':'disabled'}><option value="self" ${x.forOther?'':'selected'}>Себе</option><option value="other" ${x.forOther?'selected':''}>${esc(other)}</option></select>`:''}${showFor&&x.forOther&&!x.done?`<button type="button" class="ghost" data-send-purchase="${esc(x.id)}" ${enabled?'':'disabled'}>Отправить ${esc(other)}</button>`:''}${x.done?`<button type="button" class="ghost" data-purchase-id="${esc(x.id)}" ${enabled?'':'disabled'}>Вернуть в список</button>`:''}<button type="button" class="ghost purchase-delete" data-delete-purchase="${esc(x.id)}" aria-label="Удалить покупку: ${esc(x.title)}" aria-haspopup="dialog" ${enabled?'':'disabled'}>Удалить</button></div></li>`).join('')||
  `<li class="purchase-empty">${schedule.isReady()?(purchaseView==='done'?'Пока нет купленных позиций.':'Нет покупок в этом списке.'):'Список появится после подключения к серверу.'}</li>`;
 $('#purchaseList').innerHTML=markup;
}
$('#openPurchases').addEventListener('click',()=>{$('#purchases').open=true;});
const revealPurchasesFromLink=()=>{if(location.hash==='#purchases')$('#purchases').open=true;};
window.addEventListener('hashchange',revealPurchasesFromLink);
revealPurchasesFromLink();
$('#purchaseForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!schedule.canWrite())return;
 const input=$('#purchaseTitle'),title=input.value.trim();
 if(!title){$('#purchaseStatus').textContent='Введи название покупки.';return;}
 const points=$('#purchaseNewItems'),rawPoints=points.value;
 let items;
 try{items=parsePurchaseLines(rawPoints);}catch(e){$('#purchaseStatus').textContent=e.message;return;}
 const pending=input.value, forOther=!!recipient()&&$('#purchaseFor').value==='other', id=crypto.randomUUID();
 const send=forOther&&$('#purchaseNotify').checked;
 if(await schedule.changePurchases([{id,title,done:false,...(items.length?{items}:{}),...(forOther?{forOther:true}:{})},...schedule.purchases()],'Покупка добавлена.')){
  $('#purchaseNotify').checked=false;
  if(input.value===pending)input.value='';if(points.value===rawPoints){points.value='';points.closest('details').open=false;}purchaseView='open';
  if(purchaseForFilter!=='all'){purchaseForFilter=forOther?'other':'self';$('#purchaseFilter').value=purchaseForFilter;}
  renderPurchases();input.focus();
  if(send)await sendPurchaseToOther(id);
 }
});
function updatePurchaseNotice(){
 const other=recipient(), show=!!other&&!schedule.isShared()&&$('#purchaseFor').value==='other';
 $('#purchaseNotifyWrap').hidden=!show;
 $('#purchaseNotifyLabel').textContent=other?'Отправить '+other+' в список покупок':'';
 if(!show)$('#purchaseNotify').checked=false;
}
$('#purchaseFor').onchange=updatePurchaseNotice;
$('#purchaseFilter').onchange=e=>{purchaseForFilter=e.target.value;renderPurchases();};
$('#purchaseList').addEventListener('change',async e=>{
 const select=e.target.closest('select[data-purchase-for]');
 if(!select||!schedule.canWrite()||!recipient())return;
 const list=schedule.purchases(),item=list.find(x=>x.id===select.dataset.purchaseFor);
 if(!item)return;
 const forOther=select.value==='other';
 if(await schedule.changePurchases(list.map(x=>x===item?{...x,forOther}:x),'Получатель покупки обновлён.'))return;
 if(select.isConnected)select.value=item.forOther?'other':'self';
});
$('#purchaseDeleteCancel').onclick=()=>{if(!purchaseDeleting)purchaseDeleteDialog.close();};
purchaseDeleteDialog.addEventListener('cancel',e=>{if(purchaseDeleting)e.preventDefault();});
purchaseDeleteDialog.addEventListener('close',()=>{purchaseDeleteId=null;});
$('#purchaseDeleteForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(purchaseDeleting||schedule.isShared()||!purchaseDeleteDialog.open||!purchaseDeleteId)return;
 const error=$('#purchaseDeleteError'), confirm=$('#purchaseDeleteConfirm'), cancel=$('#purchaseDeleteCancel');
 if(!schedule.canWrite()){error.textContent='Подожди, пока список обновится, и попробуй снова.';return;}
 const id=purchaseDeleteId,list=schedule.purchases(),next=list.filter(p=>p.id!==id);
 if(next.length===list.length){purchaseDeleteDialog.close();return;}
 purchaseDeleting=true;confirm.disabled=cancel.disabled=true;error.textContent='';
 try{
  if(await schedule.changePurchases(next,'Покупка удалена.')){
   purchaseDeleteDialog.close();
   $('#purchases [data-purchase-view][aria-pressed=true]')?.focus({preventScroll:true});
  }else error.textContent=$('#purchaseStatus').textContent||'Не удалось удалить покупку.';
 }finally{purchaseDeleting=false;confirm.disabled=cancel.disabled=false;}
});
$('#purchases').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.purchaseView){purchaseView=b.dataset.purchaseView;renderPurchases();return;}
 if(b.dataset.sendPurchase){await sendPurchaseToOther(b.dataset.sendPurchase);return;}
 if(b.dataset.deletePurchase){
  if(schedule.isShared()||!schedule.canWrite()||purchaseDeleteDialog.open)return;
  const item=schedule.purchases().find(p=>p.id===b.dataset.deletePurchase);if(!item)return;
  purchaseDeleteId=item.id;
  $('#purchaseDeleteName').textContent=item.title;
  $('#purchaseDeleteDetail').textContent=item.plan&&!item.done?'Покупка исчезнет из списка и плана дня.':'Покупка исчезнет из списка.';
  $('#purchaseDeleteError').textContent='';
  purchaseDeleteDialog.showModal();return;
 }
 if(b.dataset.clearPurchasePlan&&schedule.canWrite()){
  const cleared=schedule.purchases().map(p=>{if(p.id!==b.dataset.clearPurchasePlan)return p;const {plan,...rest}=p;return rest;});
  await schedule.changePurchases(cleared,'Покупка снята с плана.');return;
 }
 if(!b.dataset.purchaseId||!schedule.canWrite())return;
 const list=schedule.purchases(),x=list.find(x=>x.id===b.dataset.purchaseId);if(!x)return;
 await schedule.changePurchases(list.map(p=>p===x?{...p,done:false,...(p.items?{items:p.items.map(i=>({...i,done:false}))}:{})}:p),x.done?'Покупка возвращена в список.':'Покупка отмечена как купленная.');
});
const noticesDialog=$('#noticesDialog'), transfersDialog=$('#transfersDialog');
let transfers=[],transfersRun=0,transfersPending=false,transfersError='',transfersLoaded=false;
function resetTransfers(){++transfersRun;transfers=[];transfersPending=false;transfersLoaded=false;transfersError='';if(transfersDialog.open)transfersDialog.close();}
const receivedBy=()=>inboxRole==='andrey'?'Марина':'Андрей';
const transferLabel=x=>x.status==='done'?(x.kind==='purchase'?'Куплено получателем':'Выполнено получателем'):
 x.status==='removed'?'Удалено у получателя':x.status==='unknown'?'Статус недоступен':
 x.status==='series'?(x.count?`Выполнено повторов: ${x.count} · последний: ${short(x.lastDay)}`:'Повторы пока не отмечены'):'Ожидает выполнения';
function transferBadge(kind,id){
 const x=transfers.find(r=>r.kind===kind&&r.sourceId===id);
 return x?`<small class="transfer-badge ${x.status==='done'?'is-done':''}">${x.status==='done'?'✓ ':''}${esc(transferLabel(x))}</small>`:'';
}
async function refreshTransfers(){
 if(!inboxRole||!scope||transfersPending||schedule.isShared())return;
 const owner=scope, run=++transfersRun;transfersPending=true;
 try{
  const res=await fetch('/api/transfers',{cache:'no-store'}), data=await res.json();
  if(!res.ok||!Array.isArray(data.items))throw Error();
  if(scope!==owner||run!==transfersRun)return;
  const changed=JSON.stringify(transfers)!==JSON.stringify(data.items);
  transfers=data.items;transfersLoaded=true;transfersError='';
  if(changed)render();
 }catch{if(run===transfersRun)transfersError='Не удалось обновить статусы.';}
 finally{if(run===transfersRun){transfersPending=false;renderTransfers();}}
}
function renderTransfers(){
 if(!transfersDialog.open)return;
 $('#transfersStatus').textContent=transfersError||(!transfersLoaded?'Загружаю отправленные карточки…':'');
 const kinds={task:'Задача',deal:'Дело',purchase:'Покупка'};
 const html=transfers.map(x=>`<li class="personal-notice"><div><small>${esc(kinds[x.kind]||'Карточка')} · ${esc(receivedBy())}</small><strong>${esc(x.title)}</strong><small class="transfer-badge ${x.status==='done'?'is-done':''}">${x.status==='done'?'✓ ':''}${esc(transferLabel(x))}</small></div></li>`).join('')||(transfersLoaded?'<li class="empty">Здесь появятся отправленные задачи, дела и покупки.</li>':'');
 const list=$('#transfersList');if(list._markup!==html){list.innerHTML=html;list._markup=html;}
}
$('#openTransfers').onclick=()=>{if(schedule.isShared()||!inboxRole)return;noticesDialog.close();transfersDialog.showModal();renderTransfers();refreshTransfers();};
$('#closeTransfers').onclick=()=>{transfersDialog.close();openNotices();};

let noticeItems=[],noticeBusy=false,noticeEpoch=0,noticeProblem='',noticeLoaded=false;
function resetNotices(){++noticeEpoch;noticeItems=[];noticeBusy=false;noticeProblem='';noticeLoaded=false;}
const unreadNotices=()=>noticeItems.filter(x=>!x.read);
const dueReminders=()=>{
 if(inboxRole==='marina')return [];
 const now=reminderNow();
 return reminderItems.flatMap(r=>{const at=reminderLatest(r,now);return at===null||reminderInstancesOnDay(r,today(new Date(at))).every(d=>r.completed?.includes(d))?[]:[{...r,at,seen:r.repeat?r.seenAt===at:r.seen}];});
};
const unreadReminders=()=>dueReminders().filter(x=>!x.seen);
async function refreshNotices(ids){
 if(!inboxRole||!scope||noticeBusy)return;
 const owner=scope, run=++noticeEpoch;noticeBusy=true;noticeProblem='';renderNotices();
 try{
  const r=await fetch('/api/notices',ids?{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})}:{cache:'no-store'});
  const data=await r.json();if(!r.ok||!Array.isArray(data.items))throw Error('Не удалось обновить уведомления.');
  if(owner===scope&&run===noticeEpoch){noticeItems=data.items;noticeLoaded=true;}
 }catch(e){if(run===noticeEpoch)noticeProblem='Не удалось обновить уведомления.';}
 finally{if(run===noticeEpoch){noticeBusy=false;renderNotices();}}
}
const noticeTime=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function renderNotices(){
 const due=dueReminders(),count=unreadNotices().length+unreadReminders().length;
 for(const id of ['#openNotices','#inlineNotices']){
  const b=$(id), badge=b.querySelector('span');
  b.hidden=!inboxRole||schedule.isShared();
  badge.hidden=!count;
  if(badge.textContent!==String(count))badge.textContent=String(count);
  b.setAttribute('aria-label',count?'Уведомления, непрочитанных: '+count:'Уведомления');
 }
 if(!noticesDialog.open)return;
 $('#readNotices').disabled=noticeBusy||reminderBusy||!count;
 $('#noticesStatus').textContent=noticeProblem||reminderError||(!noticeLoaded?'Загружаю уведомления…':'');
 const html=[...noticeItems,...due.map(r=>({...r,kind:'reminder',created:r.at,read:r.seen}))]
 .sort((a,b)=>b.created-a.created).map(n=>{
  if(n.kind==='reminder')return `<li class="personal-notice ${n.read?'is-read':''}"><div><small>Напоминание · ${esc(n.time?noticeTime.format(n.at):short(today(new Date(n.at))))}</small><strong>${esc(n.title)}</strong></div>${n.read?'':`<button type="button" class="ghost" data-read-reminder="${esc(n.id)}" ${reminderBusy?'disabled':''}>Прочитано</button>`}</li>`;
  if(n.kind==='note')return `<li class="personal-notice ${n.read?'is-read':''}"><div><small>${n.from==='marina'?'Марина отправила':'Андрей отправил'} · ${esc(noticeTime.format(n.created))}</small><strong>Новая записка</strong></div><button type="button" class="secondary" data-open-note-message="${esc(n.id.slice(5))}">Открыть</button></li>`;
  const from=n.from==='marina'?'Марина':'Андрей', verb=n.kind==='purchase'?(n.transferred?(n.from==='marina'?'отправила покупку в твой список':'отправил покупку в твой список'):(n.from==='marina'?'добавила покупку для тебя':'добавил покупку для тебя')):n.kind==='deal'?(n.from==='marina'?'отправила дело':'отправил дело'):(n.from==='marina'?'отправила задачу':'отправил задачу');
  const label=Number.isFinite(n.created)?noticeTime.format(n.created):'';
  return `<li class="personal-notice ${n.read?'is-read':''}"><div><small>${from} ${verb} · ${esc(label)}</small><strong>${esc(n.title)}</strong></div>${n.read?'':`<button type="button" class="ghost" data-read-notice="${esc(n.id)}" ${noticeBusy?'disabled':''}>Прочитано</button>`}</li>`;
 }).join('')||(noticeLoaded?'<li class="empty">Уведомлений пока нет.</li>':'');
 const list=$('#noticesList');if(list._markup!==html){list.innerHTML=html;list._markup=html;}
}
function openNotices(){if(!inboxRole||schedule.isShared()||noticesDialog.open)return;noticesDialog.showModal();renderNotices();reminderRequest();refreshNotices();}
$('#openNotices').onclick=openNotices;
$('#inlineNotices').onclick=openNotices;
$('#closeNotices').onclick=()=>noticesDialog.close();
$('#readNotices').onclick=()=>{
 const notices=unreadNotices(), reminders=unreadReminders();
 if(notices.length)refreshNotices(notices.map(x=>x.id));
 if(reminders.length)readReminders(reminders);
};
$('#noticesList').onclick=e=>{const note=e.target.closest('button[data-open-note-message]');if(note){noticesDialog.close();notes.openExchange(note.dataset.openNoteMessage);return;}const b=e.target.closest('button[data-read-notice]');if(b&&!b.disabled)refreshNotices([b.dataset.readNotice]);const r=e.target.closest('button[data-read-reminder]');if(r&&!r.disabled)readReminders(unreadReminders().filter(x=>x.id===r.dataset.readReminder));};
const todoDialog=$('#todoDialog');
let todoView='open', todoBusy=false;
function todoOccurrence(t){
 if(!t.repeat)return {occ:t,day:null};
 const r=t.repeat, moved=Object.values(t.occurrences??{}).map(x=>x.movedTo).filter(d=>d&&d>=uiToday).sort();
 const candidates=r.kind==='custom'?[r.start,r.next]:Array.from({length:367+Math.min(5000,Object.keys(t.occurrences??{}).length)},(_,i)=>shift(r.start>uiToday?r.start:uiToday,i));
 for(const day of [...new Set([...candidates,...moved])].filter(d=>dateOK(d)&&d>=uiToday).sort()){
  const occ=taskOccurrencesOn(t,day).find(x=>!x.hiddenOnDay);
  if(occ)return {occ,day};
 }
 return {occ:t,day:null};
}
function renderTodos(){
 if(!todoDialog.open)return;
 const rows=allTasks().map(t=>({t,...todoOccurrence(t)}));
 const deadlineDate=({occ,day})=>day||occ.due||occ.plan?.date||'9999-12-31';
 const selected=rows.filter(({occ})=>todoView==='all'||occ.done===(todoView==='done'))
  .sort((a,b)=>deadlineDate(a).localeCompare(deadlineDate(b))||a.t.title.localeCompare(b.t.title,'ru'));
 todoDialog.querySelectorAll('[data-todo-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.todoView===todoView)));
 const add=$('#newTodo');add.disabled=!personalReady||!schedule.isReady();
 const text=!personalReady?taskSyncMessage:todoBusy?'Сохраняю…':inboxError||'';
 const status=$('#todoStatus');
 if(status.textContent!==text&&!status.dataset.error)status.textContent=text;
 const list=$('#todoList');
 const markup=selected.map(({t,occ,day})=>{
  const details=[t.project===noProject?'':t.project,sender(t),day?'Повтор: '+short(day):'',occ.plan?'В плане: '+short(occ.plan.date)+', '+time(occ.plan.start):'',!day&&occ.due?'Срок: '+short(occ.due):'',!day&&!occ.plan&&!occ.due?'Без даты':''].filter(Boolean).join(' · ');
  const disabled=todoBusy||!personalReady||t.repeat&&!day?'disabled':'';
  return `<li class="todo-row${occ.done?' todo-done':''}"><button type="button" class="todo-state" data-todo-toggle="${esc(t.id)}" aria-pressed="${occ.done}" aria-label="${esc((occ.done?'Вернуть: ':'Отметить выполненным: ')+t.title+(day?' ('+short(day)+')':''))}" ${disabled}>${occ.done?'✓':'<span aria-hidden="true">○</span>'}</button><button type="button" class="todo-name" data-todo-edit="${esc(t.id)}" ${todoBusy?'disabled':''}><strong>${esc(t.title)}</strong><small>${esc(details)}</small>${t.assigned?'':transferBadge('task',t.id)}</button><button type="button" class="ghost todo-delete" data-todo-delete="${esc(t.id)}" aria-label="${esc('Удалить из списка: '+t.title)}" ${todoBusy?'disabled':''}>Удалить</button>${noteControl({...t,type:'task'},'list')}</li>`;
 }).join('')||`<li class="empty">${!personalReady?'Загружаю список задач…':todoView==='done'?'Пока нет выполненных задач.':todoView==='open'?'Нет активных задач.':'Список задач пока пуст.'}</li>`;
 if(list._markup!==markup){list.innerHTML=markup;list._markup=markup;}
 notes.targetButtons();
}
function openTodos(){
 if(schedule.isShared()||todoDialog.open)return;
 delete $('#todoStatus').dataset.error;
 todoDialog.showModal();renderTodos();
}
function mountPlanCreateMenu(...launchers){
 if($('#valleyCreateMenu'))return;
 const root=document.documentElement;
 const allowed=()=>(inboxRole==='andrey'||marinaSteam())&&planLook()&&root.dataset.shtabTab==='today'&&!schedule.isShared();
 let opener=null;
 const dialog=document.createElement('dialog');
 dialog.id='valleyCreateMenu';dialog.setAttribute('aria-labelledby','valleyCreateTitle');
 dialog.innerHTML='<header><h2 id="valleyCreateTitle">Что добавить?</h2><button type="button" class="ghost" aria-label="Закрыть">×</button></header><div class="valley-create-choices"></div>';
 const choices=dialog.querySelector('.valley-create-choices');
 for(const [label,icon,action] of [
  ['Задача','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',()=>$('#new').click()],
  ['Дело','<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',()=>{
    openReminders();
    if($('#reminderDialog').open)$('#reminderForm input[name=reminderTitle]').focus({preventScroll:true});
  }],
  ['Покупка','<path d="M3 9h18l-2 11H5L3 9Zm4 0 2-5m8 5-2-5m-6 9v3m6-3v3"/>',()=>{
    window.__shtabMobile?.show('purchases');
    $('#purchaseTitle').focus();$('#purchaseTitle').scrollIntoView({block:'nearest'});
  }],
  ['Контакт','<circle cx="12" cy="8" r="3.2"/><path d="M5 20v-1a7 5 0 0 1 14 0v1"/>',()=>openNewContact(opener)]
 ]){
  const button=document.createElement('button');button.type='button';button.className='ghost';
  button.innerHTML=dayIcon(icon)+'<span>'+label+'</span>';
  button.onclick=()=>{dialog.close();if(allowed())action();};
  choices.append(button);
 }
 dialog.querySelector('header button').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 document.body.append(dialog);
 for(const launcher of launchers.filter(Boolean)){
  launcher.addEventListener('click',e=>{
   if(!allowed())return;
   e.stopImmediatePropagation();
   if(!dialog.open&&!$('#new').disabled&&!document.querySelector('dialog[open]')){
    opener=launcher;dialog.showModal();
   }
  },{capture:true});
 }
}
function mountPersonalDock(nav){
 const root=document.documentElement;
 const planDock=$('#shtab-valley-dock'), addLesson=$('#addLesson'), fab=$('#shtab-fab');
 if(!addLesson||!fab||$('#shtab-valley-calendar-dock'))return;
 const calendarDock=document.createElement('nav');
 calendarDock.id='shtab-valley-calendar-dock';
 calendarDock.setAttribute('aria-label','Быстрые разделы');
 calendarDock.hidden=true;
 const icons={
  sections:'<path fill="currentColor" stroke="none" d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-13 5h1m6 0h1"/>',
  plan:'<path d="M5 4h14v16H5zM8 3v3m8-3v3M5 9h14M8 12h3m-3 4h6"/>',
  notes:'<path d="M7 3h10a3 3 0 0 1 3 3v9l-6 6H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm7 18v-4a2 2 0 0 1 2-2h4M8 9h8m-8 4h4"/>',
  add:'<path d="M12 5v14M5 12h14"/>'
 };
 const inCalendar=()=>root.dataset.shtabTab==='calendar';
 function makeButton(name, icon, click){
  const button=document.createElement('button');button.type='button';
  button.setAttribute('aria-label',name);button.title=name;
  button.innerHTML=dayIcon(icons[icon]);button.addEventListener('click',click);calendarDock.append(button);
  return button;
 }
 const open=makeButton('Разделы','sections',()=>$('#shtab-edge')?.click());
 open.setAttribute('aria-controls',nav.id);open.setAttribute('aria-expanded','false');
 const page=makeButton('Календарь','calendar',()=>window.__shtabMobile?.show(inCalendar()?'today':'calendar'));
 makeButton('Записки','notes',()=>window.__shtabMobile?.show('notes'));
 const add=makeButton('Новая задача','add',()=>{if(inCalendar())addLesson.click();else fab.click();});
 add.className='valley-add';
 (planDock||nav).after(calendarDock);
 const nativeAdd=planDock?.querySelector('button.valley-add');
 mountPlanCreateMenu(nativeAdd,add);
 function sync(){
  const personal=planLook();
  const mode=root.dataset.shtabTab, calendar=inCalendar();
  const useNativeDay=!!planDock&&root.hasAttribute('data-shtab-valley')&&mode==='today';
  const keepDock=personal&&(calendar||mode==='today');
  root.toggleAttribute('data-shtab-unified-dock',personal);
  root.toggleAttribute('data-shtab-dock-area',keepDock);
  calendarDock.hidden=!keepDock||useNativeDay||nav.classList.contains('is-open');
  const label=calendar?'План дня':'Календарь';
  if(page.getAttribute('aria-label')!==label){
   page.setAttribute('aria-label',label);page.title=label;
   page.innerHTML=dayIcon(icons[calendar?'plan':'calendar']);
  }
  const action=calendar?'Добавить пару':personal?'Добавить':'Новая задача';
  if(nativeAdd){
   const nativeAction=personal?'Добавить':'Новая задача';
   if(nativeAdd.getAttribute('aria-label')!==nativeAction){nativeAdd.setAttribute('aria-label',nativeAction);nativeAdd.title=nativeAction;}
  }
  for(const [button,enabled] of [[add,personal&&!calendar],[nativeAdd,personal]]){
   if(!button)continue;
   if(enabled){button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','valleyCreateMenu');}
   else{button.removeAttribute('aria-haspopup');button.removeAttribute('aria-controls');}
  }
  if(add.getAttribute('aria-label')!==action){add.setAttribute('aria-label',action);add.title=action;}
  add.disabled=calendar?(addLesson.disabled||addLesson.hidden):(fab.disabled||fab.hidden);
 }
 const observer=new MutationObserver(sync);
 observer.observe(root,{attributes:true,attributeFilter:['data-shtab-tab','data-shtab-personal-owner','data-shtab-marina-steam','data-shtab-valley']});
 observer.observe(nav,{attributes:true,attributeFilter:['class']});
 observer.observe(addLesson,{attributes:true,attributeFilter:['disabled','hidden']});
 observer.observe(fab,{attributes:true,attributeFilter:['disabled','hidden']});
 sync();
}
function mobileFreeContext(){
 const root=document.documentElement;
 const plan=$('#dayPlan');
 const toggle=plan?.querySelector('.shn-sheet-heading:not([hidden]) .reference-free-toggle:not([hidden])');
 return {
  plan,toggle,
  enabled:!!scope&&!schedule.isShared()&&!plan.hidden&&root.matches('.shtab-mobile:is([data-shtab-personal-owner],[data-shtab-marina-steam])'),
  classic:!root.matches('[data-shtab-valley],[data-shtab-ios],[data-shtab-ubuntu]')
 };
}
function effectiveMobileFree(ctx){
 const chosen=readMobilePlanView(scope).free;
 if(typeof chosen==='boolean')return chosen;
 // Keep the original defaults until the first tap, including empty days.
 return ctx.classic||!$('#timeline > .row:not(.free)');
}
function mountClassicFreeToggle(){
 const ctx=mobileFreeContext();
 if(!ctx.plan)return;
 if(!ctx.enabled){
  if(ctx.plan.hasAttribute('data-mobile-free-choice')){
   ctx.plan.removeAttribute('data-mobile-free-choice');
   ctx.plan.removeAttribute('data-reference-free');
  }
  return;
 }
 const preference=readMobilePlanView(scope).free;
 if(typeof preference==='boolean')ctx.plan.dataset.mobileFreeChoice=preference?'show':'hide';
 else ctx.plan.removeAttribute('data-mobile-free-choice');
 ctx.plan.toggleAttribute('data-reference-free',preference===true&&!ctx.classic);
 if(!ctx.toggle)return;
 const visible=effectiveMobileFree(ctx);
 ctx.toggle.setAttribute('aria-pressed',String(visible));
 ctx.toggle.title=visible?'Скрыть свободные окна':'Показать свободные окна';
}
$('#dayPlan').addEventListener('click',e=>{
 const target=e.target.closest('.reference-free-toggle');
 if(!target)return;
 const ctx=mobileFreeContext();
 if(!ctx.enabled||target!==ctx.toggle)return;
 e.stopImmediatePropagation();
 setMobilePlanView(scope,{free:!effectiveMobileFree(ctx)});
 mountClassicFreeToggle();
}, {capture:true});
new MutationObserver(mountClassicFreeToggle).observe(document.documentElement,{attributes:true,attributeFilter:[
 'class','data-shtab-personal-owner','data-shtab-marina-steam','data-shtab-ios','data-shtab-ubuntu','data-shtab-valley','data-shtab-tab'
]});
// Mobile appearance opt-in, separate from the native owner flag and data permissions.
function mountMarinaSteam(nav){
 let option=$('#marinaSteamToggle');
 const own=inboxRole==='marina'&&!!scope&&marinaSteamRoot.classList.contains('shtab-mobile');
 if(own&&!option){
  option=document.createElement('button');option.id='marinaSteamToggle';option.type='button';
  option.innerHTML='<span class="shtab-icon" aria-hidden="true">'+dayIcon('<circle cx="12" cy="12" r="8"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>')+'</span><span>Светлый стимпанк</span>';
  nav.append(option);
  option.onclick=()=>{
   if(inboxRole!=='marina'||!scope)return;
   const next=!marinaSteam();
   marinaSteamPicks.set(scope,next);
   try{localStorage.setItem(scope+'.mobileMarinaSteam',next?'1':'0');}catch{}
   render();
  };
 }
 if(option)option.hidden=!own;
 if(own&&!marinaSteamPicks.has(scope)){
  let saved=false;
  try{saved=localStorage.getItem(scope+'.mobileMarinaSteam')==='1';}catch{}
  marinaSteamPicks.set(scope,saved);
 }
 const on=own&&marinaSteamPicks.get(scope)===true;
 const was=marinaSteamRoot.hasAttribute('data-shtab-marina-steam');
 if(on){
  if(!was)marinaSteamRoot.setAttribute('data-shtab-marina-steam','');
  if(!marinaSteamRoot.hasAttribute('data-steam'))marinaSteamRoot.setAttribute('data-steam','');
  if(marinaSteamRoot.dataset.shtabTheme!=='light')marinaSteamRoot.dataset.shtabTheme='light';
 }else if(was){
  marinaSteamRoot.removeAttribute('data-shtab-marina-steam');
  if(!marinaSteamRoot.hasAttribute('data-shtab-personal-owner')){
   marinaSteamRoot.removeAttribute('data-steam');
   marinaSteamRoot.dataset.shtabTheme=marinaSteamRoot.dataset.shtabClassic||'light';
  }
 }
 if(option)option.setAttribute('aria-pressed',String(on));
}
new MutationObserver(()=>{
 const nav=$('#shtab-nav');
 if(nav&&inboxRole==='marina')mountMarinaSteam(nav);
}).observe(marinaSteamRoot,{attributes:true,attributeFilter:['data-steam','data-shtab-theme','data-shtab-classic']});
function mountMobileUI(){
 const nav=$('#shtab-nav');
 if(!nav)return;
 mountMarinaSteam(nav);
 mountPersonalDock(nav);
 mountClassicFreeToggle();
 // The native drawer remains the single source of navigation state.
 if(!nav.dataset.valleyDrawer){
  nav.dataset.valleyDrawer='1';
  const label=document.createElement('span');label.className='valley-drawer-label';
  label.setAttribute('aria-hidden','true');label.textContent='Разделы';
  nav.prepend(label);
  const root=document.documentElement;
  let previousOpen=false;
  const sync=()=>{
   const launchers=[...document.querySelectorAll('#shtab-valley-dock button:first-child,#shtab-valley-calendar-dock button:first-child')];
   const nativeDay=root.dataset.shtabTab==='today'&&root.hasAttribute('data-shtab-valley')&&$('#shtab-valley-dock');
   const launcher=launchers.find(x=>x.closest('nav').id===(nativeDay?'shtab-valley-dock':'shtab-valley-calendar-dock'));
   if(!launcher)return;
   const active=root.hasAttribute('data-shtab-dock-area')&&planLook();
   const open=nav.classList.contains('is-open');
   for(const launch of launchers){
    launch.setAttribute('aria-controls',nav.id);
    launch.setAttribute('aria-expanded',String(open));
   }
   if(active&&previousOpen&&!open)requestAnimationFrame(()=>{
    if(nav.classList.contains('is-open')||launcher.closest('[hidden]')||document.querySelector('dialog[open]'))return;
    if(document.activeElement===document.body||nav.contains(document.activeElement))launcher.focus({preventScroll:true});
   });
   previousOpen=open;
  };
  new MutationObserver(sync).observe(nav,{attributes:true,attributeFilter:['class']});
  sync();
 }
 const projects=$('#openProjectsCompact');
 if(projects&&projects.dataset.drawerIcon!=='project-edit'){
  projects.dataset.drawerIcon='project-edit';
  projects.innerHTML='<span class="shtab-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7.5 17H3.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1H9l2 2h9.5a1 1 0 0 1 1 1V9M2.5 8h19"/><path data-project-pencil="" d="M15.2 13.1l3.2-3.2a1.35 1.35 0 0 1 1.9 1.9l-3.2 3.2M12.5 15.8l-3.6 3.6-.9 2.7 2.7-.9 3.6-3.6M17.5 10.8l1.9 1.9"/><path data-project-ruler="" d="m10.7 10.5 10.1 10.1-2.7 2.7L8 13.2zM13.2 13l-1.1 1.1m3.3 1.1-1.1 1.1m3.3 1.1-1.1 1.1" fill="var(--nav,var(--paper,#fff))"/></svg></span><span>Проекты</span>';
 }
 if(projects&&projects.parentElement!==nav)nav.insertBefore(projects,nav.querySelector('[data-tab=purchases]'));
 if(projects){projects.classList.remove('secondary');projects.hidden=schedule.isShared();}
 const stats=$('#stats'), bell=$('#inlineNotices');
 if(stats.parentNode!==bell.parentNode)bell.before(stats);
 let b=$('#mobileTodos');
 if(!b){
  b=document.createElement('button');b.type='button';b.id='mobileTodos';b.setAttribute('aria-haspopup','dialog');
  b.innerHTML='<span class="shtab-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m7.5 9.5 1 1 2-2m-3 7 1 1 2-2m3-5h3m-3 6h3"/></svg></span><span>Задачи</span>';
  b.onclick=openTodos;
  const calendar=nav.querySelector('[data-tab=calendar]');
  if(calendar)calendar.after(b);else nav.append(b);
 }
 let r=$('#mobileReminders');
 if(!r){
  r=document.createElement('button');r.type='button';r.id='mobileReminders';r.setAttribute('aria-haspopup','dialog');
  r.innerHTML='<span class="shtab-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg></span><span>Дела</span>';
  r.onclick=openReminders;b.after(r);
 }
 b.hidden=r.hidden=schedule.isShared();
}
new MutationObserver((changes,observer)=>{
 if($('#shtab-nav')){mountMobileUI();observer.disconnect();}
}).observe(document.body,{childList:true});
$('#topTodos').onclick=openTodos;
$('#openTodos').onclick=openTodos;
$('#closeTodos').onclick=()=>{if(!todoBusy)todoDialog.close();};
todoDialog.addEventListener('cancel',e=>{if(todoBusy)e.preventDefault();});
$('#newTodo').onclick=()=>open('new');
todoDialog.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled||todoBusy||schedule.isShared())return;
 const status=$('#todoStatus');
 delete status.dataset.error;
 if(b.dataset.todoView){todoView=b.dataset.todoView;renderTodos();return;}
 if(b.dataset.todoDelete){open('deleteTask',b.dataset.todoDelete);return;}
 if(b.dataset.todoEdit){open('editTask',b.dataset.todoEdit);return;}
 const id=b.dataset.todoToggle,t=id&&findTask(id);
 if(!t)return;
 const {occ,day}=todoOccurrence(t);
 const next=t.repeat?updateTaskOccurrence(t,occ.instanceDay??day,{done:!occ.done}):{...t,done:!occ.done};
 todoBusy=true;renderTodos();
 try{await saveTask(t,next);status.textContent=occ.done?'Задача возвращена в активные.':'Задача выполнена.';status.dataset.error='state';render();}
 catch(err){status.textContent=err.message;status.dataset.error='state';}
 finally{todoBusy=false;renderTodos();const focus=[...todoDialog.querySelectorAll('[data-todo-toggle]')].find(x=>x.dataset.todoToggle===id);(focus??todoDialog.querySelector('[data-todo-view][aria-pressed=true]'))?.focus({preventScroll:true});}
});
$('#new').addEventListener('click',()=>open('new'));
$('#triCreate').addEventListener('click',()=>showEntry(date));
$('#topPlan').onclick=()=>{calendarView=defaultCalendarView();setDate(uiToday);window.scrollTo(0,0);};
$('#topBuy').onclick=()=>{if(!schedule.isShared())$('#openPurchases').click();};
const reminderDialog=$('#reminderDialog'), reminderForm=$('#reminderForm');
let reminderItems=[],reminderBusy=false,reminderLoaded=false,reminderEpoch=0,reminderOffset=0,reminderEditing=null,reminderRemove=null,reminderError='';
const reminderNow=()=>Date.now()+reminderOffset;
function resetReminders(){
 ++reminderEpoch;reminderItems=[];reminderBusy=false;reminderLoaded=false;reminderOffset=0;reminderEditing=null;reminderRemove=null;reminderError='';
 if(reminderDialog.open)reminderDialog.close();
}
async function reminderRequest(method='GET',fields={}){
 if(!scope||reminderBusy)return false;
 const owner=scope,key=owner.slice(-64),run=++reminderEpoch;
 reminderBusy=true;reminderError='';renderReminders();renderNotices();
 try{
  const res=await fetch('/api/reminders',{method,cache:'no-store',...(method==='GET'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify({key,...fields})})});
  const data=await res.json();
  if(!res.ok||data.key!==key||!Array.isArray(data.items)||!Number.isFinite(data.serverTime))throw Error(data.error||'Не удалось обновить дела.');
  if(owner!==scope||run!==reminderEpoch)return false;
  const changed=JSON.stringify(reminderItems)!==JSON.stringify(data.items);reminderItems=data.items;reminderOffset=data.serverTime-Date.now();reminderLoaded=true;if(changed)render();return true;
 }catch(e){if(run===reminderEpoch)reminderError=e.message;return false;}
 finally{if(run===reminderEpoch){reminderBusy=false;renderReminders();renderNotices();}}
}
async function removeReminderDay(id,day,instanceDay=day){
 if(schedule.isShared())return;
 const item=reminderItems.find(r=>r.id===id);
 if(!item||!reminderInstanceOnDay(item,day,instanceDay))return;
 if(reminderBusy){change('Список дел обновляется. Повтори через секунду.');return;}
 const ok=await reminderRequest('PATCH',{id,revision:item.revision,removeDay:day,instanceDay});
 change(ok?'Дело убрано из этого дня и осталось в списке.':reminderError||'Не удалось убрать дело из этого дня.');
}
async function toggleReminderDay(button){
 if(schedule.isShared()||reminderBusy||!schedule.canWrite())return;
 const {completeReminder:id,planDay:day,instanceDay=day}=button.dataset;
 const item=reminderItems.find(r=>r.id===id);
 if(!item||!reminderInstanceOnDay(item,day,instanceDay))return;
 const area=button.closest('#timeline,#overview'), focused=document.activeElement===button;
 const done=!item.completed?.includes(instanceDay);
 button.disabled=true;
 const ok=await reminderRequest('PATCH',{id,revision:item.revision,completeDay:day,instanceDay,done});
 if(!ok){const problem=reminderError||'Дело не обновилось.';change(problem);reminderRequest();}
 else if(focused)area?.querySelector(`[data-complete-reminder="${CSS.escape(id)}"][data-plan-day="${CSS.escape(day)}"][data-instance-day="${CSS.escape(instanceDay)}"]`)?.focus({preventScroll:true});
 if(button.isConnected)button.disabled=false;
}
const readReminders=items=>{if(items.length)reminderRequest('PATCH',{seen:items.map(({id,at,revision})=>({id,at,revision}))});};
function fillReminder(item=null){
 reminderEditing=item;reminderRemove=null;
 const fields=reminderForm.elements;
 fields.reminderTitle.value=item?.title??'';fields.day.value=item?.day??'';fields.time.value=item?.time??'';
 fields.reminderRepeat.value=item?.repeat?.kind??'once';fields.reminderNext.value=item?.repeat?.next??'';fields.reminderCount.value=item?.repeat?.count??'';
 $('#reminderTiming').open=Boolean(item?.day);updateReminderRepeat();
 renderReminders();
}
function updateReminderRepeat(){
 const f=reminderForm.elements, repeat=f.reminderRepeat.value, recurring=repeat!=='once';
 const timing=$('#reminderTiming');
 timing.querySelector('summary').textContent=recurring?'Расписание повторения':'Напомнить в конкретный момент (необязательно)';
 $('#reminderDateLabel').textContent=recurring?'Первая дата':'Дата';
 f.day.required=recurring;f.reminderNext.required=repeat==='custom';f.reminderNext.disabled=repeat!=='custom';
 $('#reminderNextLabel').hidden=repeat!=='custom';
 const limited=recurring&&repeat!=='custom';
 $('#reminderCountLabel').hidden=!limited;f.reminderCount.disabled=!limited;
 if(recurring){if(!f.day.value)f.day.value=today();timing.open=true;}
 else if(!f.day.value&&!f.time.value)timing.open=false;
}
reminderForm.elements.reminderRepeat.onchange=updateReminderRepeat;
function renderReminders(){
 const own=!schedule.isShared(),count=unreadReminders().length;
 for(const id of ['#topReminders','#openReminders','#mobileReminders']){
  const b=$(id);if(!b)continue;b.setAttribute('aria-label',count?'Дела, новых напоминаний: '+count:'Дела');
 }
 if(!reminderDialog.open)return;
 $('#addReminder').disabled=!scope||!own||reminderBusy||!reminderLoaded;
 $('#addReminder').textContent=reminderEditing?'Сохранить дело':'Добавить дело';
 $('#cancelReminderEdit').hidden=!reminderEditing;
 $('#reminderStatus').textContent=reminderError||(!reminderLoaded?'Загружаю дела…':'');
 const disabled=reminderBusy?'disabled':'';
 const now=reminderNow();
 const ordered=reminderItems.map(r=>({...r,upcoming:reminderNextDay(r,now)})).sort((a,b)=>(a.upcoming||'z').localeCompare(b.upcoming||'z')||a.title.localeCompare(b.title,'ru'));
 const dueById=new Map(dueReminders().map(r=>[r.id,r]));
 const html=ordered.map(r=>{
  const signal=dueById.get(r.id), rule=r.repeat?.kind;
  const done=!!(r.completedUnscheduled||r.day&&r.completed?.includes(r.day));
  const controls=r.receivedFrom&&!rule?`<button type="button" class="todo-state" data-reminder-status="${esc(r.id)}" aria-pressed="${done}" aria-label="${done?'Снять отметку «Выполнено»':'Отметить выполненным'}" ${disabled}>${done?'✓':'○'}</button>`:
   !r.receivedFrom&&recipient()&&!transfers.some(t=>t.kind==='deal'&&t.sourceId===r.id)?`<button type="button" class="ghost" data-reminder-send="${esc(r.id)}" ${disabled}>Отправить ${esc(recipient())}</button>`:'';

  const when=r.upcoming?[short(r.upcoming),r.time?r.time+' МСК':'Без времени']:rule?['Больше не повторится']:['Без времени'];
  const details=[r.receivedFrom?(r.receivedFrom==='marina'?'От Марины':'От Андрея'):'',rule==='custom'?'По выбранным датам':taskRepeatLabels[rule],r.repeat?.count?'Всего: '+r.repeat.count:'',...when,signal?(signal.seen?'Напоминание прочитано':'Пора напомнить'):''].filter(Boolean).join(' · ');
  return `<li class="reminder-row" ${signal&&!signal.seen?'data-due':''}><div><strong>${esc(r.title)}</strong><small>${esc(details)}</small>${r.receivedFrom?'':transferBadge('deal',r.id)}</div><div class="reminder-actions">${reminderRemove===r.id?`<button type="button" class="ghost danger" data-reminder-remove="${esc(r.id)}" ${disabled}>Удалить дело</button><button type="button" class="ghost" data-reminder-cancel>Отмена</button>`:`${controls}${noteControl({...r,type:'reminder'},'list')}<button type="button" class="ghost" data-reminder-edit="${esc(r.id)}" ${disabled} aria-label="${esc('Изменить дело: '+r.title)}">Изменить</button><button type="button" class="ghost" data-reminder-ask="${esc(r.id)}" ${disabled} aria-label="${esc('Удалить дело: '+r.title)}">Удалить</button>`}</div></li>`;
 }).join('')||(reminderLoaded?'<li class="empty">Список дел пока пуст.</li>':'');
 const list=$('#reminderList');if(list._markup!==html){list.innerHTML=html;list._markup=html;}
 notes.targetButtons();
}
function openReminders(){
 if(schedule.isShared()||reminderDialog.open)return;
 fillReminder();reminderDialog.showModal();renderReminders();reminderRequest();
}
document.addEventListener('shtab-contact-note',e=>{
 const item=e.detail;
 if(!scope||schedule.isShared()||!item?.id)return change('Открой свой календарь, чтобы добавить записку.');
 notes.openContact(item);
});
document.addEventListener('shtab-contact-reminder',e=>{
 const name=e.detail?.name;
 if(!scope||schedule.isShared()||!name)return change('Открой свой календарь, чтобы добавить дело.');
 const action=e.detail.kind==='email'?'Написать письмо: ':'Позвонить: ';
 openReminders();reminderForm.elements.reminderTitle.value=(action+name).slice(0,140);
 $('#reminderTiming').open=true;reminderForm.elements.day.focus();
});
$('#topReminders').onclick=openReminders;
$('#openReminders').onclick=openReminders;
$('#closeReminders').onclick=()=>reminderDialog.close();
$('#cancelReminderEdit').onclick=()=>fillReminder();
reminderForm.addEventListener('submit',async e=>{
 e.preventDefault();if(schedule.isShared()||reminderBusy||!reminderLoaded)return;
 const f=new FormData(reminderForm), old=reminderEditing;
 const ok=await reminderRequest('PUT',{id:old?.id??crypto.randomUUID(),revision:old?.revision??0,title:f.get('reminderTitle'),day:f.get('day'),time:f.get('time'),repeatKind:f.get('reminderRepeat'),repeatNext:f.get('reminderNext'),repeatCount:f.get('reminderCount')?Number(f.get('reminderCount')):null});
 if(ok){fillReminder();$('#reminderStatus').textContent=old?'Дело обновлено.':'Дело добавлено.';}
});
$('#reminderList').onclick=async e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled||schedule.isShared()||reminderBusy)return;
 const {reminderEdit,reminderAsk,reminderRemove:id,reminderCancel,reminderSend,reminderStatus}=b.dataset;
 if(reminderSend||reminderStatus){
  const item=reminderItems.find(x=>x.id===(reminderSend||reminderStatus));if(!item)return;
  if(reminderStatus){
   const fields={id:item.id,revision:item.revision}, done=!(item.completedUnscheduled||item.day&&item.completed?.includes(item.day));
   await reminderRequest('PATCH',{...fields,...(item.day?{completeDay:item.day,done}:{completeUnscheduled:done})});return;
  }
  b.disabled=true;
  const owner=scope;
  try{
   const res=await fetch('/api/transfers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,revision:item.revision})});
   const data=await res.json();if(!res.ok||!data.sent)throw Error(data.error||'Не удалось отправить дело.');
   if(scope===owner){await refreshTransfers();$('#reminderStatus').textContent='Дело отправлено '+recipient()+'.';}
  }catch(e){if(scope===owner)$('#reminderStatus').textContent=e.message;}
  finally{if(b.isConnected)b.disabled=false;}
  return;
 }
 if(reminderCancel!==undefined){reminderRemove=null;renderReminders();return;}
 const item=reminderItems.find(x=>x.id===(reminderEdit||reminderAsk||id));if(!item)return;
 if(reminderEdit){fillReminder(item);reminderForm.elements.reminderTitle.focus();return;}
 if(reminderAsk){reminderRemove=item.id;renderReminders();return;}
 if(id&&await reminderRequest('DELETE',{id,revision:item.revision})){
  if(reminderEditing?.id===id)fillReminder();else{reminderRemove=null;renderReminders();}
  $('#reminderStatus').textContent='Дело удалено.';
 }
};
$('#topNotes').onclick=()=>{if(!schedule.isShared())$('#openNotes').click();};
const projectListDialog=$('#projectListDialog'), projectRenameDialog=$('#projectRenameDialog'), projectDeleteDialog=$('#projectDeleteDialog');
const renameInput=$('#projectRenameName'), renameStatus=$('#projectRenameError');
let renameState=null, renameBusy=false, projectDeleteState=null, projectDeleteBusy=false;
function renderProjects(expanded){
 const list=allTasks();
 const names=projectChoices(null,true).filter(n=>projectFold(n)!==projectFold(noProject)).sort((a,b)=>a.localeCompare(b,'ru'));
 const open=expanded?new Set([expanded]):new Set([...$('#projectListBody').querySelectorAll('details[open]')].map(e=>e.dataset.project));
 const body=$('#projectListBody');
 const signature=JSON.stringify([atlasWeb(),names,list.map(t=>[t.id,t.project,t.title,t.done,t.due])]);
 if(!expanded&&body._projectSignature===signature)return;
 body.innerHTML=names.map(name=>{
  const members=list.filter(t=>projectFold(t.project)===projectFold(name));
  const finished=members.filter(t=>t.done===true).length;
  const near=members.filter(t=>!t.done&&dateOK(t.due)).map(t=>t.due).sort()[0];
  const atlasProgress=atlasWeb()?'<div class="atlas-project-progress"><span>'+finished+' из '+members.length+' завершено</span>'+(members.length?'<progress aria-label="Задачи завершены" value="'+finished+'" max="'+members.length+'"></progress>':'')+(near?'<small>'+esc(near<uiToday?'Просрочен срок: '+fullDay(near):'Ближайший срок: '+fullDay(near))+'</small>':'<small>Нет открытых сроков</small>')+'</div>':'';
  return `<details class="tri-project" data-project="${esc(name)}" ${open.has(name)?'open':''}><summary><b>${esc(name)}</b> <span>${members.filter(t=>!t.done).length} открыто</span>${atlasProgress}</summary><button type="button" class="secondary project-rename-button" data-rename-project="${esc(name)}">Переименовать</button><button type="button" class="secondary project-delete-button" data-delete-project="${esc(name)}" ${members.length?'disabled title="В проекте есть задачи, в том числе выполненные"':''}>Удалить проект</button>${members.length?`<ul>${members.map(t=>`<li><button type="button" class="secondary" data-tri-project-task="${esc(t.id)}">${esc(t.title)}${t.done?' · выполнено':''}</button></li>`).join('')}</ul>`:''}</details>`;
 }).join('')||'<p class="empty">Здесь появятся проекты из твоих задач.</p>';
 body._projectSignature=signature;
}
function showProjects(){
 if(schedule.isShared()||!scope)return;
 renderProjects();if(!projectListDialog.open)projectListDialog.showModal();
}
function openProjectRename(name){
 if(schedule.isShared()||!scope||renameBusy)return;
 if(!name||projectFold(name)===projectFold(noProject)){
  if($('#dialog').open)$('#formError').textContent='Выбери проект, который нужно переименовать.';
  return;
 }
 renameState={name:cleanProject(name),owner:scope,reset:marker};
 renameStatus.textContent='';renameInput.value=name;
 projectRenameDialog.showModal();renameInput.select();
}
$('#closeProjectList').onclick=()=>projectListDialog.close();
for(const id of ['topProjects','openProjectsCompact','todoProjects'])$('#'+id).onclick=showProjects;
$('#cancelProjectDelete').onclick=()=>{if(!projectDeleteBusy)projectDeleteDialog.close();};
projectDeleteDialog.addEventListener('cancel',e=>{if(projectDeleteBusy)e.preventDefault();});
$('#projectDeleteForm').onsubmit=async e=>{
 e.preventDefault();if(!projectDeleteState||projectDeleteBusy)return;
 const {name,owner,reset}=projectDeleteState;
 const error=$('#projectDeleteError'),submit=$('#confirmProjectDelete'),cancel=$('#cancelProjectDelete');
 if(scope!==owner||marker!==reset||schedule.isShared()){error.textContent='Аккаунт изменился. Открой проект заново.';return;}
 if(!personalReady||personalPending||personalSaving){error.textContent='Проекты обновляются. Повтори через секунду.';return;}
 if(allTasks().some(t=>projectFold(t.project)===projectFold(name))){error.textContent='В проекте есть задачи. Удалить можно только пустой проект.';return;}
 projectDeleteBusy=personalSaving=true;submit.disabled=cancel.disabled=true;error.textContent='';
 const run=++personalRun;
 try{
  const fresh=await taskRequest('PATCH',{removeProject:name},owner.slice(-64),reset);
  if(scope!==owner||marker!==reset||run!==personalRun)throw Error('Аккаунт изменился. Открой проект заново.');
  ++projectsEpoch;tasks=fresh.items;acceptProjects(fresh);
  projectDeleteDialog.close();renderProjects();change('Пустой проект удалён.');
 }catch(e){error.textContent=e.message;refreshInbox(true);}
 finally{projectDeleteBusy=false;if(run===personalRun)personalSaving=false;submit.disabled=cancel.disabled=false;}
};
$('#projectListBody').onclick=e=>{
 const del=e.target.closest('button[data-delete-project]:not(:disabled)');
 if(del){projectDeleteState={name:del.dataset.deleteProject,owner:scope,reset:marker};$('#projectDeleteName').textContent=del.dataset.deleteProject;$('#projectDeleteError').textContent='';projectDeleteDialog.showModal();return;}
 const rename=e.target.closest('button[data-rename-project]');
 if(rename){openProjectRename(rename.dataset.renameProject);return;}
 const b=e.target.closest('button[data-tri-project-task]');
 if(b&&!schedule.isShared()){const id=b.dataset.triProjectTask;projectListDialog.close();open('editTask',id);}
};
$('#cancelProjectRename').onclick=()=>{if(!renameBusy)projectRenameDialog.close();};
projectRenameDialog.addEventListener('cancel',e=>{if(renameBusy)e.preventDefault();});
$('#projectRenameForm').onsubmit=async e=>{
 e.preventDefault();if(!renameState||renameBusy)return;
 const {name,owner,reset}=renameState,newName=cleanProject(renameInput.value);
 if(scope!==owner||marker!==reset||schedule.isShared()){renameStatus.textContent='Аккаунт изменился. Открой проект заново.';return;}
 if(!newName||newName.length>60||projectFold(newName)===projectFold(noProject)){renameStatus.textContent='Введи название проекта до 60 символов.';return;}
 if(!personalReady||personalPending||personalSaving){renameStatus.textContent='Проекты обновляются. Повтори через секунду.';return;}
 if(newName===name){projectRenameDialog.close();return;}
 renameBusy=true;personalSaving=true;renameStatus.textContent='';
 const run=++personalRun;
 const submit=$('#confirmProjectRename'),cancel=$('#cancelProjectRename');
 submit.disabled=cancel.disabled=true;
 try{
  const fresh=await taskRequest('PATCH',{renameFrom:name,project:newName},owner.slice(-64),reset);
  if(scope!==owner||marker!==reset||run!==personalRun)throw Error('Аккаунт изменился. Открой проект заново.');
  const select=$('#dialog[open] select[name=project]'), selected=select?.value;
  const previousTask=mode.kind==='editTask'?tasks.find(t=>t.id===mode.arg):null;
  ++projectsEpoch;tasks=fresh.items;acceptProjects(fresh);
  if(select){
   const current=displayProject(selected);
   select.innerHTML=optionsForProject(current);select.value=current;
   const updated=previousTask&&tasks.find(t=>t.id===previousTask.id);
   if(updated&&previousTask.revision===mode.revision&&updated.revision===previousTask.revision+1&&projectFold(previousTask.project)===projectFold(name)){
    const {revision:r1,project:p1,...a}=previousTask,{revision:r2,project:p2,...b}=updated;
    if(JSON.stringify(a)===JSON.stringify(b))mode.revision=updated.revision;
   }
   $('#formError').textContent='';
  }
  projectRenameDialog.close();if(projectListDialog.open)renderProjects(newName);render();
 }catch(error){renameStatus.textContent=error.message;}
 finally{renameBusy=false;if(run===personalRun)personalSaving=false;submit.disabled=cancel.disabled=false;}
};
$('#close').addEventListener('click',close);$('#cancel').addEventListener('click',close);
$('#today').addEventListener('click',()=>setDate(uiToday));
$('#prev').addEventListener('click',()=>setDate(shift(date,-7)));
$('#next').addEventListener('click',()=>setDate(shift(date,7)));
const openPlanMenu=()=>$('.plan-more[aria-expanded=true]');
function closePlanMenu(restore=false){
 const current=openPlanMenu();
 if(!current)return;
 current.setAttribute('aria-expanded','false');
 if(restore)current.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&openPlanMenu()&&!document.querySelector('dialog[open]')){
  e.preventDefault();closePlanMenu(true);
 }
});
document.addEventListener('click',async e=>{
 const toggle=e.target.closest('.plan-more');
 if(toggle){
  const wasOpen=toggle.getAttribute('aria-expanded')==='true';
  closePlanMenu();
  if(!wasOpen)toggle.setAttribute('aria-expanded','true');
  return;
 }
 const current=openPlanMenu();
 if(current&&!current.parentNode.contains(e.target))closePlanMenu();
 else if(current&&e.target.closest('.plan-actions button:not(:disabled)'))closePlanMenu(true);
 const noteButton=e.target.closest('button[data-shtab-note-entity]');
 if(noteButton){
  if(scope&&!schedule.isShared()){
   const {shtabNoteEntity:kind,shtabNoteId:id}=noteButton.dataset;
   const record=kind==='task'?findTask(id):reminderItems.find(x=>x.id===id);
   if(record)notes.showTarget({kind,id,title:record.title},noteButton.closest('.plan-actions')?.previousElementSibling??noteButton);
   else change('Запись пока недоступна. Обнови расписание.');
  }
  return;
 }
 const dayCheck=e.target.closest('#timeline button[data-complete-reminder],#timeline button[data-complete-task],.nb-sheet button[data-complete-reminder],.nb-sheet button[data-complete-task]');
 if(dayCheck){if(!dayCheck.disabled)await togglePlanCheckbox(dayCheck,dayCheck.hasAttribute('data-complete-task')?'task':'reminder');return;}
 const check=e.target.closest('button[data-complete-reminder]');if(check&&!check.disabled){await toggleReminderDay(check);return;}
 const remove=e.target.closest('button[data-remove-reminder]');if(remove&&!remove.disabled){await removeReminderDay(remove.dataset.removeReminder,remove.dataset.planDay,remove.dataset.instanceDay);return;}
 const marker=e.target.closest('#timeline button[data-event-id]');if(marker){openEvent(marker);return;}
 const b=e.target.closest('button[data-action]'); if(!b||b.disabled)return;
 const {action,id}=b.dataset;
 if(action==='day'){if(b.closest('#dayPlan .shn-page-nav'))turnPlanDay(id);else{setDate(id);[...document.querySelectorAll('.day')].find(x=>x.dataset.id===id)?.focus()}}
 if(action==='slot')open('slot',Number(id));
 if(['plan','sendTask','editTask','deleteTask'].includes(action))open(action,id);
 if(action==='remove'||action==='toggle'){
  const t=findTask(id);if(!t)return;b.disabled=true;
  await mutateDay(t,b.dataset.planDay||date,action,b.dataset.instanceDay);
 }
});
async function mutateDay(t,day,action,instanceDay=day){
 const occurrence=taskOccurrence(t,day,instanceDay);if(!occurrence||occurrence.hiddenOnDay)return;
 if(action==='remove'&&(schedule.isShared()||!calendarEvents(day,[t],[]).some(e=>e.id===t.id)))return;
 const next=action==='remove'?removeTaskFromDay(t,day,instanceDay):t.repeat?updateTaskOccurrence(t,instanceDay,{done:!occurrence.done}):{...t,done:!t.done};
 try{await saveTask(t,next);change(action==='remove'?'Задача убрана из этого дня и осталась в списке.':occurrence.done?'Задача снова в работе.':'Задача выполнена.');}
 catch(e){change(e.message);}
}
function recurrenceConflict(task,old){
 if(!task.repeat)return null;
 const start=task.repeat.start<uiToday?uiToday:task.repeat.start;
 const dates=new Set([task.repeat.start]);
 for(let i=0;i<367;i++)dates.add(shift(start,i));
 if(task.repeat.next)dates.add(task.repeat.next);
 for(const state of Object.values(task.occurrences??{}))if(state.movedTo)dates.add(state.movedTo);
 const others=allTasks().filter(t=>t!==old);
 for(const d of dates){
  for(const occ of taskOccurrencesOn(task,d)){
   if(!occ?.plan)continue;
   const previous=old?taskOccurrence(old,d,occ.instanceDay):null;
   if(previous?.plan?.date===d&&previous.plan.start===occ.plan.start&&previous.duration===occ.duration&&!!old.combineLesson===!!task.combineLesson&&!!old.combineCredits===!!task.combineCredits&&isDiffCredit(old.title)===isDiffCredit(task.title))continue;
   const othersOnDay=[...others,...taskOccurrencesOn(task,d).filter(x=>x.instanceDay!==occ.instanceDay&&x.plan).map(x=>({...x,repeat:null}))];
   if(availableMoveStart(othersOnDay,occ,d,occ.plan.start,schedule.rows(d))!==occ.plan.start)return d;
  }
 }
 return null;
}

$('#form').addEventListener('submit',async e=>{
 e.preventDefault();if(formBusy)return;const f=new FormData(e.target);$('#formError').textContent='';
 if(mode.scope!==scope||mode.marker!==marker||
   (['editTask','deleteTask','plan','sendTask'].includes(mode.kind)&&findTask(mode.arg)?.revision!==mode.revision)){
  $('#formError').textContent='Данные изменились на другом устройстве. Закрой форму и открой задачу заново.';return;
 }
 const slotMode=mode.kind.startsWith('slot')||mode.slotStart!==null;
 const w=slotMode&&mode.day===date&&!schedule.isShared()?slotAt(mode.slotStart??mode.arg):null;
 if(slotMode&&(!w||!schedule.canWrite())){$('#formError').textContent='Свободное окно изменилось. Открой его заново.';return;}
 if(mode.kind==='slot')return;
 if(mode.kind==='slotReminder'){
  const savedId=f.get('slotSavedReminder'), old=reminderItems.find(r=>r.id===savedId&&!r.day);
  const title=old?.title??String(f.get('slotReminderTitle')??'').trim();
  if((savedId&&!old)||!title){$('#formError').textContent='Выбери дело или введи название нового.';return;}
  if(reminderBusy){$('#formError').textContent='Список дел обновляется. Повтори через секунду.';return;}
  await withTaskForm(async()=>{if(!await reminderRequest('PUT',{id:old?.id??mode.sendId,revision:old?.revision??0,title,day:mode.day,time:time(w.start)}))throw Error(reminderError||'Дело не сохранилось.');$('#dialog').close();change('Дело добавлено в план.');});return;
 }
 if(mode.kind==='slotPurchase'){
  const ids=new Set(f.getAll('slotPurchaseId')), title=String(f.get('slotPurchaseTitle')??'').trim(), items=schedule.purchases();
  if(!ids.size&&!title){$('#formError').textContent='Выбери покупки или добавь новую.';return;}
  if([...ids].some(id=>!items.some(p=>p.id===id&&!p.done))){$('#formError').textContent='Список покупок изменился. Открой окно заново.';return;}
  const plan={date:mode.day,start:w.start};
  const next=items.map(p=>ids.has(p.id)?{...p,plan}:p);
  let points;
  try{points=parsePurchaseLines(f.get('slotPurchaseItems'));}catch(e){$('#formError').textContent=e.message;return;}
  if(points.length&&!title){$('#formError').textContent='Укажи название нового списка.';return;}
  if(title)next.unshift({id:mode.sendId,title,done:false,plan,...(points.length?{items:points}:{})});
  await withTaskForm(async()=>{if(!await schedule.changePurchases(next,'Покупки добавлены в план.'))throw Error($('#purchaseStatus').textContent||'Не удалось сохранить покупки.');$('#dialog').close();change('Покупки добавлены в план.');});return;
 }
 if(mode.kind==='sendTask'){
  const t=findTask(mode.arg);if(!t||t.assigned||!recipient())return;
  await withTaskForm(async()=>{await inboxRequest('POST',{id:mode.sendId,task:t,sourceId:t.id});refreshTransfers();$('#dialog').close();change('Задача отправлена '+recipient()+'.');});return;
 }
 if(mode.kind==='deleteTask'){
  const t=findTask(mode.arg);if(!t)return;
  await withTaskForm(async()=>{await saveTask(t,null);$('#dialog').close();change('Задача удалена.');});return;
 }
 if(mode.kind==='new'||mode.kind==='editTask'){
  if(f.get('projectTitle')?.trim()){$('#formError').textContent='Нажми «Создать проект» или закрой поле нового проекта.';return;}
  const title=f.get('title').trim(),duration=Number(f.get('duration'));
  if(!title||duration<5||duration>540||!Number.isInteger(duration)){$('#formError').textContent='Укажи название и длительность от 5 до 540 минут.';return;}
  const old=mode.kind==='editTask'?findTask(mode.arg):null;
  if(mode.kind==='editTask'&&!old)return;
  const updated={id:old?.id??crypto.randomUUID(),title,duration,project:f.get('project'),due:f.get('due'),done:old?.done??false};
  applyCombo(updated,f);
  const day=f.get('planDate'),clock=f.get('planStart');
  if(w&&(day!==mode.day||!clock||minuteOf(clock)<w.start||minuteOf(clock)+duration>w.end)){$('#formError').textContent='Задача должна целиком помещаться в выбранное окно.';return;}
  try{
   const count=f.get('repeatCount');
   const rule=validateReminderRepeat({kind:f.get('repeatKind'),start:day,next:f.get('repeatNext')},count?Number(count):null);
   if(rule){
    updated.repeat=rule;updated.due=old?.due??'';updated.done=false;
    if(old?.repeat){
     updated.occurrences=Object.fromEntries(Object.entries(old.occurrences??{}).filter(([d,state])=>taskRepeatsOn(rule,d,true)&&(state.start==null||state.start+duration<=windowEnd)));
    }else if(old?.done&&old.plan?.date===rule.start){updated.occurrences={[rule.start]:{done:true}};}
   }
  }catch(e){$('#formError').textContent=e.message;return;}
  if(mode.kind==='new'&&recipient()&&f.get('recipient')==='other'){
   await withTaskForm(async()=>{await inboxRequest('POST',{id:mode.sendId,task:updated});refreshTransfers();$('#dialog').close();change('Задача отправлена '+recipient()+'.');});return;
  }
  if(clock){
   const [h,m]=clock.split(':').map(Number),start=h*60+m;
   const unchanged=old?.plan?.date===day&&old.plan.start===start&&old.duration===duration&&!!old.combineLesson===!!updated.combineLesson&&!!old.combineCredits===!!updated.combineCredits&&isDiffCredit(old.title)===isDiffCredit(updated.title);
   if(!dateOK(day)||(!unchanged&&!fits([...allTasks().filter(t=>t!==old),{...updated,done:false}],updated.id,day,start,schedule.rows(day)))){
    $('#formError').textContent=fitMessage(updated);return;
   }
   updated.plan={date:day,start};
  }
  if(!updated.repeat&&old?.hiddenDue&&old.hiddenDue===updated.due&&updated.plan?.date!==old.hiddenDue)updated.hiddenDue=old.hiddenDue;
  const conflict=recurrenceConflict(updated,old);
  if(conflict){$('#formError').textContent='Повтор на '+short(conflict)+' пересекается с событием. Выбери другое время или оставь серию без времени и запланируй повторы отдельно.';return;}
  await withTaskForm(async()=>{await saveTask(old,updated);$('#dialog').close();if(updated.plan||updated.repeat)setDate(updated.plan?.date??updated.repeat.start);change(old?'Задача обновлена.':'Задача добавлена.');});return;
 }
 const [h,m]=(f.get('start')||'').split(':').map(Number), start=h*60+m, id=mode.kind==='slotTask'?f.get('id'):mode.arg;
 const task=findTask(id), slot=mode.kind==='slotTask'?w:null;
 if(!task||(task.repeat&&!taskRepeatsOn(task.repeat,date)))return;
 if(slot&&!unplanned().some(t=>t.id===id)){$('#formError').textContent='Эта задача уже запланирована. Выбери другую.';return;}
 const updated={...task};
 if(mode.kind==='plan')applyCombo(updated,f);
 if(!fits([...allTasks().filter(t=>t!==task),updated],id,date,start,schedule.rows(date))||(mode.kind==='slotTask'&&(!slot||start<slot.start||start+task.duration>slot.end))){
  $('#formError').textContent=fitMessage(updated);return;
 }
 if(updated.hiddenDue===date)delete updated.hiddenDue;
 await withTaskForm(async()=>{await saveTask(task,updated.repeat?updateTaskOccurrence(updated,date,{start,hidden:false}):{...updated,plan:{date,start}});$('#dialog').close();change('Задача в плане: '+time(start)+'–'+time(start+task.duration)+'.');});
});
$('#refreshInbox').addEventListener('click',()=>{refreshInbox(true);refreshPersonal();});
const checkTaskSync=()=>{if(!document.hidden){refreshPersonal();refreshInbox();refreshNotices();refreshTransfers();reminderRequest();}};
window.addEventListener('focus',checkTaskSync);
document.addEventListener('visibilitychange',checkTaskSync);
setInterval(checkTaskSync,15000);
// Only changed tiles move. The real time stays in the semantic <time> element.
const reduceClockMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function flipClockPair(pair, text){
 [...text].forEach((value,i)=>{
  let card=pair.children[i];
  const before=card?.dataset.digit;
  if(before===value)return;
  if(!card){
   card=document.createElement('span');
   card.className='flip-card';
   pair.append(card);
  }
  card.dataset.digit=value;
  const half=(part,digit,extra='')=>{
   const pane=document.createElement('span'), ink=document.createElement('span');
   pane.className='flip-half flip-'+part+(extra?' '+extra:'');
   ink.textContent=digit;
   pane.append(ink);
   return pane;
  };
  card.replaceChildren(half('top',value),half('bottom',value));
  if(!before||document.hidden||reduceClockMotion.matches||typeof card.animate!=='function')return;
  const back=half('bottom',before), outgoing=half('top',before,'flip-flap'), incoming=half('bottom',value,'flip-flap');
  card.append(back,outgoing,incoming);
  const close=outgoing.animate([{transform:'rotateX(0deg)'},{transform:'rotateX(-90deg)'}],{duration:225,easing:'ease-in',fill:'forwards'});
  const open=incoming.animate([{transform:'rotateX(90deg)'},{transform:'rotateX(0deg)'}],{duration:265,delay:225,easing:'ease-out',fill:'both'});
  const clear=()=>{close.cancel();back.remove();outgoing.remove();incoming.remove();};
  open.finished.then(clear,clear);
 });
}
let clockTimer;
function updateHeaderClock(){
 clearTimeout(clockTimer);
 const now=new Date(),day=today(now);
 const timeNode=$('#mastTime'), clock=moscowTime(now);
 if(timeNode.dateTime!==clock){
  const [hours,minutes]=clock.split(':');
  timeNode.dateTime=clock;
  $('#mastReading').textContent=clock;
  flipClockPair($('#mastHour'),hours);
  flipClockPair($('#mastMinute'),minutes);
 }
 $('#mastClock').hidden=false;
 if(day!==uiToday){uiToday=day;render();}
 syncPlanPastTimes(day,clock);syncAtlasTime(day,clock);
 clockTimer=setTimeout(updateHeaderClock,60_000-Date.now()%60_000+20);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateHeaderClock();});
window.addEventListener('pageshow',updateHeaderClock);
// Atlas tools use the already authenticated model and existing editors. No autonomous writes.
function atlasActive(){
 const root=document.documentElement;
 return !!scope&&inboxRole==='andrey'&&!schedule.isShared()&&
  (root.dataset.shtabWebTheme==='atlas'||root.hasAttribute('data-shtab-atlas-native')||root.hasAttribute('data-shtab-atlas'));
}
function atlasSnapshot(){
 const active=atlasActive();

 return {scope:active?scope+':'+marker:'',date,today:uiToday,nowMinute:minuteOf(moscowTime(new Date())),
  tasks:active?allTasks():[],reminders:active?reminderItems:[],purchases:active?schedule.purchases():[],lessons:[],ready:active&&schedule.isReady(),tasksReady:active&&personalReady,
  lessonsOn:d=>active&&schedule.isReady()?schedule.rows(d):[],externalOn:d=>active?google.on(d):[],externalCoverage:(from,until)=>google.coverage(from,until),windowStart,windowEnd};
}
async function atlasSearchData({signal}={}){
 const key=scope, reset=marker;
 if(!atlasActive())throw Error('Выбери свой календарь.');
 const read=async path=>{const response=await fetch(path,{cache:'no-store',signal});if(!response.ok)throw Error('Нет связи');const data=await response.json();return Array.isArray(data.items)?data.items:[];};
 const [notesResult,contactsResult]=await Promise.allSettled([read('/api/notes'),read('/api/contacts')]);
 if(signal?.aborted||!atlasActive()||key!==scope||reset!==marker)throw Error('Аккаунт изменился.');
 const lessons=schedule.isReady()?Array.from({length:85},(_,i)=>shift(date,i-28)).flatMap(d=>schedule.rows(d).map(e=>({...e,date:d}))):[];
 return {lessons,notes:notesResult.status==='fulfilled'?notesResult.value:[],contacts:contactsResult.status==='fulfilled'?contactsResult.value:[],
 warnings:[notesResult.status==='rejected'?'Записки не загрузились.':'',contactsResult.status==='rejected'?'Контакты не загрузились.':''].filter(Boolean)};
}
function atlasDay(day){
 if(!atlasActive()||!dateOK(day))return;
 setDate(day);
 if(window.__shtabMobile?.show)window.__shtabMobile.show('today');
 else {calendarView='day';render();$('#dayPlan').scrollIntoView({block:'start'});}
}
function atlasOpenResult(result){
 if(!atlasActive()||!result)return;
 switch(result.kind){
 case 'task': if(findTask(result.id))open('editTask',result.id);break;
 case 'reminder':editReminder(result.id);break;
 case 'purchase':openChecklist(result.id);break;
 case 'note':void notes.openById(result.id);break;
 case 'contact':void openContactById(result.id);break;
 case 'lesson':if(dateOK(result.date)){atlasDay(result.date);const lesson=entryEvents(result.date).find(e=>e.type==='lesson'&&e.id===result.id);if(lesson)showEntry(result.date,lesson);}break;
 }
}
function atlasOpenSuggestion(suggestion){
 if(!atlasActive()||!personalReady||!schedule.canWrite()||!dateOK(suggestion.date)||suggestion.date<uiToday)return;
 const t=findTask(suggestion.taskId);if(!t||t.done||!Number.isInteger(suggestion.start))return;
 atlasDay(suggestion.date);
 if(t.repeat&&suggestion.instanceDay&&suggestion.instanceDay!==date){change('Перенесённый повтор редактируется в плане дня.');return;}
 const occ=taskOccurrence(t,date,suggestion.instanceDay??date);if(!occ||occ.done||occ.plan||occ.hiddenOnDay)return;
 open('plan',t.id);const start=$('#fields input[name=start]');if(start)start.value=time(suggestion.start);
}
function atlasOpenWindow(windowInfo){
 if(!atlasActive()||!personalReady||!schedule.canWrite()||!dateOK(windowInfo.date)||windowInfo.date<uiToday||!Number.isInteger(windowInfo.start))return;
 atlasDay(windowInfo.date);
 if(slotAt(windowInfo.start)){open('slot',windowInfo.start);return;}
 open('new',windowInfo.date);const start=$('#fields input[name=planStart]');if(start)start.value=time(windowInfo.start);
}
const atlasIcons={week:'<path d="M4 20V10m5 10V4m6 16v-7m5 7V7M3 21h19"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>'};
function syncAtlasPanels(){
 if(!atlasPanels)return;
 atlasPanels.sync();
 const active=atlasActive();
 for(const [where,key,label,fn] of [[document.querySelector('.tri-nav'),'week','Неделя',()=>atlasPanels.openWeekly()],[document.querySelector('.tri-nav'),'search','Поиск',()=>atlasPanels.openSearch()],[$('#shtab-nav'),'week','Анализ недели',()=>atlasPanels.openWeekly()],[$('#shtab-nav'),'search','Поиск по Штабу',()=>atlasPanels.openSearch()]]){
  if(!where)continue;
  let button=where.querySelector('[data-atlas-tool='+key+']');
  if(active&&!button){button=document.createElement('button');button.type='button';button.dataset.atlasTool=key;button.setAttribute('aria-label',label);button.title=label;button.innerHTML='<span class="shtab-icon" aria-hidden="true">'+dayIcon(atlasIcons[key])+'</span><span>'+label+'</span>';button.addEventListener('click',()=>{if(atlasActive())fn();});where.append(button);}
  if(button)button.hidden=!active;
 }
}
atlasPanels=makeAtlasPanels({enabled:atlasActive,snapshot:atlasSnapshot,loadSearch:atlasSearchData,openResult:atlasOpenResult,openSuggestion:atlasOpenSuggestion,openWindow:atlasOpenWindow,openDay:atlasDay,requestWeek:(from,end)=>{if(atlasActive()&&dateOK(from)&&dateOK(end))google.request(from,shift(end,1));},mountControls:false});
new MutationObserver(syncAtlasPanels).observe(document.documentElement,{attributes:true,attributeFilter:['data-shtab-web-theme','data-shtab-atlas-native','data-shtab-atlas','data-shtab-tab']});
updateHeaderClock();
render();
schedule.read();
