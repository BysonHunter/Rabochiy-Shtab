import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyAnalysis,searchAtlas} from '../client/atlas-analysis.mjs';
import {events,validate,empty} from '../client/calendar.mjs';
const a='2026-12-28', b='2026-12-29', c='2026-12-30', d='2026-12-31';
const task=(id,props={})=>({id,title:'Задача '+id,project:'Проект',duration:60,due:'',done:false,...props});
const base={date:d,today:d,nowMinute:9*60+2};
const lesson=(day,start,end,title='Лекция')=>({date:day,id:'l',title,start,end});
const run=(opts={})=>weeklyAnalysis({...base,...opts});
test('Monday through Sunday and exact workday capacity',()=>{
 const x=run();assert.equal(x.start,a);assert.equal(x.end,'2027-01-03');assert.equal(x.days.length,7);assert.equal(x.totals.capacityMinutes,7*14*60);assert.equal(x.totals.freeMinutes,x.totals.capacityMinutes);assert.equal(x.totals.completion.rate,null);
});
test('Use actual second-semester and move-aware calendar model',()=>{
 const cal=validate({...empty(a),term:{start:'2026-12-01',end:'2026-12-20'},secondTerm:{term:{start:a,end:'2027-05-01'},series:[{id:'p',title:'Пара',group:'Группа',room:'Ауд.',from:a,repeat:'weekly',start:480,end:570}],exceptions:[{id:'p',original:a,kind:'move',date:b,start:600,end:690,room:'Ауд.'}]}});
 const x=run({lessonsOn:d=>events(cal,d)});assert.equal(x.days[0].counts.lesson,0);assert.equal(x.days[1].counts.lesson,1);assert.equal(x.days[1].scheduledMinutes,90);
});
test('Union of overlapping time, clipping, and actual conflicts',()=>{
 const x=run({lessonsOn:day=>day===d?[lesson(day,450,600),lesson(day,570,630)]:[],tasks:[task('t',{plan:{date:d,start:600}})],externalOn:day=>day===d?[{type:'google',allDay:false,start:650,end:700},{type:'google',allDay:true,start:null,end:null},{type:'birthday',allDay:true,start:null,end:null}]:[]});
 const day=x.days[3];assert.equal(day.scheduledMinutes,220);assert.equal(day.freeMinutes,620);assert.equal(day.conflicts,3);assert.equal(day.counts.google,2);assert.equal(day.counts.birthday,1);assert.equal(day.longestGap,620);
});
test('Permitted merged credits do not generate false conflicts',()=>{
 const x=run({lessonsOn:day=>day===d?[lesson(day,600,700)]:[],tasks:[task('x',{title:'Дифзачёт',combineLesson:true,combineCredits:true,plan:{date:d,start:600}}),task('y',{title:'Дифференцированный зачёт',combineLesson:true,plan:{date:d,start:600}})]});
 assert.equal(x.days[3].conflicts,0);assert.equal(x.days[3].scheduledMinutes,100);
});
test('Date-specific recurrence and moved/hidden occurrences',()=>{
 const x=run({tasks:[task('rep',{repeat:{kind:'daily',start:a},plan:{date:a,start:600},occurrences:{[a]:{movedTo:b,done:true},[b]:{hidden:true},[c]:{done:true}}})],reminders:[{id:'r',title:'Дело',repeat:{kind:'daily',start:a,count:3},moves:{[a]:b},skipped:[b],completed:[a]}]});
 assert.equal(x.days[0].counts.task,0);assert.equal(x.days[1].counts.task,1);assert.equal(x.days[1].completion.done,2);assert.equal(x.days[1].counts.reminder,1);assert.equal(x.days[2].counts.reminder,1);assert.equal(x.days[3].counts.reminder,0);
});
test('A dated deadline and planned instance of same task not double counted in weekly completion',()=>{
 const x=run({tasks:[task('t',{plan:{date:b,start:600},due:c,done:true})]});assert.equal(x.days[1].counts.task,1);assert.equal(x.days[2].counts.deadline,1);assert.equal(x.totals.completion.total,1);assert.equal(x.totals.completion.done,1);
});
test('Markers without duration and purchase checklist states',()=>{
 const x=run({reminders:[{id:'r',title:'Дело',day:d,time:'09:00',completed:[d]}],purchases:[{id:'p',title:'Покупка',done:false,plan:{date:d,start:600},items:[{title:'Молоко',done:true},{title:'Хлеб',done:false}]}]});
 const day=x.days[3];assert.equal(day.scheduledMinutes,0);assert.equal(day.counts.purchase,1);assert.equal(day.completion.total,2);assert.equal(day.completion.done,1);
});
test('Suggest non-overlapping free windows after now; never modify input',()=>{
 const tasks=[task('a',{duration:30,due:d}),task('b',{duration:60,due:d}),task('p',{plan:{date:d,start:600}}),task('completed',{done:true,due:d})];
 const frozen=JSON.stringify(tasks);
 const x=run({tasks,externalOn:day=>day===d?[{type:'google',start:550,end:600}]:[]});
 assert.equal(x.suggestions.length,2);assert.equal(x.suggestions[0].start,660);assert.equal(x.suggestions[1].start,720);assert.equal(x.suggestions[0].date,d);assert.equal(JSON.stringify(tasks),frozen);
});
test('Expired due date is labeled late; historic weeks have no suggestions',()=>{
 const tasks=[task('late',{due:c})];assert.equal(run({tasks}).suggestions[0].late,true);
 assert.equal(run({date:'2026-12-22',tasks}).suggestions.length,0);
});
test('No nowMinute means no speculative same-day booking',()=>{
 const x=run({nowMinute:undefined,tasks:[task('t')]});assert.equal(x.suggestions[0].date,'2027-01-01');
});
test('Recurring unplanned suggestions stick to their occurrence day',()=>{
 const x=run({tasks:[task('r',{repeat:{kind:'custom',start:c,next:d}})],lessonsOn:day=>day===d?[lesson(day,480,1320)]:[]});
 assert.equal(x.suggestions.length,0);
});
test('Backlog separately reports undated tasks, reminders, purchases and overdue',()=>{
 const x=run({tasks:[task('t',{due:c}),task('u',{done:true}),task('p',{plan:{date:d,start:600},due:c})],reminders:[{id:'r',title:'Дело',day:''},{id:'r2',title:'Сделано',day:'',completedUnscheduled:true}],purchases:[{id:'p',title:'Купить',done:false},{id:'p2',title:'Куплено',done:true}]});
 assert.deepEqual(x.backlog,{tasks:1,reminders:1,purchases:1,overdue:2});
});
test('Search uses Russian normalization, all tokens and full note text; no result by default',()=>{
 const data={tasks:[task('t',{title:'Ёжик в тумане',project:'Мультфильм'})],notes:[{id:'n',text:'Заголовок\nидея для мультфильма: ёжик'}]};
 const x=searchAtlas(data,'ежик мульт');assert.equal(x[0].id,'t');assert.equal(x[1].id,'n');assert.deepEqual(searchAtlas(data,''),[]);
});
test('Search indexes checklist items, contact formatted phone, title and filters',()=>{
 const data={purchases:[{id:'p',title:'Магазин',items:[{title:'Чёрный хлеб',done:false}]}],contacts:[{id:'c',name:'Иван Иванов',phone:'+7 (999) 123-45-67',tag:'Кафедра',email:'ivan@example.org'}],tasks:[task('t',{title:'Хлеб',done:true})]};
 assert.equal(searchAtlas(data,'черный хлеб')[0].kind,'purchase');
 assert.equal(searchAtlas(data,'8 999 123-45-67')[0].kind,'contact');
 assert.deepEqual(searchAtlas(data,'хлеб',{kinds:['task'],includeDone:false}),[]);
 assert.equal(searchAtlas(data,'ИВАН КАФЕДРА')[0].id,'c');
});
test('No HTML generation; returned text stays raw and module does not mutate data',()=>{
 const data={notes:[{id:'n',text:'<b>Записка</b>',updatedAt:'2026-12-31T12:00Z'}]};
 const before=JSON.stringify(data);assert.equal(searchAtlas(data,'записка')[0].title,'<b>Записка</b>');assert.equal(JSON.stringify(data),before);
});

