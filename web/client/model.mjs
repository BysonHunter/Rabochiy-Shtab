import {isDiffCredit,taskOccurrencesOn,lessonSlots,windowStart,windowEnd} from './calendar.mjs';
export const day0 = '2026-12-03';
export {lessonSlots,windowStart,windowEnd};
export const slotNumber=(start,end)=>lessonSlots.find(x=>x.start===start&&x.end===end)?.number??null;
export const lessons = [
 {id:'p1',date:day0,start:550,end:630,title:'Операционные системы',detail:'Лекция · 3 курс, КБ · ауд. 308'},
 {id:'p2',date:day0,start:720,end:800,title:'Операционные системы',detail:'Практика · 3 курс, КБ · ауд. 214'},
 {id:'p3',date:day0,start:900,end:980,title:'Разработка систем ИИ',detail:'Практика · Цифровые кафедры'},
 {id:'p4',date:'2026-12-04',start:600,end:680,title:'ИИ в логистике',detail:'Практика · учебная группа'}
];
export const seedTasks = [];
export const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export const shift=(date,n)=>{let d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export function agenda(date,tasks,events=lessons){return [...events.filter(e=>e.date===date).map(e=>({...e,type:'lesson'})),...tasks.flatMap(t=>taskOccurrencesOn(t,date)).filter(t=>t?.plan?.date===date).map(t=>({id:t.id,instanceDay:t.instanceDay,date,start:t.plan.start,end:t.plan.start+t.duration,title:t.title,detail:[t.project,t.from==='andrey'?'От Андрея':t.from==='marina'?'От Марины':''].filter(Boolean).join(' · '),from:t.from,repeat:t.repeat,combineLesson:t.combineLesson===true&&isDiffCredit(t.title),combineCredits:t.combineCredits===true&&isDiffCredit(t.title),done:t.done,type:'task'}))].sort((a,b)=>a.start-b.start)}
export function gaps(rows,begin=windowStart,end=windowEnd){let t=begin;const free=[];for(const e of [...rows].sort((a,b)=>a.start-b.start)){if(e.end<=t)continue;if(e.start>=end)break;if(e.start>t)free.push({start:t,end:e.start});t=Math.max(t,e.end)}if(t<end)free.push({start:t,end});return free}
export const withinLesson=(task,lesson)=>lesson.start<=task.start&&task.end<=lesson.end;
export const overlapsTime=(a,b)=>a.start<b.end&&a.end>b.start;
export const sameCreditStart=(a,b)=>a.id!==b.id&&a.start===b.start&&isDiffCredit(a.title)&&isDiffCredit(b.title)&&overlapsTime(a,b);
export const creditsCombined=(a,b)=>sameCreditStart(a,b)&&(a.combineCredits===true||b.combineCredits===true);
export const lessonTaskConflict=(lesson,task)=>overlapsTime(lesson,task)&&!(
 task.combineLesson===true&&isDiffCredit(task.title)&&withinLesson(task,lesson)
);
export function fits(tasks,id,date,start,events=lessons){
 const item=tasks.find(t=>t.id===id);
 if(!item||item.done||!Number.isInteger(start)||start<windowStart||start+item.duration>windowEnd)return false;
 const proposed={...item,start,end:start+item.duration};
 const booked=agenda(date,tasks.filter(t=>t.id!==id),[]);
 return !booked.some(t=>overlapsTime(t,proposed)&&!(proposed.combineCredits===true&&sameCreditStart(proposed,t)))&&!events.some(lesson=>lesson.date===date&&lessonTaskConflict(lesson,proposed));
}

export function availableMoveStart(tasks,item,date,start,events){
 const existing=agenda(date,tasks,[]);
 const valid=m=>{
  const candidate={...item,start:m,end:m+item.duration};
  return m>=windowStart&&candidate.end<=windowEnd&&
   !existing.some(t=>overlapsTime(t,candidate)&&!(candidate.combineCredits===true&&sameCreditStart(candidate,t)))&&
   !events.some(lesson=>lesson.date===date&&lessonTaskConflict(lesson,candidate));
 };
 if(valid(start))return start;
 const candidates=gaps([...events.filter(e=>e.date===date),...existing]).filter(g=>g.end-g.start>=item.duration);
 return candidates.find(g=>g.start>=start)?.start??candidates[0]?.start??null;
}
