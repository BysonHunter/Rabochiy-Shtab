import {external,externalLabel,eventOrder} from './calendar-client.mjs';
const dayFormatters = new Map();
const format = (date, options) => {
  const key = JSON.stringify(options);
  let formatter = dayFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("ru-RU", {timeZone:"UTC", ...options});
    dayFormatters.set(key, formatter);
  }
  return formatter.format(new Date(date + "T12:00:00Z"));
};
const iso = date => date.toISOString().slice(0, 10);
import {shift as shiftDay, agenda, gaps, time, withinLesson, creditsCombined} from './model.mjs';
import {monday,taskOccurrencesOn,taskRepeatLabels} from './calendar.mjs';
export function navDate(day, mode, delta) {
  if (mode !== "month") return shiftDay(day, delta * (mode === "week" ? 7 : 1));
  const d = new Date(day.slice(0, 7) + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + delta);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(Number(day.slice(8)), end.getUTCDate()));
  return iso(d);
}
export function viewDates(day, mode) {
  if (mode === "day") return [day];
  const first = mode === "month" ? day.slice(0, 7) + "-01" : day;
  const start = monday(first);
  const next = navDate(first, "month", 1);
  const days = mode === "week" ? 7 : (Date.parse(shiftDay(monday(shiftDay(next, -1)), 7)) - Date.parse(start)) / 86400000;
  return Array.from({length:days}, (_, i) => shiftDay(start, i));
}
const upper = s => s[0].toLocaleUpperCase("ru") + s.slice(1);
export const fullDay = day => upper(format(day, {weekday:"long", day:"numeric", month:"long"}));
export const shortDay = day => format(day, {weekday:"short"});
export const shortDate = day => format(day, {day:"numeric", month:"short"});
export function periodTitle(day, mode, dates) {
  if (mode === "month") return upper(format(day, {month:"long", year:"numeric"}).replace(/\s*г\.$/, ""));
  if (mode === "day") return fullDay(day);
  return shortDate(dates[0]) + " – " + shortDate(dates.at(-1)) + " " + dates.at(-1).slice(0,4);
}

const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
export function calendarEvents(day, tasks, lessons, {includeDoneDeadlines=false}={}) {
  const rows=agenda(day,tasks,lessons);
  const planned=rows.map(e=>{
    if(e.type!=='task')return e;
    const withLesson=e.combineLesson&&lessons.some(pair=>pair.date===day&&withinLesson(e,pair));
    const withCredit=rows.some(other=>other.type==='task'&&creditsCombined(e,other));
    if(!withLesson&&!withCredit&&!e.repeat)return e;
    return {...e,detail:[e.detail,e.repeat?taskRepeatLabels[e.repeat.kind]:'',withLesson?'Совмещено с парой':'',withCredit?'Совмещено с другим дифзачётом':''].filter(Boolean).join(' · ')};
  });
  return planned.concat(tasks.flatMap(t=>taskOccurrencesOn(t,day)).filter(t=>t&&(t.repeat?!t.plan&&!t.hiddenOnDay:(t.due===day&&t.hiddenDue!==day&&(includeDoneDeadlines||!t.done)&&t.plan?.date!==day)))
    .map(t => ({id:t.id,instanceDay:t.instanceDay,type:t.repeat?'allDay':'deadline',repeat:t.repeat,done:t.done,title:t.title,detail:[t.project,t.from==='andrey'?'От Андрея':t.from==='marina'?'От Марины':'',t.repeat?taskRepeatLabels[t.repeat.kind]:''].filter(Boolean).join(' · '),from:t.from})));
}
const label = e => external(e)?externalLabel(e):e.type === 'lesson' ? 'Пара' : e.type === 'deadline' ? 'Дедлайн' : e.type==='reminder'?'Дело':e.type==='purchase'?'Покупка':e.done ? 'Выполнено' : 'Задача';
const eventData = (e,day) => e.id ? `data-event-type="${e.type}" data-event-id="${escape(e.id)}" data-event-original="${escape(e.original??e.instanceDay)}" data-event-day="${day}"` : '';
export function reminderCheckbox(item,day){
 return `<button type="button" class="day-reminder-check" role="checkbox" aria-checked="${item.done===true}" aria-label="Выполнено: ${escape(item.title)}, ${escape(fullDay(day))}" data-complete-reminder="${escape(item.id)}" data-plan-day="${day}" data-instance-day="${escape(item.instanceDay??day)}"><span aria-hidden="true"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3.3 8.3 3 3L13 4.5"/></svg></span></button>`;
}
export function eventList(items,day,noteControl=()=>'',noteMode='list') {
  return items.length ? '<ul class="cal-events">' + items.map(e => {
    const timing = e.start==null ? 'Без времени' : e.end==null?time(e.start):time(e.start)+'–'+time(e.end);
    if(external(e))return `<li class="cal-event kind-${e.type}"><div class="calendar-event-open google-event-copy"><span class="event-meta">${label(e)} · ${e.allDay?'Весь день':timing}</span><strong>${escape(e.title)}</strong></div></li>`;
    return `<li class="cal-event kind-${e.type==='allDay'?'task':e.type}${e.done?' is-done':''}"><button type="button" class="calendar-event-open" ${eventData(e,day)} aria-label="Открыть: ${escape(e.title)}"><span class="event-meta">${label(e)} · ${timing}</span><strong>${escape(e.title)}</strong>${e.detail ? '<small>'+escape(e.detail)+'</small>' : ''}</button>${e.type==='reminder'?reminderCheckbox(e,day):''}${noteControl(e,noteMode)}</li>`;
  }).join('') + '</ul>' : '<p class="cal-empty">Нет событий.</p>';
}
export function renderOverview({date, mode, today, tasks, lessonsOn, ready, anchor=date, editable=ready, other=false, markersOn=()=>[], selectedOnly=false,noteControl}) {
  const monthDate = mode==='month' ? anchor : date;
  // The Android home-screen widget also looks for an event in the selected-day
  // detail, even while the calendar tab is hidden. Keep only that day ready.
  const days = selectedOnly ? [date] : viewDates(monthDate, mode);
  const eventsFor=day=>ready?[...calendarEvents(day,tasks,lessonsOn(day)),...markersOn(day)].sort(eventOrder):[];
  const items = Object.fromEntries(days.map(day => [day,eventsFor(day)]));
  const dayButton = (day, inside) => `<button type="button" class="${inside?'month-cell':'week-date'}${day===today?' is-today':''}${!inside&&day===date?' is-selected':''}${inside&&day.slice(0,7)!==monthDate.slice(0,7)?' is-outside':''}" data-overview-day="${day}" ${day===today?'aria-current="date"':''} aria-label="${fullDay(day)}, событий: ${items[day].length}" ${inside ? 'aria-pressed="false"' : ''}>
    <span class="date-pill">${inside ? Number(day.slice(8)) : shortDay(day)+' · '+shortDate(day)}</span>
    ${inside && items[day].length ? `<span class="month-count" aria-hidden="true">${[...new Set(items[day].map(e=>e.type==='allDay'?'task':e.type))].map(type=>`<i class="kind-${type}"></i>`).join('')}<span>${items[day].length}</span></span><span class="month-events" aria-hidden="true">${items[day].slice(0,2).map(e=>`<span class="month-chip kind-${e.type==='allDay'?'task':e.type}" ${eventData(e,day)} title="${escape(e.title)}">${escape(e.title)}</span>`).join('')}${items[day].length>2?`<span class="month-more">+ ещё ${items[day].length-2}</span>`:''}</span>` : ''}
    </button>`;
  if(!(date in items))items[date]=eventsFor(date);
  const add=day=>`<button type="button" class="ghost day-add" data-entry-day="${day}" ${editable?'':'disabled'}>＋ Добавить</button>`;
  const freeWindows=ready&&!other&&mode==='day'?gaps(agenda(date,tasks,lessonsOn(date))).filter(w=>w.end-w.start>=15):[];
  const freeList=freeWindows.length?`<div class="detail-slots"><h5>Свободные окна</h5><div>${freeWindows.map(w=>`<button type="button" class="ghost" data-tri-slot="${w.start}" data-tri-date="${date}" aria-label="Запланировать, ${time(w.start)}–${time(w.end)}" ${editable?'':'disabled'}>${time(w.start)}–${time(w.end)} · ＋</button>`).join('')}</div></div>`:'';
  const detail = `<section class="calendar-detail" aria-labelledby="selectedDayHeading"><header><h4 id="selectedDayHeading" tabindex="-1">${fullDay(date)}</h4><div class="actions">${add(date)}${other?'':'<a href="#dayPlan">К плану дня</a>'}</div></header>${ready?eventList(items[date],date,noteControl,mode==='month'?'badge':'list'):other?'':'<p class="cal-empty">События появятся после загрузки расписания.</p>'}${freeList}</section>`;
  let body = detail;
  const grid=mode==='month' && !selectedOnly ? `<div class="month-grid">${weekdays.map(d=>'<span class="month-weekday">'+d+'</span>').join('')}${days.map(d=>dayButton(d,true)).join('')}</div>` : '';
  if (mode === 'week' && !selectedOnly) body = ready ? `<div class="week-agenda">${days.map(d=>`<section class="week-agenda-day"><div class="week-day-controls">${dayButton(d,false)}${add(d)}</div>${eventList(items[d],d,noteControl)}</section>`).join('')}</div>` : other?'':'<p class="cal-empty">События появятся после загрузки расписания.</p>';
  return {title:periodTitle(monthDate,mode,days), body:grid+body, grid, detail:body};
}


// Desktop "Day": the same calendar model and actions, on a single notebook sheet.
export function renderDaySheet({date,today,tasks,lessonsOn,ready,editable,other,markersOn,anchor=date,tasksReady=true,markState=e=>e,completion=()=>'',openOnly=false,dayIcon=()=>'',noteControl=()=>'',atlas=false,freeVisible=true,unplannedPurchases=[],purchaseLink=()=>''}){
  const events=d=>ready?[...calendarEvents(d,tasks,lessonsOn(d),{includeDoneDeadlines:true}),...markersOn(d)]:[];
  const items=events(date).map(markState);
  const kind=e=>e.type==='allDay'?'task':e.type;
  const labels={lesson:'Пара',task:'Задача',deadline:'Дедлайн',reminder:'Дело',purchase:'Покупка'};
  const names={lesson:'Пары',task:'Задачи',deadline:'Дедлайны',reminder:'Дела',purchase:'Покупки'};
  const kinds=other?['lesson']:['lesson','task','reminder',...['deadline','purchase'].filter(t=>items.some(e=>kind(e)===t))];
  const legend=kinds.map(t=>`<span class="nb-${t}"><i></i>${names[t]}</span>`).join('');
  const month=viewDates(anchor,'month').map(d=>{
    const all=events(d), dots=[...new Set(all.map(kind))];
    return `<button type="button" class="nb-date${d.slice(0,7)!==anchor.slice(0,7)?' nb-outside':''}${all.length?' nb-busy':''}" data-tri-day="${d}" aria-label="${escape(fullDay(d))}, событий: ${all.length}" ${d===today?'aria-current="date"':''} aria-pressed="${d===date}">${Number(d.slice(8))}<span aria-hidden="true">${dots.map(t=>`<i class="nb-${t}"></i>`).join('')}</span></button>`;
  }).join('');
  const stats=(other?['lesson']:['lesson','task','reminder']).map(t=>{
    const counted=items.filter(e=>kind(e)===t||(t==='task'&&e.type==='deadline'));
    const n=counted.length, done=counted.filter(e=>e.done===true).length;
    return `<div class="nb-${t}"><b>${n}</b><span>${names[t]}</span>${t==='lesson'?'':`<small class="nb-completed">Готово: ${done} из ${n}</small>`}</div>`;
  }).join('');
  const atlasIcon={lesson:'<path d="m2 9 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m3-1v6"/>',task:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',reminder:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18"/>',purchase:'<path d="M2 4h3l3 11h11l3-8H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>'};
  const atlasStats=atlas?'<div class="atlas-stats" aria-label="События выбранного дня">'+(other?['lesson']:['lesson','task','reminder','purchase']).map(t=>{
    const counted=items.filter(e=>kind(e)===t||(t==='task'&&e.type==='deadline'));
    const n=counted.length, completed=counted.filter(e=>e.done===true).length;
    return '<div class="atlas-stat nb-'+t+'" aria-label="'+names[t]+': '+n+(t==='lesson'?'':', выполнено '+completed)+'" title="'+names[t]+': '+n+(t==='lesson'?'':', выполнено '+completed)+'">'+dayIcon(atlasIcon[t])+'<b aria-hidden="true">'+n+'</b></div>';
  }).join('')+'</div>':'';
  const atlasBreak=atlas&&!other?'<div class="atlas-schedule-title"><h5>Расписание</h5><button type="button" class="atlas-free" data-atlas-free aria-controls="nbSchedule" aria-pressed="'+freeVisible+'" title="Показать свободное время">'+dayIcon('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>')+'<span>Свободное время</span><i aria-hidden="true"></i></button></div>':'';
  const atlasLoose=atlas&&!other&&unplannedPurchases.length?'<section class="atlas-buy"><header><h5>'+dayIcon(atlasIcon.purchase)+' Купить:</h5><button type="button" class="atlas-buy-more" data-atlas-buy aria-label="Открыть покупки">⋯</button></header><ul>'+unplannedPurchases.map(p=>'<li>'+purchaseLink(p)+'</li>').join('')+'</ul></section>':'';
  const toggle=e=>`<button type="button" class="nb-more plan-more" aria-label="Действия: ${escape(e.title)}" aria-expanded="false">⋯</button>`;
  function record(e){
    const t=kind(e), instance=escape(e.instanceDay??date);
    const atlasTime=atlas&&Number.isInteger(e.start)?' data-atlas-start="'+e.start+'" data-atlas-end="'+(Number.isInteger(e.end)?e.end:e.start)+'"':'';

    if(external(e))return `<article class="nb-row nb-${t}"${atlasTime}><time class="nb-time">${e.allDay?'Весь день':time(e.start)+(e.end===e.start?'':'<small>до '+time(e.end)+'</small>')}</time><i class="nb-pin" aria-hidden="true"></i><div class="nb-event"><div class="nb-copy"><span>${externalLabel(e)}</span><strong>${escape(e.title)}</strong></div></div></article>`;
    const open=t==='lesson'?'Изменить или отменить пару':t==='reminder'?'Изменить дело':t==='purchase'?'Перейти к покупкам':'Изменить задачу';
    const action=(a,l)=>`<button type="button" data-action="${a}" data-id="${escape(e.id)}" data-plan-day="${date}" data-instance-day="${instance}">${l}</button>`;
    const direct=t==='task'?action('remove','Убрать из этого дня'):
      t==='reminder'?`<button type="button" data-remove-reminder="${escape(e.id)}" data-plan-day="${date}" data-instance-day="${instance}">Убрать из этого дня</button>`:'';
    const clock=e.start==null?'':`<time class="nb-time">${time(e.start)}${e.end==null?'':`<small>до ${time(e.end)}</small>`}</time>`;
    return `<article class="nb-row nb-${t}${e.done?' nb-done':''}"${atlasTime}>${clock||'<span></span>'}<i class="nb-pin" aria-hidden="true"></i><div class="nb-event" ${eventData(e,date)}><div class="nb-copy"><span>${labels[t]}</span><strong>${escape(e.title)}${noteControl(e,'badge')}</strong>${e.detail?`<small>${escape(e.detail.replace(' · не занимает окно',''))}</small>`:''}</div>${editable&&!other?completion(e,date):''}${editable?toggle(e)+`<div class="plan-actions nb-menu">${direct}${noteControl(e,'menu')}<button type="button" ${eventData(e,date)} ${t==='reminder'?'data-direct-edit':''}>${open}</button></div>`:''}</div></article>`;
  }
  const timed=items.filter(e=>Number.isInteger(e.start));
  const windows=ready&&!other&&(!atlas||freeVisible)?gaps(agenda(date,tasks,lessonsOn(date))).filter(w=>w.end-w.start>=15):[];
  // Keep the sheet about events; free slots sit between them, not in larger cards.
  const sorted=[...timed,...windows.map(w=>({...w,type:'slot'}))].sort((a,b)=>a.start-b.start);
  const empty=!ready?'<p class="nb-empty">Расписание загружается…</p>':items.length?'':'<p class="nb-empty">На этот день ничего не запланировано.</p>';
  const list=sorted.map(e=>e.type!=='slot'?record(e):
    `<div class="nb-row nb-gap"${atlas?' data-atlas-start="'+e.start+'" data-atlas-end="'+e.end+'"':''}><time class="nb-time">${time(e.start)}</time><i class="nb-pin" aria-hidden="true"></i><div><span>Свободно до ${time(e.end)}</span><button type="button" data-tri-slot="${e.start}" data-tri-date="${date}" aria-label="Запланировать, ${time(e.start)}–${time(e.end)}" ${editable&&tasksReady?'':'disabled'}>＋ Запланировать</button></div></div>`).join('');
  const allDay=items.filter(e=>external(e)&&e.allDay).map(record).join('');
  const untimed=items.filter(e=>!Number.isInteger(e.start)&&!(external(e)&&e.allDay));
  const nothing=untimed.length?`<section class="nb-untimed"><h5>Без времени</h5>${untimed.map(record).join('')}</section>`:'';
  const paging=`<div class="nb-pager" aria-label="Листать по дням"><button type="button" data-nb-step="-1" aria-label="Предыдущий день в ежедневнике">‹</button><button type="button" data-nb-step="1" aria-label="Следующий день в ежедневнике">›</button></div>`;
  return {title:fullDay(date),body:`<div class="nb-layout"><section class="nb-sheet calendar-detail" aria-labelledby="selectedDayHeading"><div class="nb-binding" aria-hidden="true">${'<i></i>'.repeat(6)}</div><div class="nb-paper"><div class="nb-title-row"><p class="nb-kicker">План дня</p><div class="nb-controls">${other?'':`<button type="button" data-nb-filter aria-controls="nbSchedule" aria-pressed="${openOnly}" aria-label="Только невыполненные" title="Только невыполненные">${dayIcon('<path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/><path class="shn-eye-off" d="M4 3l16 18"/>')}</button>`}<button type="button" data-nb-today aria-label="Сегодня" title="Сегодня">${dayIcon('<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M7.5 3.5v4m9-4v4M3.5 10h17"/><circle cx="12" cy="15.3" r="1.25" fill="currentColor" stroke="none"/>')}</button></div></div><header class="nb-header"><div><h4 id="selectedDayHeading" tabindex="-1">${escape(format(date,{day:'numeric',month:'long'}))}</h4><small>${escape(upper(format(date,{weekday:'long'})))}, ${date.slice(0,4)}</small></div>${paging}</header>${atlas?atlasStats+atlasBreak:'<div class="nb-legend">'+legend+'<small>Время МСК</small></div>'}<div id="nbSchedule" ${openOnly?'data-open-only':''}><div class="nb-lines">${empty}${allDay}${list}${atlas&&date===today?'<div class="atlas-now"><time></time><span aria-hidden="true"></span></div>':''}</div>${nothing}</div>${atlasLoose}<footer class="nb-foot"><button type="button" data-entry-day="${date}" ${editable?'':'disabled'}>＋ Добавить событие</button></footer></div></section><aside class="nb-aside"><section class="nb-box"><div class="nb-month-head"><strong>${periodTitle(anchor,'month',[])}</strong><div><button type="button" data-tri-month="-1" aria-label="Предыдущий месяц мини-календаря">‹</button><button type="button" data-tri-month="1" aria-label="Следующий месяц мини-календаря">›</button></div></div><div class="nb-month">${weekdays.map(d=>`<small>${d}</small>`).join('')}${month}</div></section><section class="nb-box"><strong>На этот день</strong><div class="nb-stats">${stats}</div></section></aside></div>`};
}
