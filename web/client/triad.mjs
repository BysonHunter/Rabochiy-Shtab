import {external,externalLabel,eventOrder} from './calendar-client.mjs';
import {agenda,gaps,shift,time} from './model.mjs';
import {calendarEvents,fullDay,periodTitle,shortDate,viewDates,reminderCheckbox} from './overview.mjs';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const fmt=(d,options)=>new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',...options}).format(new Date(d+'T12:00:00Z'));
const up=s=>s[0].toLocaleUpperCase('ru')+s.slice(1);
const len=n=>n<60?`${n} мин`:`${Math.floor(n/60)} ч${n%60?' '+n%60+' мин':''}`;
const dots=items=>['lesson','task','deadline','reminder','purchase','google','birthday'].filter(t=>items.some(i=>(i.type==='allDay'?'task':i.type)===t));
const counted=(n,one,few,many)=>n+' '+((n%100>=11&&n%100<=14)?many:n%10===1?one:n%10>=2&&n%10<=4?few:many);
const pips=items=>dots(items).map(t=>`<i class="${t}"></i>`).join('');
export const planMore=title=>`<button type="button" class="plan-more" aria-label="Действия: ${escape(title)}" aria-expanded="false"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>`;
const choose=(d,start,eligible)=>`<button type="button" class="ghost" data-tri-slot="${start}" data-tri-date="${d}" ${eligible?'':'disabled'}>Запланировать</button>`;
function eventRow(e,d,editable,canMove,noteControl){
 const t=e.type==='allDay'?'task':e.type;
 const timing=e.start==null?(t==='deadline'?'Срок в этот день':'Без времени'):e.end==null?time(e.start):time(e.start)+'–'+time(e.end);
 const label=t==='lesson'?'Пара':t==='deadline'?'Дедлайн':t==='reminder'?'Дело':t==='purchase'?'Покупка':e.done?'Готово':'Задача';
 if(external(e))return `<article class="tri-record ${t}"><strong>${escape(e.title)}</strong><span class="tri-stamp"><b>${e.allDay?'Весь день':timing}</b><span>${externalLabel(e)}</span></span></article>`;
 const open=t==='lesson'?'Изменить или отменить пару':t==='reminder'?'Изменить дело':t==='purchase'?'Перейти к покупкам':'Изменить задачу';
 const instance=e.instanceDay??d;
 const move=editable&&canMove&&['task','reminder','allDay'].includes(e.type);
 const moveData=move?` draggable="true" data-move-kind="${t}" data-move-id="${escape(e.id)}" data-move-from="${d}" data-move-instance="${instance}"`:'';
 const direct=(e.type==='task'||e.type==='allDay')&&editable?[
  ['toggle',e.done?'Вернуть':'Готово'],['remove','Убрать из этого дня']
 ].map(([action,name])=>`<button type="button" class="ghost" data-action="${action}" data-id="${escape(e.id)}" data-plan-day="${d}" data-instance-day="${instance}">${name}</button>`).join(''):e.type==='reminder'&&editable?`<button type="button" class="ghost" data-remove-reminder="${escape(e.id)}" data-plan-day="${d}" data-instance-day="${instance}">Убрать из этого дня</button>`:'';
 return `<article class="tri-record ${t}${e.done?' is-done':''}"${moveData}>${move?'<span class="tri-grip" aria-hidden="true"></span>':''}<strong>${escape(e.title)}${noteControl(e,'badge')}</strong><span class="tri-stamp"><b>${timing}</b><span>${label}</span></span>${e.detail?`<small>${escape(e.detail)}</small>`:''}${e.type==='reminder'&&editable?reminderCheckbox(e,d):''}${planMore(e.title)}<div class="plan-actions">${direct}${noteControl(e,'menu')}${move?`<button type="button" class="ghost" data-move-date>Перенести на дату…</button>`:''}<button type="button" class="ghost" data-event-type="${e.type}" data-event-id="${escape(e.id)}" data-event-original="${escape(e.original??e.instanceDay)}" data-event-day="${d}" ${e.type==='reminder'?'data-direct-edit':''} ${editable?'':'disabled'}>${open}</button></div></article>`;
}
const gapRow=(w,d,eligible)=>`<article class="tri-record gap"><strong>Свободное окно</strong><span class="tri-stamp"><b>${time(w.start)}–${time(w.end)}</b></span><small>${len(w.end-w.start)}</small>${planMore('Свободное окно, '+time(w.start))}<div class="plan-actions">${choose(d,w.start,eligible)}</div></article>`;
export function makeTriad({date,today,tasks,lessonsOn,ready,editable,other,canMove=editable&&!other,markersOn=()=>[],anchor=date,noteControl=()=>''}){
 const days=[date,shift(date,1),shift(date,2)], cache=new Map();
 const events=d=>{
  if(!cache.has(d))cache.set(d,ready?[...calendarEvents(d,tasks,lessonsOn(d)),...markersOn(d)].sort(eventOrder):[]);
  return cache.get(d);
 };
 const columns=days.map(d=>{
  const selected=d===date, eventsOn=events(d), lessons=eventsOn.filter(e=>e.type==='lesson').length;
  const taskCount=eventsOn.length-lessons;
  const gapsOn=ready&&!other?gaps(agenda(d,tasks,lessonsOn(d))).filter(w=>w.end-w.start>=15):[];
  const rows=[...eventsOn,...gapsOn.map(g=>({...g,type:'gap'}))].sort(eventOrder);
  const tag=d===today?'Сегодня':d===shift(today,1)?'Завтра':d===shift(today,2)?'Послезавтра':'';
  return `<section class="tri-day${selected?' tri-selected':''}" aria-label="${escape(fullDay(d))}" data-drop-day="${d}"><header><b class="tri-num">${d.slice(-2)}</b><div><h4>${up(fmt(d,{weekday:'long'}))}</h4><small>${counted(lessons,'пара','пары','пар')}${other?'':` · ${counted(taskCount,'событие','события','событий')}`}</small></div>${tag?`<span>${tag}</span>`:''}</header><div class="tri-events">${rows.map(e=>e.type==='gap'?gapRow(e,d,editable):eventRow(e,d,editable,canMove,noteControl)).join('')||`<p class="cal-empty">${ready?'Нет событий':'Расписание загружается…'}</p>`}</div><button type="button" class="tri-add" data-entry-day="${d}" ${editable?'':'disabled'}>＋ Добавить событие</button></section>`;
 }).join('');
 const mini=viewDates(anchor,'month').map(d=>{
  const active=days.includes(d), past=d.slice(0,7)!==anchor.slice(0,7), first=d===date, last=d===days[2];
  return `<button type="button" class="tri-mini-date${active?' tri-range':''}${first?' tri-start':''}${last?' tri-end':''}${past?' tri-outside':''}" data-tri-day="${d}" data-drop-day="${d}" aria-label="${escape(fullDay(d))}, событий: ${events(d).length}" ${d===today?'aria-current="date"':''} aria-pressed="${first}"><b>${Number(d.slice(8))}</b><span aria-hidden="true">${pips(events(d))}</span></button>`;
 }).join('');
 const dateLabel=days[0].slice(0,7)===days[2].slice(0,7)?Number(days[0].slice(8))+'–'+fmt(days[2],{day:'numeric',month:'long'}):shortDate(days[0])+' – '+shortDate(days[2]);
 return {title:dateLabel, body:`<div class="tri-shell"><div class="tri-board">${columns}</div><aside class="tri-month" aria-label="Мини-календарь на месяц"><span class="tri-kicker">БЫСТРЫЙ ПЕРЕХОД</span><div class="tri-month-head"><strong>${periodTitle(anchor,'month',[])}</strong><div><button type="button" data-tri-month="-1" aria-label="Предыдущий месяц мини-календаря">‹</button><button type="button" data-tri-month="1" aria-label="Следующий месяц мини-календаря">›</button></div></div><div class="tri-mini-grid">${weekdays.map(d=>`<small>${d}</small>`).join('')}${mini}</div><div class="tri-legend"><span><i class="lesson"></i>Пары</span>${other?'':'<span><i class="task"></i>Задачи</span><span><i class="deadline"></i>Дедлайны</span><span><i class="reminder"></i>Дела</span><span><i class="purchase"></i>Покупки</span>'}</div><div class="tri-displayed"><b>${dateLabel}</b><small>Открыто на доске</small></div>${canMove?'<p class="tri-drag-hint">Перетащи задачу или дело в колонку или на дату справа. Из будущих дней можно перенести на сегодня.</p>':''}<button type="button" class="tri-full" data-tri-expand>Развернуть месяц <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 16 17 7m-6 0h6v6"/></svg></button></aside></div>`};
}
