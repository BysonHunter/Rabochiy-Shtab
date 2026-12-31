// Read-only analysis for Atlas. No network, persistence, HTML or writes.
// Time is Moscow calendar ISO day and integer minutes, same as calendar.mjs.
import {dateOK,monday,plus,taskOccurrencesOn,reminderInstancesOnDay,windowStart as defaultStart,windowEnd as defaultEnd} from './calendar.mjs';
import {creditsCombined,lessonTaskConflict} from './model.mjs';
const list = x => Array.isArray(x)?x:[];
const counts = () => ({lesson:0,task:0,reminder:0,purchase:0,deadline:0,google:0,birthday:0});
const doneStats = (done,total) => ({done,total,rate:total?done/total:null});
const dayOf = (value) => dateOK(value)?value:'';
const text = v => typeof v==='string'?v:'';
const name = (v,alt='') => text(v).trim()||alt;
const bounded = (n,min,max,fallback) => Number.isInteger(n)&&n>=min&&n<=max?n:fallback;
const isDone = p => Array.isArray(p?.items)&&p.items.length?p.items.every(i=>i.done===true):p?.done===true;
const occurrence = (t,d) => taskOccurrencesOn(t,d).filter(o=>o&&!o.hiddenOnDay);
const span = t => Number.isInteger(t.start)&&Number.isInteger(t.end)&&t.end>t.start;
const sum = (arr,key) => arr.reduce((n,x)=>n+x[key],0);

function mergeIntervals(rows,begin,end) {
 const merged=[];
 for(const raw of rows.filter(span).map(r=>({start:Math.max(begin,r.start),end:Math.min(end,r.end)})).filter(span).sort((a,b)=>a.start-b.start||a.end-b.end)){
  const prev=merged.at(-1);
  if(prev&&prev.end>=raw.start)prev.end=Math.max(prev.end,raw.end);else merged.push(raw);
 }
 return merged;
}
function freeIntervals(rows,begin,end) {
 const free=[];let cursor=begin;
 for(const row of mergeIntervals(rows,begin,end)){
  if(cursor<row.start)free.push({start:cursor,end:row.start,duration:row.start-cursor});
  cursor=row.end;
 }
 if(cursor<end)free.push({start:cursor,end,duration:end-cursor});
 return free;
}
function overlap(a,b){return a.start<b.end&&a.end>b.start;}
function conflicts(rows){
 const timed=rows.filter(span).sort((a,b)=>a.start-b.start||a.end-b.end);let count=0;
 for(let i=0;i<timed.length;i++)for(let j=i+1;j<timed.length&&timed[j].start<timed[i].end;j++){
  const a=timed[i],b=timed[j];
  if(!overlap(a,b))continue;
  if(a.type==='task'&&b.type==='task'&&creditsCombined(a,b))continue;
  if(a.type==='lesson'&&b.type==='task'&&!lessonTaskConflict(a,b))continue;
  if(a.type==='task'&&b.type==='lesson'&&!lessonTaskConflict(b,a))continue;
  count++;
 }
 return count;
}
function analyseDay(day,tasks,reminders,purchases,lessonsOn,externalOn,begin,end,minGap){
 const n=counts(),timed=[],unplanned=[],completionEntries=new Map();let done=0,total=0;
 for(const e of list(lessonsOn(day))){
  n.lesson++;if(span(e))timed.push({...e,type:'lesson'});
 }
 for(const task of tasks)for(const t of occurrence(task,day)){
  const planned=t.plan?.date===day,deadline=!t.repeat&&t.due===day&&t.hiddenDue!==day&&!planned,periodic=!!t.repeat;
  if(!planned&&!deadline&&!periodic)continue;
  if(planned||periodic)n.task++;else if(deadline)n.deadline++;
  completionEntries.set(JSON.stringify(['task',t.id,t.repeat?t.instanceDay:null]),t.done===true);
  total++;if(t.done===true)done++;
  if(planned&&Number.isInteger(t.plan.start)&&Number.isInteger(t.duration)&&t.duration>0)timed.push({...t,start:t.plan.start,end:t.plan.start+t.duration,type:'task'});
  if(periodic&&!planned&&!t.done)unplanned.push(t);
 }
 for(const reminder of reminders)for(const inst of reminderInstancesOnDay(reminder,day)){
  n.reminder++;total++;const completed=reminder.completed?.includes(inst)===true;completionEntries.set(JSON.stringify(['reminder',reminder.id,inst]),completed);if(completed)done++;
 }
 for(const purchase of purchases)if(purchase.plan?.date===day){
  n.purchase++;total++;const completed=isDone(purchase);completionEntries.set(JSON.stringify(['purchase',purchase.id]),completed);if(completed)done++;
 }
 for(const e of list(externalOn(day))){
  const kind=e.type==='birthday'?'birthday':e.type==='google'?'google':null;
  if(!kind)continue;n[kind]++;
  if(kind==='google'&&!e.allDay&&span(e))timed.push({...e,type:'google'});
 }
 const free=freeIntervals(timed,begin,end),freeMinutes=sum(free,'duration');
 return {date:day,scheduledMinutes:end-begin-freeMinutes,freeMinutes,longestGap:Math.max(0,...free.map(x=>x.duration)),windows:free.filter(w=>w.duration>=minGap),counts:n,completion:doneStats(done,total),conflicts:conflicts(timed),timed,unplanned,completionEntries};
}
/**
 * Weekly metrics use union of timed intervals, not a sum of overlapping durations.
 * Completed planned tasks retain their scheduled time. Reminders/purchases are
 * markers without duration in the current data model; whole-day Google items
 * and birthdays are counted but do not claim minutes.
 * Suggestions are tentative, mutually non-overlapping, and never write changes.
 * Caller must provide only the active authorized profile and loaded datasets.
 */
export function weeklyAnalysis({date,today:current,nowMinute,tasks=[],reminders=[],purchases=[],lessonsOn=()=>[],externalOn=()=>[],windowStart=defaultStart,windowEnd=defaultEnd,minGap=15,maxSuggestions=12}={}){
 if(!dateOK(date)||!dateOK(current))throw new TypeError('Expected Moscow date and today as YYYY-MM-DD');
 if(!Number.isInteger(windowStart)||!Number.isInteger(windowEnd)||windowStart<0||windowEnd>1440||windowEnd<=windowStart)throw new RangeError('Invalid day boundaries');
 minGap=bounded(minGap,1,1440,15);maxSuggestions=bounded(maxSuggestions,0,50,12);
 tasks=list(tasks);reminders=list(reminders);purchases=list(purchases);
 const start=monday(date),end=plus(start,6);
 const days=Array.from({length:7},(_,i)=>analyseDay(plus(start,i),tasks,reminders,purchases,lessonsOn,externalOn,windowStart,windowEnd,minGap));
 const weeklyCompletion=new Map(days.flatMap(d=>[...d.completionEntries]));
 const totals={scheduledMinutes:sum(days,'scheduledMinutes'),freeMinutes:sum(days,'freeMinutes'),capacityMinutes:7*(windowEnd-windowStart),counts:counts(),completion:doneStats([...weeklyCompletion.values()].filter(Boolean).length,weeklyCompletion.size),conflicts:sum(days,'conflicts')};
 for(const d of days)for(const k of Object.keys(totals.counts))totals.counts[k]+=d.counts[k];
 const undated=tasks.filter(t=>!t.repeat&&!t.done&&!t.plan);
 const overdue=tasks.filter(t=>!t.repeat&&!t.done&&dateOK(t.due)&&t.due<current);
 const backlog={tasks:undated.length,reminders:reminders.filter(r=>!r.repeat&&!r.day&&!r.completedUnscheduled).length,purchases:purchases.filter(p=>!isDone(p)&&!p.plan).length,overdue:overdue.length};
 // Keep suggestions out of historical dates, reserve today's elapsed time
 // conservatively, and don't propose today's slots when nowMinute is unknown.
 const minute=bounded(nowMinute,0,1440,1440);
 const freeByDay=new Map(days.filter(d=>d.date>=current).map(d=>[d.date,freeIntervals(d.timed,d.date===current?Math.max(windowStart,Math.ceil(minute/5)*5):windowStart,windowEnd)]));
 const candidates=[...undated.map(t=>({...t,eligible:''})),...days.filter(d=>d.date>=current).flatMap(d=>d.unplanned.map(t=>({...t,eligible:d.date})))].filter(t=>Number.isInteger(t.duration)&&t.duration>0&&typeof t.id==='string');
 candidates.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||b.duration-a.duration||a.id.localeCompare(b.id)||text(a.instanceDay).localeCompare(text(b.instanceDay)));
 const suggestions=[];
 for(const t of candidates){
  if(suggestions.length>=maxSuggestions)break;
  let found=false;
  for(const [d,windows] of freeByDay){
   if(t.eligible&&d!==t.eligible)continue;
   for(let i=0;i<windows.length;i++){
    const w=windows[i],clock=Math.ceil(w.start/5)*5,endAt=clock+t.duration;
    if(endAt>w.end)continue;
    suggestions.push({taskId:t.id,instanceDay:t.instanceDay??null,title:t.title,project:t.project,duration:t.duration,date:d,start:clock,end:endAt,due:t.due||'',late:!!t.due&&d>t.due});
    windows.splice(i,1,...(clock>w.start?[{start:w.start,end:clock,duration:clock-w.start}]:[]),...(w.end>endAt?[{start:endAt,end:w.end,duration:w.end-endAt}]:[]));
    found=true;break;
   }
   if(found)break;
  }
 }
 return {start,end,days:days.map(({timed,unplanned,completionEntries,...d})=>d),totals,suggestions,backlog};
}
const normalize = v => text(v).normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const digits = s => text(s).replace(/\D/g,'');
const phoneVariants = phone => {
 const d=digits(phone);return d.length===11&&/^[78]/.test(d)?[d,(d[0]==='7'?'8':'7')+d.slice(1)]:[d];
};
const join = (...a) => a.filter(Boolean).join(' · ');
const dateText = d => dateOK(d)?d.split('-').reverse().join('.'):'';
function searchRecords(data){
 const rows=[];
 const add=(kind,item,title,detail,done,date,extra='',phone='')=>{
  if(!item||typeof item!=='object')return;
  rows.push({kind,id:text(item.id),title:name(title),detail:detail||'',done,date:dayOf(date),extra:join(extra,dateText(date)),phone});
 };
 for(const t of list(data.tasks))add('task',t,t.title,t.project,t.done===true,t.plan?.date||t.due||t.repeat?.start,join(t.due,t.repeat?.start,dateText(t.due)));
 for(const r of list(data.reminders))add('reminder',r,r.title,r.time,!r.repeat&&(r.day?r.completed?.includes(r.day)===true:r.completedUnscheduled===true),r.day||r.repeat?.start);
 for(const p of list(data.purchases))add('purchase',p,p.title,list(p.items).map(i=>i.title).join(', '),isDone(p),p.plan?.date);
 for(const n of list(data.notes)){
  let body=text(n.text).trim();add('note',n,body.split(/\r?\n/)[0].slice(0,100)||'Рукописная записка',body.slice(0,180),null,text(n.updatedAt).slice(0,10),body);
 }
 for(const c of list(data.contacts))add('contact',c,c.name,join(c.phone,c.tag,c.email,c.telegram),null,'',join(c.note,c.birthday),c.phone);
 for(const l of list(data.lessons))add('lesson',l,l.title,join(l.group,l.room,l.detail),null,l.date||l.from);
 return rows;
}
/** Search only records passed by caller; no persistence, fetch, or side-effects. */
export function searchAtlas(data={},query='',{limit=50,kinds,includeDone=true}={}){
 const q=text(query).trim().slice(0,300),normalized=normalize(q),terms=[...new Set(normalized.split(' ').filter(Boolean))];
 if(!terms.length)return [];
 limit=bounded(limit,1,200,50);
 const categorySet=Array.isArray(kinds)?new Set(kinds):null;
 const phoneQuery=/^[+\d\s().-]+$/.test(q)&&digits(q).length>=4?digits(q):'';
 const out=[];
 for(const r of searchRecords(data)){
  if(!r.title||!r.id||categorySet&&!categorySet.has(r.kind)||!includeDone&&r.done===true)continue;
  const title=normalize(r.title),body=normalize(join(r.detail,r.extra,r.date)),full=join(title,body),phoneMatch=phoneQuery&&r.kind==='contact'&&phoneVariants(r.phone).some(p=>p.includes(phoneQuery));
  if(!phoneMatch&&!terms.every(t=>full.includes(t)))continue;
  let score=phoneMatch?60:0;
  if(title===normalized)score+=100;
  else if(title.startsWith(normalized))score+=50;
  else if(title.includes(normalized))score+=30;
  if(body.includes(normalized))score+=10;
  for(const term of terms)score+=title.split(' ').some(w=>w===term)?12:title.includes(term)?6:2;
  const {extra,phone,...visible}=r;
  out.push({...visible,score});
 }
 return out.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'ru')||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id)).slice(0,limit);
}

