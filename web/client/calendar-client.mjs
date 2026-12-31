const maxBirthdays=1500;
const birthdayLength=[31,29,31,30,31,30,31,31,30,31,30,31];
function birthdayName(s){
 return typeof s==='string'?s.normalize('NFC').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/gu,' ').trim().slice(0,120):'';
}
function birthdayKey(s){
 const m=/^(?:(\d{4})-|--)?(\d{2})-(\d{2})$/.exec(s);
 if(!m)return '';
 const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
 if(day<1||day>(birthdayLength[month-1]||0))return '';
 if(m[1]&&(!year||(month===2&&day===29&&year%4===0&&year%100===0&&year%400!==0)||(month===2&&day===29&&year%4!==0)))return '';
 return m[2]+'-'+m[3];
}
const birthdayIdentity=({name,date})=>date+'\0'+name.toLowerCase();
function birthdayEventsOn(list,day){
 const year=Number(day.slice(0,4)),key=day.slice(5);
 const shift=key==='02-28'&&(year%4!==0||(year%100===0&&year%400!==0));
 return list.filter(x=>x.date===key||(shift&&x.date==='02-29')).map(x=>({type:'birthday',title:x.name,allDay:true,start:null,end:null,originDate:day}));
}
function parseBirthdayCsv(source){
 const csv=source.replace(/^\uFEFF/,'');
 let first='', quote=false;
 for(const c of csv){if(!quote&&(c==='\n'||c==='\r'))break;if(c==='"')quote=!quote;if(!quote)first+=c;}
 const sep=first.split(';').length>first.split(',').length?';':',';
 const rows=[];let record=[], field='', quoted=false, ended=false;
 const fieldEnd=()=>{record.push(field);field='';ended=false;};
 const rowEnd=()=>{fieldEnd();if(rows.length>=30000)throw Error('limit');if(record.some(x=>x.trim()))rows.push(record);record=[];};
 for(let i=0;i<csv.length;i++){
  const c=csv[i];
  if(quoted){
   if(c==='"'){if(csv[i+1]==='"'){field+='"';i++;}else{quoted=false;ended=true;}}
   else field+=c;
  }else if(c===sep)fieldEnd();
  else if(c==='\r'||c==='\n'){rowEnd();if(c==='\r'&&csv[i+1]==='\n')i++;}
  else if(c==='"'&&!field&&!ended)quoted=true;
  else if(ended)throw Error('csv');
  else field+=c;
 }
 if(quoted)throw Error('csv');if(field||record.length||ended)rowEnd();
 const header=(rows.shift()||[]).map(h=>h.trim().toLowerCase());
 const find=(...names)=>names.map(n=>header.indexOf(n)).find(n=>n>=0)??-1;
 const birth=find('birthday','день рождения','дата рождения');
 const whole=find('name','full name','display name','полное имя','фио');
 const names=[find('first name','given name','имя'),find('middle name','additional name','отчество'),find('last name','family name','фамилия')];
 if(birth<0||(whole<0&&names.every(i=>i<0)))throw Error('columns');
 const unique=new Map();let skipped=0,duplicates=0;
 for(const row of rows){
  const cell=(row[birth]||'').trim();if(!cell)continue;
  const name=birthdayName(row[whole]||names.map(i=>row[i]||'').join(' '));
  const date=birthdayKey(cell);
  if(!name||!date){skipped++;continue;}
  const entry={name,date}, id=birthdayIdentity(entry);
  if(unique.has(id)){duplicates++;continue;}unique.set(id,entry);
  if(unique.size>maxBirthdays)throw Error('limit');
 }
 return {items:[...unique.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'ru')),skipped,duplicates};
}
function makeBirthdayImport({panel,root,authorized,ready,render}){
 const section=panel.querySelector('[data-birthdays]');
 const picker=section.querySelector('input[type=file]'),save=section.querySelector('[data-birthday-save]');
 const clear=section.querySelector('[data-birthday-clear]'),msg=section.querySelector('[data-birthday-message]');
 const preview=section.querySelector('[data-birthday-preview]'),count=section.querySelector('[data-birthday-count]');
 let data=[],pending=null, busy=false, loading=null, checked=0, version=0, fileVersion=0;
 const display=()=>{
  section.hidden=!authorized()||!ready();
  picker.disabled=busy;
  save.disabled=busy||!pending?.length;
  clear.disabled=busy||!data.length;
  count.textContent='Сохранено: '+data.length;
 };
 async function check(force=false){
  display();
  if(!authorized()||!ready()||busy)return;
  if(loading)return loading;
  if(!force&&Date.now()-checked<60000)return;
  const v=version;
  loading=(async()=>{
   try{
    const r=await fetch(root+'birthdays',{cache:'no-store'});
    if(!r.ok)throw Error();
    const d=await r.json();if(v!==version||!authorized())return;
    if(!Array.isArray(d.items))throw Error();
    if(JSON.stringify(data)!==JSON.stringify(d.items)){data=d.items;render();}
    checked=Date.now();
   }catch{/* Leave the last successful view intact. */}
   finally{loading=null;display();}
  })();
  return loading;
 }
 function reset(){picker.value='';pending=null;preview.replaceChildren();preview.hidden=true;}
 picker.onchange=async()=>{
  pending=null;preview.replaceChildren();preview.hidden=true;msg.textContent='';display();
  const file=picker.files?.[0],n=++fileVersion;
  if(!file||!authorized())return;
  try{
   if(file.size>5*1024*1024)throw Error('limit');
   const {items,skipped,duplicates}=parseBirthdayCsv(await file.text());
   if(n!==fileVersion||!authorized())return;
   picker.value='';pending=items;
   if(!items.length){msg.textContent='В файле нет подходящих дней рождения. Сохранённые даты не изменены.';return;}
   msg.textContent='Готово к импорту: '+items.length+(skipped?'; строк с неверными датами или без имени: '+skipped:'')+(duplicates?'; дублей пропущено: '+duplicates:'')+'.';
   for(const {name,date} of items.slice(0,6)){
    const li=document.createElement('li');li.textContent=date.slice(3)+'.'+date.slice(0,2)+'  '+name;preview.append(li);
   }
   if(items.length>6){const li=document.createElement('li');li.textContent='И ещё '+(items.length-6);preview.append(li);}
   preview.hidden=false;
  }catch(e){
   if(n!==fileVersion)return;
   picker.value='';
   msg.textContent=e.message==='limit'?'Лимит: CSV до 5 МБ и 1500 дней рождения.':'Не удалось прочитать файл. Выбери экспорт из Google Контактов в формате Google CSV.';
  }finally{if(n===fileVersion)display();}
 };
 async function write(items){
  busy=true;++version;display();
  try{
   const r=await fetch(root+'birthdays',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({items})});
   if(!r.ok)throw Error();
   const d=await r.json();if(d.count!==items.length)throw Error();
   data=items;checked=Date.now();reset();msg.textContent=items.length?'Дни рождения сохранены.':'Импортированные дни рождения удалены.';
   render();
  }catch{msg.textContent='Не удалось сохранить изменения. Попробуй ещё раз.';}
  finally{busy=false;display();}
 }
 save.onclick=()=>{if(!authorized()||busy||!pending?.length)return;if(data.length&&!confirm('Заменить ранее импортированный список этим файлом? Google Календарь не изменится.'))return;void write(pending);};
 clear.onclick=()=>{if(authorized()&&!busy&&data.length&&confirm('Удалить из Штаба только импортированные дни рождения?'))void write([]);};
 return {display,check,on:day=>authorized()?birthdayEventsOn(data,day):[]};
}
const root='/api/google-calendar/';
const dayMs=86400000, msk=10800000;
const dayStart=d=>Date.parse(d+'T00:00:00+03:00');
const dateKey=t=>new Date(t+msk).toISOString().slice(0,10);
export const external=e=>e.type==='google'||e.type==='birthday';
export const externalLabel=e=>e.type==='birthday'?'🎂 День рождения':'Google Календарь';
export const eventOrder=(a,b)=>(a.allDay?-1:a.start??1440)-(b.allDay?-1:b.start??1440);
export function eventsOn(events,day){
 const low=dayStart(day),high=low+dayMs;
 return events.flatMap(e=>{
  const lo=e.allDay?dayStart(e.start):Date.parse(e.start), hi=e.allDay?dayStart(e.end):Date.parse(e.end);
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<lo||lo>=high||(hi===lo?hi<low:hi<=low))return [];
  const start=e.allDay?null:Math.floor((Math.max(low,lo)-low)/60000);
  const end=e.allDay?null:Math.max(start,Math.floor((Math.min(high,hi)-low)/60000));
  return [{type:e.kind==='birthday'?'birthday':'google',title:e.title,allDay:e.allDay,start,end,originDate:dateKey(lo)}];
 });
}
export function makeGoogleCalendar({render, authorized, mobile}){
 let enabled=false, checked=0, statusRun, connected=false, pulling=null, statusKnown=false;
 const cached=new Map();
 let seq=0, scheduled=null, last=null, lastFailure=0;
 const panel=document.querySelector('#googleCalendarDialog'), status=panel.querySelector('[role=status]');
 const button=document.querySelector('#googleCalendarSettings'), connect=panel.querySelector('form');
 const detach=panel.querySelector('[data-google-disconnect]'), refresh=panel.querySelector('[data-google-refresh]');
 const birthdays=makeBirthdayImport({panel,root,authorized,ready:()=>enabled,render});
 const layout=()=>{
  birthdays.display();
  button.hidden=!enabled||!authorized();
  connect.hidden=!enabled;
  refresh.hidden=!connected;
  detach.hidden=!connected;
 };
 async function check(force=false){
  if(!authorized()){layout();return;}
  if(statusRun)return statusRun;
  if(!force&&Date.now()-checked<60000)return;
  checked=Date.now();
  statusRun=(async()=>{
   try{
    const r=await fetch(root+'status',{cache:'no-store'});
    if(!r.ok)throw Error();
    const d=await r.json();
    enabled=d.configured===true;connected=d.connected===true;statusKnown=true;
    if(!connected)cached.clear();
   }catch{statusKnown=false;status.textContent='Не удалось проверить подключение.';}
   finally{layout();statusRun=null;}
  })();
  return statusRun;
 }
 function pull(from,until,force=false){
  const key=from+'_'+until;
  if(pulling?.key===key||(!force&&Date.now()-lastFailure<90000))return;
  if(!force&&[...cached.values()].some(v=>v.from<=from&&v.until>=until&&Date.now()-v.time<90000))return;
  const n=++seq;
  pulling={key};
  (async()=>{
   try{
    const p=new URLSearchParams({from,until,...(force?{refresh:'1'}:{})});
    const r=await fetch(root+'events?'+p,{cache:'no-store'});
    if(!r.ok){
     if(n===seq)lastFailure=Date.now();
     if(r.status===409&&n===seq){cached.clear();status.textContent='Проверь секретную ссылку iCal и подключи календарь заново.';render();}
     else if(n===seq)status.textContent='Не удалось обновить Google Календарь.';
     return;
    }
    const d=await r.json();
    if(n!==seq||!authorized())return;
    if(!d.connected||!connected){connected=false;cached.clear();layout();render();return;}
    const events=Array.isArray(d.events)?d.events:[];
    lastFailure=0;
    cached.set(key,{from,until,events,time:Date.now(),partial:d.partial===true});
    if(cached.size>8)cached.delete(cached.keys().next().value);
    status.textContent=d.partial?'Обновился только один из двух календарей. Проверь ссылки.':'Календарь обновлён.';
    render();
   }catch{if(n===seq){lastFailure=Date.now();status.textContent='Не удалось обновить Google Календарь.';}}
   finally{if(n===seq)pulling=null;}
  })();
 }
 function request(from,until,force=false){
  layout();
  if(!authorized())return;
  const dates={from,until};
  last=dates;clearTimeout(scheduled);
  scheduled=setTimeout(async()=>{
   await check(force);
   void birthdays.check(force);
   if(last!==dates||!connected||!authorized())return;
   pull(from,until,force);
  },70);
 }
 button.addEventListener('click',async()=>{
  status.textContent=connected?'Подключён. Штаб только показывает события.':'Календарь ещё не подключён.';
  panel.showModal();
  await check(true);
  void birthdays.check(true);
 });
 connect.onsubmit=async ev=>{
  ev.preventDefault();
  if(!authorized())return;
  const submit=connect.querySelector('button');
  submit.disabled=true;
  status.textContent='Проверяю календарь…';
  try{
   const body=new URLSearchParams(new FormData(connect));
   const r=await fetch(root+'connect',{method:'POST',body,cache:'no-store'});
   if(r.status===401){status.textContent='Сеанс Штаба закончился. Войди снова.';return;}
   const d=await r.json();
   if(!r.ok||!d.connected){
    const labels={ical_download:'Сервер Штаба не смог скачать iCal у Google (ICAL-1).',
      ical_parse:'Сервер скачал iCal, но не смог обработать события (ICAL-2).',
      ical_protect:'Штаб не смог защитить адрес перед сохранением (ICAL-3).',
      ical_store:'Штаб не смог сохранить подключение (ICAL-4).'};
    if(Object.hasOwn(labels,d.error)){status.textContent=labels[d.error];return;}
    if(d.configured===false){status.textContent='На сервере Штаба не настроено защищённое хранение (ICAL-5).';return;}
    status.textContent=d.error==='bad_link'?'Не удалось прочитать ссылку. Нужен именно секретный адрес iCal из Google Календаря.':
      ['too_large','too_many'].includes(d.error)?'Этот календарь слишком большой для загрузки.':'Не удалось проверить календарь. Попробуй позже.';
    return;
   }
   connect.reset();++seq;pulling=null;cached.clear();connected=true;lastFailure=0;layout();
   status.textContent='Календарь подключён.';
   if(last)request(last.from,last.until,true);
  }catch{status.textContent='Не удалось подключить календарь.';}
  finally{submit.disabled=false;}
 };
 panel.querySelector('[data-google-close]').onclick=()=>panel.close();
 refresh.onclick=()=>{if(last)request(last.from,last.until,true);};
 detach.onclick=async()=>{
  if(!confirm('Отключить Google Календарь? События исчезнут из Штаба, а в Google сохранятся.'))return;
  detach.disabled=true;
  try{
   const r=await fetch(root+'disconnect',{method:'POST',body:new URLSearchParams(),cache:'no-store'});
   if(!r.ok)throw Error();
   const d=await r.json();
   if(d.connected)throw Error();
   ++seq;pulling=null;connected=false;cached.clear();layout();render();
   connect.reset();status.textContent='Отключён от Штаба. При необходимости сбрось секретный адрес в Google.';
  }catch{status.textContent='Не удалось отключить календарь.';}
  finally{detach.disabled=false;}
 };
 const wake=()=>{if(last&&!document.hidden)request(last.from,last.until,true);};
 window.addEventListener('focus',wake);
 setInterval(wake,180000);
 return {request, layout, coverage(from,until){
  if(!authorized())return 'unavailable';
  if(!statusKnown||statusRun)return 'checking';
  if(!connected)return 'not-connected';
  return [...cached.values()].some(e=>e.from<=from&&e.until>=until&&!e.partial&&Date.now()-e.time<180000)?'loaded':'partial';
 }, on(day){
  if(!authorized())return [];
  const entry=connected&&[...cached.values()].reverse().find(e=>e.from<=day&&e.until>day);
  const events=entry?eventsOn(entry.events,day):[];
  const seen=new Set(events.filter(e=>e.type==='birthday').map(e=>birthdayName(e.title).toLowerCase()));
  return [...events,...birthdays.on(day).filter(e=>!seen.has(birthdayName(e.title).toLowerCase()))];
 }};
}
