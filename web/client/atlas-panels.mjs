/* Atlas: weekly planning and local, account-scoped universal search. */
import {weeklyAnalysis,searchAtlas} from './atlas-analysis.mjs';

const DAY=86400000;
const ruDay=new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const ruLongDay=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const ruDate=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
const ruWeekday=new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'UTC'});
const dayObject=s=>new Date(String(s)+'T12:00:00Z');
const label=(s,formatter=ruDay)=>{const d=dayObject(s);return Number.isFinite(d.getTime())?formatter.format(d):'';};
const shifted=(s,n)=>{const d=dayObject(s);return Number.isFinite(d.getTime())?new Date(d.getTime()+n*DAY).toISOString().slice(0,10):s;};
const fmtTime=m=>Number.isFinite(m)?`${String(Math.floor(m/60)).padStart(2,'0')}:${String(Math.floor(m%60)).padStart(2,'0')}`:'';
function duration(value){const n=Math.max(0,Math.round(Number(value)||0)),hours=Math.floor(n/60),minutes=n%60;return hours?`${hours} ч${minutes?' '+minutes+' мин':''}`:`${minutes} мин`;}
const clear=n=>n.replaceChildren();
const text=(tag,value='',className='')=>{const el=document.createElement(tag);el.className=className;el.textContent=value;return el;};
const btn=(value,onClick,className='atlas-action')=>{const el=text('button',value,className);el.type='button';el.addEventListener('click',onClick);return el;};
const svg=(kind)=>{
 const paths={search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16.1 16.1 4.4 4.4"/>',week:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18M7 15h2m4 0h4m-10 3h7"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',task:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',lesson:'<path d="m2 8 10-5 10 5-10 5zM6 10v6c3 3 9 3 12 0v-6m4-2v7"/>',reminder:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v3h4v-3"/>',purchase:'<path d="M3 5h3l3 11h10l2-8H7M10 20h.01M18 20h.01"/>',contact:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2"/>',note:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7"/>'};
 // The icon table is static markup and contains no profile data.
 const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('fill','none');el.setAttribute('stroke','currentColor');el.setAttribute('stroke-width','1.65');el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');el.setAttribute('aria-hidden','true');el.setAttribute('focusable','false');el.innerHTML=paths[kind]||paths.task;return el;
};
const CATEGORIES={task:'Задачи',reminder:'Дела',purchase:'Покупки',note:'Записки',contact:'Контакты',lesson:'Пары'};
const SINGLE={task:'Задача',reminder:'Дело',purchase:'Покупка',note:'Записка',contact:'Контакт',lesson:'Пара'};
const safeList=v=>Array.isArray(v)?v:[];
const ownerOf=s=>String(s?.scope??s?.ownerKey??'');
const healthy=(snapshot,enabled)=>{try{return enabled()?snapshot():null;}catch{return null;}};
function section(parent,title){const region=text('section','','atlas-panel-section');region.append(text('h3',title));parent.append(region);return region;}
function modal(id,title){
 const d=document.createElement('dialog');d.className='atlas-panel';d.id=id;d.setAttribute('aria-labelledby',id+'Title');
 const header=text('header','','atlas-panel-header'), heading=text('h2',title);heading.id=id+'Title';
 const closeButton=btn('×',()=>d.close(),'atlas-close');closeButton.setAttribute('aria-label','Закрыть');closeButton.title='Закрыть';
 header.append(heading,closeButton);
 const content=text('div','','atlas-panel-content');
 d.append(header,content);document.body.append(d);
 return{d,header,content,closeButton};
}
function countFor(c,key){return Number(c?.[key]??c?.[`${key}s`]??0)||0;}
function sumText(counts){return [['lesson','Пары'],['task','Задачи'],['reminder','Дела'],['purchase','Покупки']].map(([key,title])=>`${title}: ${countFor(counts,key)}`).join(' · ');}
function detailBlock(title,meta,icon){const wrapper=text('span','','atlas-list-label');wrapper.append(text('strong',title));if(meta)wrapper.append(text('small',meta));const row=text('span','','atlas-list-main');row.append(svg(icon),wrapper);return row;}
function markCallback(fn,args,valid,dialog){if(!valid())return;dialog.close();if(valid())fn?.(...args);}

/**
 * The root app provides an already-authorized personal profile snapshot. This module
 * never issues network requests, persists search strings, mutates tasks or switches profiles.
 * `loadSearch({signal})` is invoked only when search is intentionally opened. It may
 * return notes/contacts and warnings. Any previous search payload is discarded on close,
 * owner change, auth loss or a new open attempt. Root callbacks use ordinary editors.
 */
export function makeAtlasPanels({enabled,snapshot,loadSearch,openResult,openSuggestion,openWindow,openDay,requestWeek,mountControls=true}={}){
 if(typeof enabled!=='function'||typeof snapshot!=='function')throw new TypeError('Atlas requires enabled and snapshot callbacks');
 const weekly=modal('atlasWeeklyDialog','Неделя'), search=modal('atlasSearchDialog','Поиск по Штабу');
 let activeOwner='', weekAnchor='', searchOwner='', request=null, searchEpoch=0, searchData=null, searchWarnings=[], searchLoading=false, trigger=null, searchQueryTimer=0, weeklySignature='';
 let activeKind='all', lastSearchSignature='', requestedWeek='';
 const get=()=>healthy(snapshot,enabled);
 const available=s=>Boolean(s&&ownerOf(s));
 const matches=owner=>{const s=get();return Boolean(owner&&available(s)&&ownerOf(s)===owner);};
 const noModal=()=>!document.querySelector('dialog[open]');
 const closeOthers=()=>{if(weekly.d.open)weekly.d.close();if(search.d.open)search.d.close();};
 let launchers=null;
 if(mountControls){
  launchers=text('div','','atlas-launchers');launchers.id='atlasPanelLaunchers';launchers.hidden=true;
  const launch=(id,kind,label,fn)=>{const el=btn('',fn,'atlas-launch');el.id=id;el.title=label;el.setAttribute('aria-label',label);el.setAttribute('aria-haspopup','dialog');el.append(svg(kind),text('span',label));return el;};
  launchers.append(launch('atlasOpenWeekly','week','Неделя',()=>openWeekly()),launch('atlasOpenSearch','search','Поиск',()=>openSearch()));
  (document.querySelector('.tri-nav')||document.body).append(launchers);
 }
 const weeklyNav=text('nav','','atlas-week-nav');weeklyNav.setAttribute('aria-label','Выбор недели');
 const weekLabel=text('strong','','atlas-week-range');weekLabel.setAttribute('aria-live','polite');
 const prev=btn('‹',()=>navigate(-7),'atlas-icon-button'), next=btn('›',()=>navigate(7),'atlas-icon-button');
 prev.setAttribute('aria-label','Предыдущая неделя');next.setAttribute('aria-label','Следующая неделя');
 const todayBtn=btn('Сегодня',()=>{const s=get();if(matches(activeOwner)&&s.today){weekAnchor=s.today;renderWeek();}},'atlas-inline-button');
 weeklyNav.append(prev,weekLabel,todayBtn,next);
 const weekContent=text('div','','atlas-week-content');weekly.content.append(weeklyNav,weekContent);
 function navigate(n){if(matches(activeOwner)){weekAnchor=shifted(weekAnchor,n);renderWeek();}}
 function renderWeek(){
  const s=get();if(!weekly.d.open||!available(s)||ownerOf(s)!==activeOwner)return;
  let result;try{result=weeklyAnalysis({...s,date:weekAnchor||s.date});}catch{clear(weekContent);weekContent.append(text('p','Не удалось рассчитать неделю. Попробуй обновить расписание.','atlas-panel-status'));return;}
  // Repeated main-app renders should not interrupt focus or the dialog scroll position.
  const range=result.start+'_'+result.end;
  if(requestedWeek!==range){requestedWeek=range;requestWeek?.(result.start,result.end);}
  const coverage=s.externalCoverage?.(result.start,shifted(result.end,1));
  const signature=JSON.stringify([result,coverage,s.ready,s.tasksReady]);if(signature===weeklySignature)return;weeklySignature=signature;
  const days=safeList(result.days), totals=result.totals||{}, capacity=Math.max(1,Number(totals.capacityMinutes)||days.length*14*60);
  weekLabel.textContent=`${label(result.start,ruDate)} – ${label(result.end,ruDate)}`;
  clear(weekContent);
  if(s.ready===false||s.tasksReady===false)weekContent.append(text('p','Часть данных ещё синхронизируется.','atlas-panel-status'));
  if(coverage==='partial'||coverage==='checking')weekContent.append(text('p','Google Календарь ещё не полностью загружен для этой недели. Сверь внешние события перед планированием.','atlas-warning'));
  const stats=section(weekContent,'Загрузка недели');
  const totalsBox=text('div','','atlas-week-totals');
  for(const [caption,value] of [['Занято',duration(totals.scheduledMinutes)],['Свободно',duration(totals.freeMinutes)]]){const card=text('div','','atlas-total');card.append(text('small',caption),text('strong',value));totalsBox.append(card);}
  stats.append(totalsBox);
  if(totals.counts)stats.append(text('p',sumText(totals.counts),'atlas-muted'));
  const progress=totals.completion;if(progress?.total>0){const box=text('div','','atlas-completion');const p=document.createElement('progress');p.max=progress.total;p.value=progress.done;p.setAttribute('aria-label','Выполнено за неделю');box.append(text('span',`Выполнено: ${progress.done} из ${progress.total}`),p);stats.append(box);}
  const chart=text('div','','atlas-week-chart');chart.setAttribute('aria-label','Загрузка по дням');
  for(const day of days){
   const max=Math.max(1,Number(day.capacityMinutes)||capacity/Math.max(1,days.length));
   const pct=Math.max(0,Math.min(100,Math.round(Number(day.scheduledMinutes||0)/max*100)));
   const b=btn('',()=>markCallback(openDay,[day.date],()=>matches(activeOwner),weekly.d),'atlas-chart-day');
   if(day.date===s.today)b.setAttribute('aria-current','date');
   b.setAttribute('aria-label',`${label(day.date,ruLongDay)}: занято ${duration(day.scheduledMinutes)}, свободно ${duration(day.freeMinutes)}. Открыть день`);
   const bar=text('span','','atlas-chart-track'), fill=text('i');fill.style.height=pct+'%';fill.setAttribute('aria-hidden','true');bar.append(fill);
   b.append(text('small',pct+'%'),bar,text('span',label(day.date,ruWeekday)),text('small',String(Number(day.date.slice(-2)))));chart.append(b);
  }
  stats.append(chart,text('p','Занятое время считается без двойного учёта пересечений.','atlas-muted'));
  const conflictCount=typeof totals.conflicts==='number'?totals.conflicts:Array.isArray(totals.conflicts)?totals.conflicts.length:0;
  if(conflictCount>0)stats.append(text('p',`Пересечения (${conflictCount}): ${days.filter(d=>d.conflicts>0).map(d=>label(d.date)).join(', ')}. Проверь эти дни в календаре.`,'atlas-warning'));
  const tasks=section(weekContent,'Предложения по плану');
  const suggestions=s.ready===false||s.tasksReady===false?[]:safeList(result.suggestions);if(!suggestions.length)tasks.append(text('p','Нет подходящих задач для планирования в этой неделе.','atlas-muted'));
  else{
   tasks.append(text('p','Это только предложения. Задачи не будут перенесены автоматически.','atlas-muted'));
   const list=text('div','','atlas-list');for(const proposal of suggestions){
    const action=btn('Выбрать',()=>markCallback(openSuggestion,[proposal],()=>matches(activeOwner),weekly.d),'atlas-inline-button');action.setAttribute('aria-label','Выбрать время для задачи: '+proposal.title);
    const meta=[`${label(proposal.date)} · ${fmtTime(proposal.start)}–${fmtTime(proposal.end)}`,proposal.project,proposal.late?'Просрочено':''].filter(Boolean).join(' · ');
    const row=text('div','','atlas-list-row');row.append(detailBlock(proposal.title,meta,'task'),action);list.append(row);
   }tasks.append(list);
  }
  const slots=section(weekContent,'Свободные окна');
  const windows=(s.ready===false||s.tasksReady===false?[]:days).flatMap(day=>safeList(day.windows).map(w=>({...w,date:day.date}))).filter(w=>w.date>s.today||(w.date===s.today&&Number.isInteger(s.nowMinute)&&w.end>s.nowMinute)).map(w=>({...w,start:w.date===s.today?Math.max(w.start,Math.ceil(s.nowMinute/5)*5):w.start})).filter(w=>w.end-w.start>=Number(s.minGap??15));
  if(!windows.length)slots.append(text('p','Подходящих свободных окон не найдено.','atlas-muted'));
  else{
   const list=text('div','','atlas-list');let shown=6;
   const renderWindows=()=>{list.replaceChildren(...windows.slice(0,shown).map(w=>{
    const row=text('div','','atlas-list-row');
    const action=btn('Планировать',()=>markCallback(openWindow,[{date:w.date,start:w.start,end:w.end}],()=>matches(activeOwner),weekly.d),'atlas-inline-button');
    action.setAttribute('aria-label',`Запланировать ${label(w.date)} ${fmtTime(w.start)}`);row.append(detailBlock(`${label(w.date)} · ${fmtTime(w.start)}–${fmtTime(w.end)}`,`Свободно ${duration(w.end-w.start)}`,'clock'),action);return row;}));
    if(windows.length>shown)list.append(btn(`Ещё ${windows.length-shown}`,()=>{shown+=8;renderWindows();},'atlas-inline-button atlas-more'));
   };renderWindows();slots.append(list);
  }
  const backlog=result.backlog;if(backlog){const priorities=section(weekContent,'Осталось запланировать');
   const pieces=[['tasks','Задачи'],['reminders','Дела'],['purchases','Покупки'],['overdue','Просрочено']];
   const grid=text('div','','atlas-backlog');for(const [field,caption] of pieces){const value=backlog[field];const n=Array.isArray(value)?value.length:Number(value)||0;const card=text('span');card.append(text('small',caption),text('b',String(n)));grid.append(card);}priorities.append(grid);
  }
 }
 function openWeekly(){const s=get();if(!available(s)||!noModal())return false;activeOwner=ownerOf(s);weekAnchor=s.date||s.today;weeklySignature='';requestedWeek='';trigger=document.activeElement;weekly.d.showModal();renderWeek();weekly.closeButton.focus();return true;}
 const searchForm=text('form','','atlas-search-form');searchForm.addEventListener('submit',e=>{e.preventDefault();renderSearch();});
 const field=document.createElement('input');field.type='search';field.id='atlasSearchQuery';field.placeholder='Задача, записка, контакт…';field.autocomplete='off';field.setAttribute('aria-label','Поиск по всем разделам');field.maxLength=256;
 searchForm.append(svg('search'),field);
 const filters=text('div','','atlas-search-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Тип результата');
 function filter(kind,caption){const b=btn(caption,()=>{activeKind=kind;updateFilterState();renderSearch();},'atlas-filter');b.dataset.atlasKind=kind;b.setAttribute('aria-pressed','false');filters.append(b);}
 filter('all','Все');for(const [kind,name] of Object.entries(CATEGORIES))filter(kind,name);
 const doneLabel=text('label','','atlas-search-done');const includeDone=document.createElement('input');includeDone.type='checkbox';includeDone.checked=true;includeDone.addEventListener('change',()=>renderSearch());doneLabel.append(includeDone,text('span','Показывать выполненные'));
 const searchState=text('p','','atlas-panel-status');searchState.setAttribute('role','status');searchState.setAttribute('aria-live','polite');
 const searchList=text('div','','atlas-list atlas-search-list');search.content.append(searchForm,filters,doneLabel,searchState,searchList);
 function updateFilterState(){for(const b of filters.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.atlasKind===activeKind));}
 function renderSearch(){
  if(!search.d.open||!matches(searchOwner))return;
  const q=field.value.trim(), s=get();
  const message=[];if(searchLoading)message.push('Загружаю записки и контакты…');if(searchWarnings.length)message.push(...searchWarnings);
  if(!q){lastSearchSignature='';clear(searchList);searchState.textContent=['Введи слова или фрагмент номера телефона. Пары — в ближайшем диапазоне календаря.',...message].join(' ');return;}
  let results;try{results=searchAtlas({tasks:safeList(s.tasks),reminders:safeList(s.reminders),purchases:safeList(s.purchases),lessons:safeList(searchData?.lessons??s.lessons),notes:safeList(searchData?.notes),contacts:safeList(searchData?.contacts)},q,{limit:80,kinds:activeKind==='all'?undefined:[activeKind],includeDone:includeDone.checked});}catch{searchState.textContent='Не удалось выполнить поиск.';return;}
  const found=safeList(results);const signature=JSON.stringify(found);searchState.textContent=[found.length?`Найдено: ${found.length}${found.length===80?' (первые 80)':''}.`:'Ничего не найдено.',...message].join(' ');
  if(signature===lastSearchSignature)return;lastSearchSignature=signature;clear(searchList);
  for(const result of found){
   const b=btn('',()=>{const owner=searchOwner;if(!matches(owner))return;search.d.close();if(matches(owner))openResult?.(result);},'atlas-result');
   const meta=[SINGLE[result.kind]||result.kind,result.date?label(result.date):'',result.detail,result.done?'Выполнено':''].filter(Boolean).join(' · ');
   b.append(detailBlock(result.title||'Без названия',meta,result.kind),text('span','›','atlas-result-next'));searchList.append(b);
  }
 }
 field.addEventListener('input',()=>{clearTimeout(searchQueryTimer);searchQueryTimer=setTimeout(renderSearch,90);});
 function clearSearch(){clearTimeout(searchQueryTimer);request?.abort();request=null;++searchEpoch;searchData=null;searchWarnings=[];searchLoading=false;searchOwner='';field.value='';lastSearchSignature='';clear(searchList);searchState.textContent='';}
 function openSearch(){const s=get();if(!available(s)||!noModal())return false;clearSearch();searchOwner=ownerOf(s);trigger=document.activeElement;activeKind='all';updateFilterState();includeDone.checked=true;search.d.showModal();field.focus();renderSearch();
  if(typeof loadSearch==='function'){
   const version=++searchEpoch, owner=searchOwner;request=new AbortController();searchLoading=true;renderSearch();
   const signal=request.signal;
   Promise.resolve().then(()=>loadSearch({signal})).then(data=>{if(version!==searchEpoch||signal.aborted||!search.d.open||!matches(owner))return;searchData={notes:safeList(data?.notes),contacts:safeList(data?.contacts),...(Array.isArray(data?.lessons)?{lessons:data.lessons}:{})};searchWarnings=safeList(data?.warnings).filter(x=>typeof x==='string');}).catch(()=>{if(version===searchEpoch&&!signal.aborted&&matches(owner))searchWarnings=['Не удалось загрузить записки и контакты. Поиск по календарю, задачам, делам и покупкам доступен.'];}).finally(()=>{if(version===searchEpoch&&!signal.aborted&&matches(owner)){request=null;searchLoading=false;renderSearch();}});
  }return true;
 }
 function restoreFocus(){const old=trigger;trigger=null;queueMicrotask(()=>{if(!document.querySelector('dialog[open]')&&old?.isConnected&&old.getClientRects().length)old.focus({preventScroll:true});});}
 weekly.d.addEventListener('close',()=>{if(weekly.d.open)return;activeOwner='';weekAnchor='';weeklySignature='';clear(weekContent);restoreFocus();});
 search.d.addEventListener('close',()=>{if(search.d.open)return;clearSearch();restoreFocus();});
 function sync(){const s=get(),owner=ownerOf(s);if(launchers)launchers.hidden=!available(s);if(!available(s)){closeOthers();clearSearch();clear(weekContent);return;}
  if(weekly.d.open){if(activeOwner!==owner){weekly.d.close();clear(weekContent);}else renderWeek();}
  if(search.d.open){if(searchOwner!==owner){search.d.close();clearSearch();}else renderSearch();}
 }
 document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.key.toLowerCase()!=='k'||e.defaultPrevented||!available(get()))return;if(search.d.open){e.preventDefault();field.focus();return;}if(noModal()){e.preventDefault();openSearch();}});
 sync();
 return{openWeekly,openSearch,sync};
}
