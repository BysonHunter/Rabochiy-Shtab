import {today,empty,example,events,period,plus,sourceMatches,validate,overlaps,dateInTerm,semesterOn,suggestSecondTerm} from './calendar.mjs';
import {time,lessonSlots,slotNumber,lessonTaskConflict} from './model.mjs';
const $=s=>document.querySelector(s), titles={once:'Один раз',weekly:'Каждую неделю',odd:'Числитель',even:'Знаменатель'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local=d=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d));
const minutes=s=>/^\d\d:\d\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN;
const detail=s=>[s.group,s.room&&'ауд. '+s.room,titles[s.repeat],(s.moved?'перенос':s.edited?'изменена':'')].filter(Boolean).join(' · ');
const dates=s=>s.from+(s.repeat==='once'?'':' · '+titles[s.repeat]);
const action=(text,kind,key='')=>`<button class="ghost" type="button" data-cal="${kind}" data-ref="${esc(key)}">${text}</button>`;
export function makeSchedule({getDate,setDate,repaint,taskRows,getTasks,tasksReady,onProfile}){
 let cal=empty(today()), revision=0, ready=false,busy=false,issue='',mode='',current=null,confirmKey='',groupChoices=[],disciplineChoices=[], shared=false, role=null, semester=1, lastDate='', editSemester=1;
 const scheduleDialog=$('#scheduleDialog'), form=$('#scheduleForm'), err=$('#scheduleError');
 const rows=(date)=>events(cal,date).map(r=>({...r,detail:detail(r)}));
 const unavailable=()=>!!issue||!ready||busy;
 const section=(c,n)=>n===2?c.secondTerm:c;
 const semesterButtons=[...document.querySelectorAll('button[data-semester]')];
 function syncProfile(profile,data){
  role=profile?.calendarRole??null;
  const lists=data.lessonCatalog??profile;
  groupChoices=Array.isArray(lists?.groups)?lists.groups.filter(x=>typeof x==='string'):[];
  disciplineChoices=Array.isArray(lists?.disciplines)?lists.disciplines.filter(x=>typeof x==='string'):[];
  onProfile(profile,data.taskReset);
 }
 $('#bellTimes').replaceChildren(...lessonSlots.map(x=>{const li=document.createElement('li');li.textContent=x.number+'-я пара · '+time(x.start)+'–'+time(x.end);return li}));
 function render(){
  $('#calendarSwitch').hidden=role!=='andrey';
  $('#myCalendar').setAttribute('aria-pressed',String(!shared));$('#marinaCalendar').setAttribute('aria-pressed',String(shared));
  $('#marinaAccessStatus').textContent=shared?(issue||(ready?'Здесь только занятия Марины.':'Загружаю расписание Марины…')):'';
  $('#calendarSharing').hidden=role!=='marina';
  const d=getDate(), n=semesterOn(cal,d);
  if(lastDate!==d){lastDate=d;if(n)semester=n;}
  const actual=n?section(cal,n).term:null, group=section(cal,semester), term=group?.term;
  $('#calendarStatus').textContent=issue||(!ready?'Загружаю календарь…':actual?`${n}-й семестр · неделя ${period(actual,d)+1} · ${period(actual,d)%2===0?'числитель':'знаменатель'}`:'Выбранная дата вне семестров');
  $('#termText').textContent=ready?(term?`${semester}-й семестр: ${local(term.start)} — ${local(term.end)}. Время МСК.`:'2-й семестр: укажи даты начала и окончания.'):'';
  semesterButtons.forEach(b=>{b.disabled=unavailable();b.setAttribute('aria-pressed',String(Number(b.dataset.semester)===semester))});
  $('#backupData').disabled=migrationBusy||unavailable()||!tasksReady();$('#clearData').disabled=unavailable();$('#syncCalendar').disabled=busy; $('#term').disabled=unavailable();$('#addLesson').disabled=unavailable()||!group;
  $('#lessonCatalogButton').hidden=shared;$('#lessonCatalogButton').disabled=shared||unavailable();
  $('#term').textContent=group?'Даты семестра':'Задать даты';
  $('#sample').hidden=shared||!ready||semester!==1||cal.series.length!==0||!!cal.secondTerm;
  $('#unsample').hidden=shared||!ready||semester!==1||!cal.series.some(s=>s.id.startsWith('demo-'));
  $('#sample').disabled=unavailable();$('#unsample').disabled=unavailable();
  const day=rows(d), tasks=shared?[]:taskRows(d),warnings=[];
  for(const [i,x] of day.entries())if(overlaps(day.slice(i+1),x.start,x.end)||tasks.some(t=>lessonTaskConflict(x,t)))warnings.push(x.title);
  $('#collision').textContent=warnings.length?'Накладка в плане: '+[...new Set(warnings)].join(', ')+'. Проверь время пары и задач.':'';
  $('#series').innerHTML=ready&&group?group.series.map(s=>`<li><div><strong>${esc(s.title)}</strong><small>${esc(dates(s))} · ${time(s.start)}–${time(s.end)}${s.id.startsWith('demo-')?' · пример':''}</small></div><div class="actions">${action('Изменить','edit',s.id)}${action('Удалить','delete',s.id)}</div></li>`).join('')||'<li>В этом семестре пока нет занятий.</li>':'';
  $('#exceptionRows').innerHTML=ready&&group?group.exceptions.filter(e=>e.original===d).map(e=>{
   const s=group.series.find(s=>s.id===e.id);return `<li><div><strong>${esc(s?.title)}</strong><small>${e.kind==='cancel'?'Отменена':`${e.date===e.original?'Изменена':'Перенесена'} · ${local(e.date)}, ${time(e.start)}`}</small></div><div class="actions">${action('Вернуть исходную пару','restore',e.id+'|'+e.original)}</div></li>`;
  }).join(''):'';
  $('#exceptions').hidden=!$('#exceptionRows').innerHTML;
  $('#calendar').querySelectorAll('[data-cal]').forEach(x=>{x.disabled=unavailable()});
 }
 function lessonActions(r){return action('Изменить','move',r.id+'|'+r.original)+action('Отменить пару','cancel',r.id+'|'+r.original)}
 async function read({quiet=false}={}){
  if(busy||scheduleDialog.open)return;
  busy=true;
  if(!quiet){issue='';render()}
  try{
   const r=await fetch(shared?'/api/calendar/marina':'/api/calendar',{cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'Сервер не ответил.');
   const data=validate(x.data);if(!shared)syncProfile(x.profile,data);if(!ready){semester=semesterOn(data,getDate())||1;lastDate='';}cal=data;revision=x.revision;issue='';ready=true;
  }catch(e){if(shared){ready=false;cal=empty(today());}issue=e.message==='Failed to fetch'?'Не удалось связаться с сервером календаря.':e.message}
  finally{busy=false;repaint()}
 }
 async function write(next,success,jump,reset=false,channel="calendar",notifyPurchase){
  if(busy||!ready)return;busy=true;if(channel==='purchase'){const button=$('#purchaseSubmit');button.disabled=true;$('#purchaseList').querySelectorAll('button').forEach(b=>b.disabled=true);}$('#saveSchedule').disabled=true;$('#closeSchedule').disabled=true;$('#cancelSchedule').disabled=true;
  try{
   const data=validate(next);
   const r=await fetch(shared?'/api/calendar/marina':'/api/calendar',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,data,reset,notifyPurchase})});
   const x=await r.json();if(!r.ok){if(shared&&r.status===403){ready=false;cal=empty(today());issue=x.error||'Доступ закрыт.';if(scheduleDialog.open)scheduleDialog.close();}throw Error(x.error||'Не удалось сохранить.');}
   const fresh=validate(x.data);if(!shared)syncProfile(x.profile,fresh);cal=fresh;revision=x.revision;issue='';if(scheduleDialog.open)scheduleDialog.close();
   if(jump)setDate(jump); $(channel==='purchase'?'#purchaseStatus':'#calendarFeedback').textContent=success;return true;
  }catch(e){if(scheduleDialog.open)err.textContent=e.message;else $(channel==='purchase'?'#purchaseStatus':'#calendarFeedback').textContent=e.message}
  finally{busy=false;$('#saveSchedule').disabled=false;$('#closeSchedule').disabled=false;$('#cancelSchedule').disabled=false;repaint()}
 }
 function dialog(kind,obj,defaultDate=getDate(),n=semester){
  if(unavailable())return;editSemester=n;mode=kind;current=obj;confirmKey='';err.textContent='';$('#saveSchedule').textContent='Сохранить';
  const group=section(cal,n), term=group?.term;
  const date=defaultDate,f=(name,label,value='',attrs='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const input=(name,label,value)=>f(name,label,value,'type="date" required');
  const slotPicker=o=>`<label>Время пары<select name="slot"><option value="">Вручную</option>${lessonSlots.map(x=>`<option value="${x.number}" ${slotNumber(o.start,o.end)===x.number?'selected':''}>${x.number}-я пара · ${time(x.start)}–${time(x.end)}</option>`).join('')}</select></label>`;
  const disciplinePicker=o=>!shared&&disciplineChoices.length?`<label>Мои дисциплины<select name="disciplinePreset"><option value="">Ввести вручную</option>${disciplineChoices.map(x=>`<option value="${esc(x)}" ${x===o.title?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`:'';
  const groupPicker=()=>!shared&&groupChoices.length?`<label>Мои группы<select name="groupPreset"><option value="">Выбрать группу</option>${groupChoices.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('')}</select></label>`:'';
  const times=o=>`<div class="pair">${f('start','Начало',time(o.start),'type="time" required')}${f('end','Окончание',time(o.end),'type="time" required')}</div>`;
  let title='',html='';
  if(!shared&&kind==='reset'){title='Очистить мои расписание и задачи?';html='<p class="formNote">Удалятся все пары, переносы и отмены этого аккаунта. Личные задачи этого аккаунта будут удалены на всех устройствах. Полученные задачи, покупки и дела останутся. Другой аккаунт не изменится.</p><p class="formNote">Перед сбросом можно скачать копию. В неё войдут задачи этого аккаунта.</p><label>Для подтверждения введи «ОЧИСТИТЬ»<input name="confirm" required autocomplete="off"></label>';$('#saveSchedule').textContent='Очистить мой аккаунт';}
  if(kind==='catalog'&&!shared){
   title='Дисциплины и группы';
   html=`<p class="formNote">По одному названию на строку. Можно добавлять, исправлять и удалять строки. Эти списки используются при создании и редактировании пар. Уже сохранённые занятия не изменятся.</p><div class="lesson-catalog-fields"><label>Дисциплины<textarea name="catalogDisciplines" rows="6" maxlength="22500" spellcheck="false">${esc(disciplineChoices.join('\n'))}</textarea></label><label>Группы<textarea name="catalogGroups" rows="6" maxlength="20500" spellcheck="false">${esc(groupChoices.join('\n'))}</textarea></label></div>`;
  }
  if(kind==='term'){
   const dates=term??suggestSecondTerm(cal.term);
   title=n+'-й семестр: даты';
   html=`${input('from','Начало семестра',dates.start)}${input('to','Конец семестра',dates.end)}<p class="formNote">${term?'Пары, переносы и отмены должны остаться в своём семестре.':'Даты предложены для заполнения. Укажи свой учебный период.'} Неделя начала каждого семестра считается числителем.</p>`;
  }
  if(kind==='new'||kind==='edit'){
   const inside=dateInTerm(term,date);
   const o=obj||{title:'',group:'',room:'',from:date,repeat:'once',start:lessonSlots[0].start,end:lessonSlots[0].end};
   title=kind==='new'?'Добавить пару':'Изменить правило расписания';
   html=`${disciplinePicker(o)}${f('title','Дисциплина',o.title,'maxlength="110" required')}${groupPicker()}${f('group','Группа или тип занятия',o.group,'maxlength="100"')}${f('room','Аудитория',o.room,'maxlength="60"')}${input('from','Первая возможная дата',o.from)}<label>Повтор<select name="repeat">${Object.entries(titles).map(([v,n])=>`<option value="${v}" ${o.repeat===v?'selected':''}>${n}</option>`).join('')}</select></label>${slotPicker(o)}${times(o)}${kind==='new'&&!inside?'<p class="formNote">Дата вне семестра. Можно изменить границы семестра в настройках календаря.</p>':''}`;
  }
  if(kind==='move'){title='Изменить только эту пару';html=`<p class="formNote">Исходная дата: ${local(obj.original)}. Другие повторы не изменятся.</p>${disciplinePicker(obj)}${f('title','Дисциплина',obj.title,'maxlength="110" required')}${groupPicker()}${f('group','Группа или тип занятия',obj.group,'maxlength="100"')}${input('date','Дата',obj.date)}${slotPicker(obj)}${times(obj)}${f('room','Аудитория',obj.room,'maxlength="60"')}`}
  if(kind==='cancel'||kind==='restore'||kind==='delete'){
   title={cancel:'Отменить одну пару?',restore:'Вернуть исходную пару?',delete:'Удалить правило расписания?'}[kind];
   html=`<p class="formNote"><strong>${esc(obj.title)}</strong>${obj.original?' · '+local(obj.original):''}. ${kind==='delete'?'Исчезнут все её повторы и исключения.':'Другие даты не изменятся.'}</p>`;
   $('#saveSchedule').textContent={cancel:'Отменить пару',restore:'Восстановить',delete:'Удалить правило'}[kind];
  }
  $('#scheduleTitle').textContent=title;$('#scheduleFields').innerHTML=html;scheduleDialog.showModal();$('#scheduleFields input,#scheduleFields textarea')?.focus();
 }
 function collision(c,edited){
  if(!edited)return false;
  const [id,day]=edited;
  const term=section(c,editSemester).term, from=day||term.start, to=day||term.end;
  for(let d=from;d<=to;d=plus(d,1)){
   const a=events(c,d),relevant=a.filter(x=>x.id===id);
   if(relevant.some(x=>overlaps(a.filter(y=>y!==x),x.start,x.end)||(!shared&&taskRows(d).some(t=>lessonTaskConflict(x,t)))))return true;
  }
  return false;
 }
 form.addEventListener('change',e=>{
  const field=e.target;
  const start=form.elements.namedItem('start'),end=form.elements.namedItem('end'),slot=form.elements.namedItem('slot');
  if(field.name==='slot'){
   const v=lessonSlots.find(x=>x.number===Number(field.value));if(v&&start&&end){start.value=time(v.start);end.value=time(v.end)}
  }
  if((field.name==='start'||field.name==='end')&&slot)slot.value=String(slotNumber(minutes(start.value),minutes(end.value))||'');
  if(field.name==='disciplinePreset'&&disciplineChoices.includes(field.value)){
   const input=form.elements.namedItem('title');if(input)input.value=field.value;
  }
  if(field.name==='groupPreset'&&groupChoices.includes(field.value)){
   const input=form.elements.namedItem('group');if(input){
    const used=input.value.split(',').map(g=>g.trim()).filter(Boolean);
    if(!used.includes(field.value)){const update=[...used,field.value].join(', ');if(update.length<=input.maxLength)input.value=update}
   }
   field.value='';
  }
 });
 form.addEventListener('input',e=>{
  if(e.target.name==='title'){
   const select=form.elements.namedItem('disciplinePreset');if(select)select.value=disciplineChoices.includes(e.target.value)?e.target.value:'';
  }
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;err.textContent='';
  const f=new FormData(form), value=k=>String(f.get(k)||'').trim(), next=structuredClone(cal);
  let jump=null, warn=null;
  if(mode==='catalog'){
   if(shared)return;
   const lines=name=>value(name).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   next.lessonCatalog={disciplines:lines('catalogDisciplines'),groups:lines('catalogGroups')};
   await write(next,'Списки дисциплин и групп обновлены.');return;
  }
  if(mode==='reset'){if(value('confirm')!=='ОЧИСТИТЬ'){err.textContent='Введи «ОЧИСТИТЬ» для подтверждения.';return}await write({...next,series:[],exceptions:[],example:false,...(next.secondTerm?{secondTerm:{term:next.secondTerm.term,series:[],exceptions:[]}}:{})},'Твоё расписание и дела очищены.',null,true);return;}

  if(mode==='term'){
   if(editSemester===2&&!next.secondTerm)next.secondTerm={series:[],exceptions:[]};
   section(next,editSemester).term={start:value('from'),end:value('to')};
   jump=section(next,editSemester).term.start;
  }
  const target=section(next,editSemester);
  if(mode==='new'||mode==='edit'){
   const id=current?.id||crypto.randomUUID(), s={id,title:value('title'),group:value('group'),room:value('room'),from:value('from'),repeat:value('repeat'),start:minutes(value('start')),end:minutes(value('end'))};
   target.series=target.series.filter(x=>x.id!==id).concat(s);jump=s.from;warn=[id,null];
   if(current&&target.exceptions.some(e=>e.id===id&&!sourceMatches(s,target.term,e.original))){err.textContent='У этого правила есть переносы или отмены, которые больше не совпадают с новыми датами. Сначала восстанови соответствующие пары.';return}
  }
  if(['move','cancel','restore'].includes(mode)){
   const {id,original}=current;
   target.exceptions=target.exceptions.filter(e=>e.id!==id||e.original!==original);
   if(mode==='move'){jump=value('date');target.exceptions.push({id,original,kind:'move',date:jump,start:minutes(value('start')),end:minutes(value('end')),room:value('room'),title:value('title'),group:value('group')});warn=[id,jump]}
   if(mode==='cancel'){target.exceptions.push({id,original,kind:'cancel'});jump=original}
   if(mode==='restore'){jump=original;warn=[id,original]}
  }
  if(mode==='delete'){target.series=target.series.filter(s=>s.id!==current.id);target.exceptions=target.exceptions.filter(e=>e.id!==current.id)}
  try{validate(next)}catch(e){err.textContent=e.message;return}
  const fingerprint=JSON.stringify([...f.entries()]);
  if(collision(next,warn)&&confirmKey!==fingerprint){err.textContent='Есть накладка с другой парой или задачей. Измени время либо подтверди сохранение с накладкой.';confirmKey=fingerprint;$('#saveSchedule').textContent='Сохранить с накладкой';return}
  await write(next,mode==='term'?'Даты '+editSemester+'-го семестра сохранены.':mode==='move'?'Изменения пары сохранены. Другие повторы не изменены.':mode==='cancel'?'Пара отменена только на эту дату.':'Расписание обновлено на сервере.',jump);
 });
 function close(){if(!busy)scheduleDialog.close()}
 $('#closeSchedule').onclick=close;$('#cancelSchedule').onclick=close;scheduleDialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 semesterButtons.forEach(b=>b.onclick=()=>{if(unavailable())return;semester=Number(b.dataset.semester);render();});
 $('#addLesson').onclick=()=>{
  const term=section(cal,semester)?.term;if(!term)return;
  dialog('new',null,dateInTerm(term,getDate())?getDate():term.start,semester);
 };
 $('#term').onclick=()=>dialog('term',null,getDate(),semester);
 $('#lessonCatalogButton').onclick=()=>{if(!shared)dialog('catalog',null);};
 $('#syncCalendar').onclick=()=>read();
 $('#clearData').onclick=()=>dialog('reset',null);
 const backupButton=$('#backupData'), importButton=$('#importData'), importFile=$('#importFile'), migrationStatus=$('#migrationStatus');
 let migrationBusy=false, migrationChecked=false;
 async function migrationCheck(){
  if(migrationChecked||shared||!$('#myData').open)return;
  migrationChecked=true;
  try{
   const r=await fetch('/api/migration?status=1',{cache:'no-store'});
   if(!r.ok)throw Error();
   importButton.hidden=(await r.json()).importEnabled!==true;
  }catch{migrationChecked=false}
 }
 $('#myData').addEventListener('toggle',migrationCheck);
 backupButton.onclick=async()=>{
  if(unavailable()||!tasksReady()||shared||migrationBusy)return;
  migrationBusy=true;backupButton.disabled=importButton.disabled=true;migrationStatus.textContent='Готовлю копию…';
  try{
   const r=await fetch('/api/migration',{cache:'no-store'});
   if(!r.ok)throw Error((await r.json()).error);
   const blob=await r.blob(),src=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=src;a.download='rabochiy-shtab-full-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(src),1000);
   migrationStatus.textContent='Копия скачана. Храни её у себя.';
  }catch(e){migrationStatus.textContent=e.message||'Не удалось скачать копию.'}
  finally{migrationBusy=false;importButton.disabled=false;render()}
 };
 importButton.onclick=()=>{if(!shared&&!migrationBusy){importFile.value='';importFile.click()}};
 importFile.onchange=async()=>{
  const file=importFile.files[0];
  if(!file||shared||migrationBusy)return;
  if(file.size>8_000_000){migrationStatus.textContent='Файл копии слишком большой.';return}
  if(!window.confirm('Перенести данные из этого файла в текущий аккаунт? Импорт возможен только в пустой аккаунт. Исходный сайт не изменится.'))return;
  migrationBusy=true;backupButton.disabled=importButton.disabled=true;migrationStatus.textContent='Переношу копию…';
  try{
   const r=await fetch('/api/migration',{method:'POST',headers:{'Content-Type':'application/json'},body:file});
   const result=await r.json();if(!r.ok)throw Error(result.error);
   const n=result.imported,m='Перенос завершён: занятий '+n.series+', покупок '+n.purchases+', личных задач '+n.tasks+', полученных '+n.incoming+', записок '+n.notes+'.';
   try{sessionStorage.setItem('shtab.migration.result',m)}catch{}
   location.reload();
  }catch(e){migrationStatus.textContent=e.message||'Не удалось перенести копию.'}
  finally{migrationBusy=false;importButton.disabled=false;render()}
 };
 try{
  const memo=sessionStorage.getItem('shtab.migration.result');
  if(memo){sessionStorage.removeItem('shtab.migration.result');migrationStatus.textContent=memo;$('#myData').open=true;void migrationCheck()}
 }catch{}


 $('#sample').onclick=()=>{if(!shared&&!unavailable()&&!cal.series.length){const value={...cal,...example(today())};write(value,'Учебный пример добавлен.',plus(value.term.start,3));}};
 $('#unsample').onclick=()=>{if(!shared&&!unavailable()){const n=structuredClone(cal);const demo=s=>s.startsWith('demo-');n.series=n.series.filter(s=>!demo(s.id));n.exceptions=n.exceptions.filter(s=>!demo(s.id));n.example=false;write(n,'Учебные пары удалены. Твои записи сохранены.');}};
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-cal]');if(!b||b.disabled)return;
  const kind=b.dataset.cal,[id,original]=b.dataset.ref.split('|');
  const n=cal.secondTerm?.series.some(x=>x.id===id)?2:1, s=section(cal,n).series.find(x=>x.id===id);if(!s)return;
  const row=rows(getDate()).find(r=>r.id===id&&r.original===original);
  if(['move','cancel'].includes(kind)&&row)dialog(kind,row,getDate(),n);
  if(kind==='restore')dialog(kind,{...s,original},getDate(),n);
  if(['edit','delete'].includes(kind))dialog(kind,s,getDate(),n);
 });
 function selectCalendar(next){
  if(role!=='andrey'||busy||scheduleDialog.open||shared===next)return;
  shared=next;ready=false;issue='';semester=1;lastDate='';cal=empty(today());revision=0;$('#calendarFeedback').textContent='';repaint();read();
 }
 $('#myCalendar').onclick=()=>selectCalendar(false);
 $('#marinaCalendar').onclick=()=>selectCalendar(true);
 let lastFocus=0;
 const refetch=()=>{if(document.visibilityState==='visible'&&Date.now()-lastFocus>1800){lastFocus=Date.now();read({quiet:true})}};
 document.addEventListener('visibilitychange',refetch);
 window.addEventListener('focus',refetch);
 return {render,rows,lessonActions,read,isReady:()=>ready&&!issue,canWrite:()=>!unavailable(),isShared:()=>shared,
  newLesson:date=>{
   const n=semesterOn(cal,date);
   if(!n&&date>cal.term.end&&!cal.secondTerm){semester=2;$('#calendar').open=true;render();dialog('term',null,date,2);return;}
   dialog('new',null,date,n||(date>cal.term.end&&cal.secondTerm?2:1));
  },editLesson:(date,id,original,kind)=>{
   const row=rows(date).find(r=>r.id===id&&r.original===original);if(!row)return;
   const n=semesterOn(cal,row.original)||1;
   if(kind==='edit'||kind==='delete')dialog(kind,row.object,date,n);
   else if(kind==='move'||kind==='cancel')dialog(kind,row,date,n);
  },purchases:()=>cal.purchases??[],changePurchases:(purchases,message,notifyPurchase)=>write({...cal,purchases},message,null,false,'purchase',notifyPurchase)};
}
