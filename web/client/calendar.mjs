export const lessonSlots=Object.freeze([
 [480,570],[590,680],[690,780],[800,890],[900,990],[1000,1090],[1100,1190]
].map(([start,end],i)=>Object.freeze({number:i+1,start,end})));
// Planning can continue after the last class. Bell times stay fixed.
export const windowStart=lessonSlots[0].start, windowEnd=22*60;
export const ms=86400000;
export const dateOK=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const moscowZone='Europe/Moscow';
const moscowDateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:moscowZone,year:'numeric',month:'2-digit',day:'2-digit'});
const moscowTimeFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:moscowZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const today=(now=new Date())=>moscowDateFormat.format(now);
// The board keeps forward moves and allows bringing a future occurrence to today.
export const boardMoveDateAllowed=(from,to,current=today())=>dateOK(from)&&dateOK(to)&&
 (to===current?from>current:to>current&&to>from);
export const moscowTime=now=>moscowTimeFormat.format(now);
export const plus=(date,n)=>new Date(Date.parse(date)+n*ms).toISOString().slice(0,10);
export const dow=d=>(new Date(d).getUTCDay()+6)%7;
export const monday=d=>plus(d,-dow(d));
export const period=(term,d)=>Math.floor((Date.parse(monday(d))-Date.parse(monday(term.start)))/(7*ms));
export const empty=d=>({term:{start:monday(d),end:plus(monday(d),125)},series:[],exceptions:[],example:false});
export function sourceMatches(series,term,date){
 if(date<term.start||date>term.end||date<series.from)return false;
 if(series.repeat==='once')return date===series.from;
 if(dow(date)!==dow(series.from))return false;
 const a=period(term,date)%2;
 return series.repeat==='weekly'||(series.repeat==='odd'&&a===0)||(series.repeat==='even'&&a===1);
}
export const dateInTerm=(term,d)=>!!term&&d>=term.start&&d<=term.end;
export const semesterOn=(cal,d)=>dateInTerm(cal.term,d)?1:dateInTerm(cal.secondTerm?.term,d)?2:0;
export function suggestSecondTerm(term){
 const year=Number(term.start.slice(0,4))+(term.start.slice(5,7)>='07'?1:0);
 const start=[year+'-02-01',plus(term.end,1)].sort().at(-1);
 const summer=start.slice(0,4)+'-06-30';
 return {start,end:start<summer?summer:plus(start,125)};
}
export function events(cal,date){
 if(dateInTerm(cal.secondTerm?.term,date))return events(cal.secondTerm,date);
 const rows=[],smap=new Map(cal.series.map(x=>[x.id,x]));
 const key=new Map(cal.exceptions.map(e=>[e.id+'|'+e.original,e]));
 function row(s,original,extra){return {...s,...extra,id:s.id,original,object:s};}
 for(const s of cal.series){
  if(sourceMatches(s,cal.term,date)&&!key.has(s.id+'|'+date))rows.push(row(s,date,{date}));
 }
 for(const e of cal.exceptions){
  const s=smap.get(e.id);if(!s||!sourceMatches(s,cal.term,e.original))continue;
  if(e.kind==='move'&&e.date===date)rows.push(row(s,e.original,{date,start:e.start,end:e.end,room:e.room,title:e.title??s.title,group:e.group??s.group,moved:e.date!==e.original||e.start!==s.start||e.end!==s.end,edited:true}));
 }
 return rows.sort((a,b)=>a.start-b.start||a.end-b.end);
}
export function example(date){
 const t=empty(date),thu=plus(monday(date),3),fri=plus(monday(date),4);
 return {...t,example:true,series:[
  {id:'demo-1',title:'Операционные системы',group:'3 курс, КБ · лекция',room:'308',from:thu,repeat:'weekly',start:550,end:630},
  {id:'demo-2',title:'Операционные системы',group:'3 курс, КБ · практика',room:'214',from:thu,repeat:'odd',start:720,end:800},
  {id:'demo-3',title:'Разработка систем ИИ',group:'Цифровые кафедры',room:'С-204',from:thu,repeat:'weekly',start:900,end:980},
  {id:'demo-4',title:'ИИ в логистике',group:'Практика',room:'207',from:fri,repeat:'even',start:600,end:680}
 ]};
}
export function overlaps(rows,start,end){return rows.some(r=>start<r.end&&end>r.start)}
const idOK=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(v);
const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f]/.test(v);
const interval=(s,e)=>Number.isInteger(s)&&Number.isInteger(e)&&s>=0&&s<e&&e<1440;
function cleanLessonCatalog(catalog){
 if(!catalog||typeof catalog!=='object'||Array.isArray(catalog))throw Error('Проверь списки дисциплин и групп.');
 const clean=(items,size,label,isGroup)=>{
  if(!Array.isArray(items)||items.length>200)throw Error(label+': допускается не более 200 строк.');
  const seen=new Set(), out=[];
  for(const entry of items){
   if(typeof entry!=='string')throw Error('Проверь названия: '+label.toLowerCase()+'.');
   const name=entry.trim().normalize('NFC');
   if(!name)continue;
   if(!str(name,size))throw Error(label+': в названии не более '+size+' символов.');
   if(isGroup&&name.includes(','))throw Error('В названии группы не должно быть запятой: это разделитель групп в занятии.');
   const key=name.toLocaleLowerCase('ru').replace(/\s+/gu,' ');
   if(!seen.has(key)){seen.add(key);out.push(name);}
  }
  return out;
 };
 return {disciplines:clean(catalog.disciplines,110,'Дисциплины',false),groups:clean(catalog.groups,100,'Группы',true)};
}
function cleanPurchaseItems(p){
 if(p.items===undefined)return {};
 if(!Array.isArray(p.items)||p.items.length<1||p.items.length>20)err('В чек-листе должно быть от 1 до 20 пунктов.');
 const items=p.items.map(item=>{
  if(!item||!str(item.title,100)||!item.title.trim()||typeof item.done!=='boolean')err('Проверь пункты: до 100 символов на каждый.');
  return {title:item.title.trim(),done:item.done};
 });
 if(new TextEncoder().encode(JSON.stringify(items)).length>3000)err('Сократи названия пунктов.');
 return {items,done:items.every(item=>item.done)};
}
export function validate(x){
 const err=msg=>{throw new Error(msg)};
 if(!x||!x.term||!dateOK(x.term.start)||!dateOK(x.term.end)||x.term.start>x.term.end||(Date.parse(x.term.end)-Date.parse(x.term.start))/ms>366)err('Проверь даты семестра (не более 367 календарных дней).');
 if(!Array.isArray(x.series)||!Array.isArray(x.exceptions)||x.series.length>200||x.exceptions.length>600)err('Слишком много записей в календаре.');
 const term={start:x.term.start,end:x.term.end}, items=new Map(), seen=new Set();
 const series=x.series.map(s=>{
  if(!s||!idOK(s.id)||items.has(s.id)||!str(s.title,110)||!s.title.trim()||!str(s.group,100)||!str(s.room,60)||!dateOK(s.from)||s.from<term.start||s.from>term.end||!['once','weekly','odd','even'].includes(s.repeat)||!interval(s.start,s.end))err('Проверь название, дату и время занятия. Начало должно быть раньше окончания.');
  const row={id:s.id,title:s.title.trim(),group:s.group.trim(),room:s.room.trim(),from:s.from,repeat:s.repeat,start:s.start,end:s.end};items.set(row.id,row);return row;
 });
 const exceptions=x.exceptions.map(e=>{
  if(!e||!items.has(e.id)||!dateOK(e.original)||!sourceMatches(items.get(e.id),term,e.original)||!['cancel','move'].includes(e.kind)||seen.has(e.id+'|'+e.original))err('Исходное занятие для переноса или отмены не найдено.');
  seen.add(e.id+'|'+e.original);
  const a={id:e.id,original:e.original,kind:e.kind};
  if(e.kind==='move'){
   if(!dateOK(e.date)||e.date<term.start||e.date>term.end||!interval(e.start,e.end)||!str(e.room,60))err('Перенос должен быть внутри семестра. Проверь время и аудиторию.');
   Object.assign(a,{date:e.date,start:e.start,end:e.end,room:e.room.trim()});
   if(e.title!==undefined){if(!str(e.title,110)||!e.title.trim())err('Укажи название занятия.');a.title=e.title.trim()}
   if(e.group!==undefined){if(!str(e.group,100))err('Проверь название группы.');a.group=e.group.trim()}
  }
  return a;
 });
 const purchases=x.purchases??[];
 if(!Array.isArray(purchases)||purchases.length>300)err('В списке покупок может быть не больше 300 позиций.');
 const unique=new Set();
 const clean={term,series,exceptions,example:x.example===true,purchases:purchases.map(p=>{
  if(!p||!idOK(p.id)||unique.has(p.id)||!str(p.title,120)||!p.title.trim()||typeof p.done!=='boolean'||(p.forOther!==undefined&&typeof p.forOther!=='boolean'))err('Проверь название, состояние или получателя покупки.');
  if(p.plan!==undefined&&(!p.plan||!dateOK(p.plan.date)||!Number.isInteger(p.plan.start)||p.plan.start<windowStart||p.plan.start>=windowEnd))err('Проверь время покупки в плане.');
  unique.add(p.id);return {id:p.id,title:p.title.trim(),done:p.done,...cleanPurchaseItems(p),...(p.forOther?{forOther:true}:{}),...(['andrey','marina'].includes(p.receivedFrom)?{receivedFrom:p.receivedFrom}:{}),...(p.plan?{plan:{date:p.plan.date,start:p.plan.start}}:{})};
 })};
 if (x.secondTerm !== undefined) {
    const second=x.secondTerm;
    if(!second||!Array.isArray(second.series)||!Array.isArray(second.exceptions))err('Проверь данные второго семестра.');
    const two=validate({term:second.term,series:second.series,exceptions:second.exceptions,example:false});
    if(two.term.start<=term.end)err('Второй семестр должен начинаться после окончания первого.');
    if(two.series.some(s=>items.has(s.id)))err('Одно правило занятий не может принадлежать двум семестрам.');
    clean.secondTerm={term:two.term,series:two.series,exceptions:two.exceptions};
  }
  if(x.lessonCatalog!==undefined)clean.lessonCatalog=cleanLessonCatalog(x.lessonCatalog);
  if(typeof x.taskReset==='string'&&/^[a-f0-9-]{36}$/.test(x.taskReset))clean.taskReset=x.taskReset;
 return clean;
}

export function isDiffCredit(title){
 return typeof title==='string'&&/(?:^|[^\p{L}])(?:дифф?[\s.\u2010-\u2015-]*зач[её]т|дифференцированн\p{L}*\s+зач[её]т)/iu.test(title);
}
export function validateInboxTask(x, sending=false){
 if(!x||!str(x.title,100)||!x.title.trim()||!str(x.project,60)||!x.project.trim()||
  !Number.isInteger(x.duration)||x.duration<5||x.duration>540||!(x.due===''||dateOK(x.due)))throw Error('Проверь название, длительность и дедлайн задачи.');
 const result={title:x.title.trim(),project:x.project.trim(),duration:x.duration,due:x.due,done:false};
 if(isDiffCredit(result.title)){
  if(x.combineLesson===true)result.combineLesson=true;
  if(x.combineCredits===true)result.combineCredits=true;
 }
 const rule=validateReminderRepeat(x.repeat,x.repeat?.count);
 if(rule)result.repeat=rule;
 if(sending)return result;
 if(typeof x.done!=='boolean')throw Error('Проверь состояние задачи.');
 result.done=rule?false:x.done;
 if(!rule&&x.hiddenDue===x.due&&dateOK(x.due))result.hiddenDue=x.due;
 if(x.plan!=null){
  if(!dateOK(x.plan.date)||(rule&&x.plan.date!==rule.start)||!Number.isInteger(x.plan.start)||x.plan.start<windowStart||x.plan.start+x.duration>windowEnd)throw Error('Проверь дату и время задачи.');
  result.plan={date:x.plan.date,start:x.plan.start};
 }
 if(rule&&x.occurrences!=null){
  if(typeof x.occurrences!=='object'||Array.isArray(x.occurrences)||Object.keys(x.occurrences).length>5000)throw Error('Проверь изменения отдельных повторов.');
  const states={};
  for(const [day,state] of Object.entries(x.occurrences)){
   if(!dateOK(day)||!taskRepeatsOn(rule,day,true)||!state||typeof state!=='object'||Array.isArray(state))throw Error('Не найдена дата повторения.');
   const v={};
   if(state.done===true)v.done=true;
   if(state.hidden===true)v.hidden=true;
   if(Object.hasOwn(state,'movedTo')){
    if(!dateOK(state.movedTo)||state.movedTo===day)throw Error('Проверь дату переноса задачи.');
    v.movedTo=state.movedTo;
   }
   if(Object.hasOwn(state,'start')){
    if(state.start!==null&&(!Number.isInteger(state.start)||state.start<windowStart||state.start+x.duration>windowEnd))throw Error('Проверь время отдельного повтора.');
    v.start=state.start;
   }
   if(Object.keys(v).length)states[day]=v;
  }
  if(Object.keys(states).length)result.occurrences=states;
 }
 return result;
}

export const taskRepeatLabels=Object.freeze({
 once:'Один раз',daily:'Каждый день',weekly:'Каждую неделю',monthly:'Каждый месяц',yearly:'Раз в год',custom:'Выбрать следующую дату повторения'
});
export function validateTaskRepeat(rule){
 if(rule==null||rule.kind==='once')return null;
 if(!['daily','weekly','monthly','yearly','custom'].includes(rule.kind)||!dateOK(rule.start))throw Error('Укажи первую дату и период повторения.');
 if(rule.kind==='custom'){
  if(!dateOK(rule.next)||rule.next<=rule.start)throw Error('Следующая дата должна быть позже первой.');
  return {kind:rule.kind,start:rule.start,next:rule.next};
 }
 return {kind:rule.kind,start:rule.start};
}
export function taskRepeatsOn(rule,day,ignoreLimit=false){
 if(!rule||day<rule.start)return false;
 if(!ignoreLimit&&rule.count!=null&&(!dateOK(day)||reminderPeriodIndex(rule,day)>=rule.count))return false;
 if(day===rule.start)return true;
 if(rule.kind==='custom')return day===rule.next;
 if(rule.kind==='daily')return true;
 if(rule.kind==='weekly')return dow(day)===dow(rule.start);
 if(rule.kind!=='monthly'&&rule.kind!=='yearly')return false;
 if(rule.kind==='yearly'&&day.slice(5,7)!==rule.start.slice(5,7))return false;
 const year=Number(day.slice(0,4)),month=Number(day.slice(5,7)),last=new Date(Date.UTC(year,month,0)).getUTCDate();
 return Number(day.slice(8))===Math.min(last,Number(rule.start.slice(8)));
}
export function taskOccurrence(task,day,instanceDay=day){
 if(!task.repeat)return task;
 if(!taskRepeatsOn(task.repeat,instanceDay))return null;
 const state=task.occurrences?.[instanceDay];
 if((state?.movedTo??instanceDay)!==day)return null;
 const start=state&&Object.hasOwn(state,'start')?state.start:task.plan?.start;
 return {...task,instanceDay,due:day,done:state?.done===true,hiddenOnDay:state?.hidden===true,plan:!state?.hidden&&Number.isInteger(start)?{date:day,start}:undefined};
}
export function taskOccurrencesOn(task,day){
 const own=taskOccurrence(task,day);
 if(!task.repeat)return [own];
 return [...(own?[own]:[]),...Object.entries(task.occurrences??{}).filter(([,state])=>state.movedTo===day).map(([original])=>taskOccurrence(task,day,original)).filter(Boolean)];
}
export function updateTaskOccurrence(task,day,patch){
 if(!taskRepeatsOn(task.repeat,day))return task;
 const occurrences={...task.occurrences}, entry={...occurrences[day],...patch};
 if(!entry.done)delete entry.done;
 if(!entry.hidden)delete entry.hidden;
 if(!entry.movedTo)delete entry.movedTo;
 if(!Object.hasOwn(entry,'start')||entry.start===(task.plan?.start??null))delete entry.start;
 if(Object.keys(entry).length)occurrences[day]=entry;else delete occurrences[day];
 return {...task,occurrences};
}

export function removeTaskFromDay(task,day,instanceDay=day){
 if(task.repeat)return updateTaskOccurrence(task,instanceDay,{start:null,hidden:true});
 const next={...task};
 if(next.plan?.date===day)delete next.plan;
 if(next.due===day)next.hiddenDue=day;
 return next;
}
export function moveTaskToDay(task,day,to,start,instanceDay=day){
 if(!boardMoveDateAllowed(day,to))throw Error('Выбери будущую дату позже исходной или перенеси событие на сегодня.');
 const occurrence=taskOccurrence(task,day,instanceDay);
 if(!occurrence||occurrence.hiddenOnDay||(!task.repeat&&occurrence.plan?.date!==day))throw Error('Задачи уже нет в этом дне.');
 if(occurrence.plan&&!Number.isInteger(start))throw Error('Для задачи нужно свободное время.');
 if(task.repeat)return updateTaskOccurrence(task,instanceDay,{movedTo:to===instanceDay?null:to,start,hidden:false});
 return {...task,plan:{date:to,start}};
}
const periodicReminderKinds=['daily','weekly','monthly','yearly'];
export function validateReminderRepeat(rule,count){
 const normalized=validateTaskRepeat(rule);
 if(count==null||count==='')return normalized;
 if(!periodicReminderKinds.includes(normalized?.kind)||!Number.isSafeInteger(count)||count<1||count>999)
  throw Error('Количество появлений: целое число от 1 до 999 или без ограничения.');
 if(!dateOK(reminderPeriodDate(normalized,count-1)))throw Error('Последняя дата выходит за пределы календаря. Уменьши количество появлений.');
 return {...normalized,count};
}
function reminderPeriodIndex(rule,day){
 if(rule.kind==='daily'||rule.kind==='weekly')
  return Math.floor((Date.parse(day)-Date.parse(rule.start))/(ms*(rule.kind==='weekly'?7:1)));
 const year=Number(day.slice(0,4))-Number(rule.start.slice(0,4));
 return rule.kind==='yearly'?year:12*year+Number(day.slice(5,7))-Number(rule.start.slice(5,7));
}
function reminderPeriodDate(rule,i){
 if(rule.kind==='daily'||rule.kind==='weekly')return plus(rule.start,i*(rule.kind==='weekly'?7:1));
 const [year,month,day]=rule.start.split('-').map(Number);
 const first=new Date(Date.UTC(year,month-1+(rule.kind==='yearly'?i*12:i),1));
 const y=first.getUTCFullYear(),m=first.getUTCMonth();
 return new Date(Date.UTC(y,m,Math.min(day,new Date(Date.UTC(y,m+1,0)).getUTCDate()))).toISOString().slice(0,10);
}
export function reminderRepeatsOn(rule,day){
 return dateOK(day)&&taskRepeatsOn(rule,day)&&(rule.count==null||reminderPeriodIndex(rule,day)<rule.count);
}
export function reminderInstanceOnDay(reminder,day,instanceDay=day){
 return reminder.repeat?reminderRepeatsOn(reminder.repeat,instanceDay)&&(reminder.moves?.[instanceDay]??instanceDay)===day&&!reminder.skipped?.includes(instanceDay):reminder.day===day&&instanceDay===day;
}
export function reminderInstancesOnDay(reminder,day){
 return [day,...Object.entries(reminder.moves??{}).filter(([,target])=>target===day).map(([day])=>day)]
  .filter(instanceDay=>reminderInstanceOnDay(reminder,day,instanceDay));
}
export function reminderOnDay(reminder,day){
 return reminderInstancesOnDay(reminder,day).length>0;
}
export function reminderOccurrenceAt(day,clock=''){
 return Date.parse(day+'T'+(clock||'00:00')+':00+03:00');
}
// A skipped or moved occurrence still counts toward the series limit. Moved
// dates are considered separately and may fall after the last nominal date.
function reminderDates(reminder){
 const r=reminder.repeat;
 const moved=Object.entries(reminder.moves??{}).filter(([origin,target])=>reminderInstanceOnDay(reminder,target,origin)).map(([,target])=>target);
 return {r,moved,nominal:d=>reminderInstanceOnDay(reminder,d),limit:r.count??Infinity};
}
export function reminderLatest(reminder,now){
 if(!reminder.repeat)return Number.isFinite(reminder.at)&&reminder.at<=now?reminder.at:null;
 const {r,moved,nominal,limit}=reminderDates(reminder), day=today(new Date(now)), clock=reminder.time||'';
 const due=reminderOccurrenceAt(day,clock)>now?plus(day,-1):day;
 let latest=moved.filter(d=>d<=due).sort().at(-1)??'';
 if(r.kind==='custom'){
  const best=[r.start,r.next,latest].filter(d=>d&&d<=due&&(d===latest||nominal(d))).sort().at(-1);
  return best?reminderOccurrenceAt(best,clock):null;
 }
 const safeDue=due>'2099-12-31'?'2099-12-31':due;
 for(let i=Math.min(limit-1,reminderPeriodIndex(r,safeDue));i>=0;i--){
  const d=reminderPeriodDate(r,i);
  if(d<=latest)break;
  if(d<=due&&nominal(d)){latest=d;break;}
 }
 return latest?reminderOccurrenceAt(latest,clock):null;
}
export function reminderNextDay(reminder,now){
 if(!reminder.repeat)return reminder.day||'';
 const {r,moved,nominal,limit}=reminderDates(reminder), day=today(new Date(now));
 let next=moved.filter(d=>d>=day).sort()[0]??'';
 if(r.kind==='custom')return [r.start,r.next,next].filter(d=>d>=day&&(d===next||nominal(d))).sort()[0]??'';
 for(let i=Math.max(0,reminderPeriodIndex(r,day));i<limit;i++){
  const d=reminderPeriodDate(r,i);
  if(!dateOK(d)||next&&d>=next)break;
  if(d>=day&&nominal(d))return d;
 }
 return next;
}

