const $=s=>document.querySelector(s);
const dlg=$('#contactsDialog'), form=$('#contactForm'), list=$('#contactList'), query=$('#contactQuery'),
 details=$('#contactDetails'), card=$('#contactCard'), formStatus=$('#contactFormStatus'), status=$('#contactStatus');
const callIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2c-3-1-6-4-7-7l2-2z"/></svg>';
const fold=s=>(s??'').toLocaleLowerCase('ru').replace(/ё/g,'е');
const digits=s=>s.replace(/[^\d]/g,'');
const phoneKey=s=>{const d=digits(s);return d.length===11&&d.startsWith('8')&&!s.trim().startsWith('+')?'7'+d.slice(1):d};
const narrow=()=>window.matchMedia('(max-width: 700px)').matches||document.documentElement.classList.contains('shtab-mobile');
let role='', incoming=[], account='', items=[], linkedNotes=[], picked='', filter='all', activeTag='', edit=null, busy=false, loading=false, initialized=false, epoch=0, nonce='', duplicate=null, initiator=null;
const el=(tag,cls='',txt='')=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt)x.textContent=txt;return x};
const button=(txt,fn,cls='secondary')=>{const x=el('button',cls,txt);x.type='button';x.onclick=fn;return x};
const selected=()=>items.find(x=>x.id===picked);
const mobile=()=>document.documentElement.hasAttribute('data-native-contacts');
function focusList(){query.focus({preventScroll:true})}
function phoneLink(c,label){
 const a=el('a',label?'primary contact-call':'contact-dial');
 const number=(c.phone.startsWith('+')?'+':'')+digits(c.phone);
 a.href=mobile()?'/__shtab_mobile/dial?number='+encodeURIComponent(number):'tel:'+number;
 a.setAttribute('aria-label','Позвонить: '+c.name);
 a.innerHTML=callIcon;if(label)a.append(' Позвонить');
 return a;
}
async function request(path,method='GET',fields){
 const r=await fetch(path,{method,cache:'no-store',...(fields?{headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)}:{})});
 const data=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error(data.error||(r.status===401?'Войди в Штаб заново.':'Нет связи с сервером контактов.'));e.duplicate=data.duplicate;e.status=r.status;throw e}
 return data;
}
function tags(){return [...new Set(items.map(x=>x.tag).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'))}
function paintList(){
 const filters=$('#contactFilters'), previous=document.activeElement?.dataset.contactFilter;
 const chips=[['all','Все'],['favorite','Избранное'],['incoming','Входящие'+(incoming.length?' · '+incoming.length:'')],...tags().map(t=>['tag:'+t,t])];
 filters.replaceChildren(...chips.map(([key,label])=>{
  const b=button(label,()=>{
   filter=key.startsWith('tag:')?'tag':key;activeTag=filter==='tag'?label:'';if(filter==='incoming'){picked='';redrawCard();}paintList();
  },'contact-chip');
  b.dataset.contactFilter=key;b.setAttribute('aria-pressed',String(key===(filter==='tag'?'tag:'+activeTag:filter)));return b;
 }));
 if(previous)[...filters.children].find(x=>x.dataset.contactFilter===previous)?.focus({preventScroll:true});
 $('#contactTags').replaceChildren(...tags().map(t=>{const o=el('option');o.value=t;return o}));
 if(filter==='incoming'){
  list.replaceChildren();
  if(!incoming.length&&initialized)list.append(el('p','contact-empty','Нет полученных контактов.'));
  const incomingRows=el('div','contact-incoming');
  const q=fold(query.value.trim());
  for(const item of incoming.filter(x=>!q||fold([x.name,x.phone,x.email,x.telegram].join(' ')).includes(q))){
   const entry=el('article','contact-incoming-card');
   entry.append(el('small','',item.from==='marina'?'От Марины':'От Андрея'),el('strong','',item.name),el('span','',item.phone));
   if(item.email)entry.append(el('span','',item.email));
   if(item.telegram)entry.append(el('span','','@'+item.telegram));
   const actions=el('div','contacts-actions'), feedback=el('p','contact-card-status');feedback.setAttribute('role','status');
   for(const [action,label] of [['accept','Сохранить себе'],['decline','Отклонить']])actions.append(button(label,async()=>{
    if(busy||!account)return;lock(true);
    try{
     const res=await request('/api/contacts','PATCH',{account,id:item.id,revision:item.revision,action});
     incoming=incoming.filter(x=>x.id!==item.id);
     if(res.item){filter='all';query.value='';update(res.item);select(res.item);}
     else paintList();
    }catch(e){feedback.textContent=e.message}
    finally{lock(false);}
   },action==='accept'?'primary':'secondary'));
   entry.append(actions,feedback);incomingRows.append(entry);
  }
  if(incoming.length&&!incomingRows.children.length)list.append(el('p','contact-empty','Ничего не найдено.'));
  list.append(incomingRows);
  $('#contactAdd').disabled=!account||loading;
  return;
 }
 const q=fold(query.value.trim()), d=digits(q), numeric=/^[+\d\s().-]+$/.test(q)&&d.length>0;
 const shown=items.filter(c=>(filter!=='favorite'||c.favorite)&&(filter!=='tag'||c.tag===activeTag)&&
  (!q||fold([c.name,c.tag,c.phone,c.email,c.telegram,c.telegram?'@'+c.telegram:''].join(' ')).includes(q)||(numeric&&(digits(c.phone).includes(d)||c.number.includes(d)))))
  .sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 function group(title,values){
  if(!values.length)return [];
  const heading=el('h3','contacts-group',title), ul=el('ul','contact-rows');
  for(const c of values){
   const li=el('li','contact-row');li.classList.toggle('is-selected',picked===c.id);
   const name=button('',()=>select(c));name.className='contact-name';name.setAttribute('aria-pressed',String(picked===c.id));
   const words=el('span','contact-name-lines');words.append(el('strong','',c.name),el('small','',c.tag||c.phone));
   name.append(el('span','contact-avatar',initials(c.name)),words);
   li.append(name);if(c.favorite)li.append(el('span','contact-star','★'));li.append(phoneLink(c,false));ul.append(li);
  }
  return [heading,ul];
 }
 list.replaceChildren(...group('Избранное',shown.filter(x=>x.favorite)),...group('Контакты',shown.filter(x=>!x.favorite)));
 if(!shown.length&&initialized)list.append(el('p','contact-empty',items.length?'Ничего не найдено.':'Добавь первый контакт вручную или выбери его с телефона в Android-приложении.'));
 $('#contactAdd').disabled=!account||loading;
}
const initials=name=>name.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]??'').join('').toLocaleUpperCase('ru');
function redrawCard(){
 form.hidden=edit===null;card.hidden=edit!==null;
 details.classList.toggle('contact-selected',Boolean(edit||picked));
 if(edit)return;
 const c=selected();card.replaceChildren();
 if(!c){card.append(el('p','contact-empty','Выбери контакт из списка.'));return;}
 const title=el('div','contact-title');
 title.append(el('span','contact-avatar large',initials(c.name)),el('h3','',c.name));
 if(c.tag)title.append(el('span','contact-tag',c.tag));
 const links=el('div','contact-card-actions');links.append(phoneLink(c,true),button('Копировать номер',async()=>{
  try{await navigator.clipboard.writeText(c.phone);cardStatus.textContent='Номер скопирован.'}
  catch{cardStatus.textContent='Не удалось скопировать. Номер можно выделить вручную.'}
 }));
 const local=el('div','contact-card-actions');
 local.append(button(c.favorite?'★ В избранном':'☆ В избранное',()=>save({...c,favorite:!c.favorite})),
  button('Изменить',()=>editor(c)),button('Напомнить позвонить',()=>{
   contactReminder(c,'call');
  }));
 if(c.email)local.append(button('Дело: написать письмо',()=>contactReminder(c,'email')));
 const cardStatus=el('p','contact-card-status');cardStatus.setAttribute('role','status');
 const remove=button('Удалить контакт',()=>{
  deleteBox.hidden=false;undo.focus();
 },'ghost contact-delete');
 const deleteBox=el('div','contact-confirm');deleteBox.hidden=true;
 const undo=button('Отмена',()=>{deleteBox.hidden=true;remove.focus()});
 deleteBox.append(el('p','','Удалить только из Штаба? В телефоне и в «Записках» ничего не удалится.'),button('Удалить',()=>erase(c)),undo);
 const sendBox=el('div','contact-confirm');sendBox.hidden=true;
 const person=role==='marina'?'Андрею':'Марине';
 const sendLabel='Отправить '+person;
 const share=button('Поделиться '+person,()=>{sendBox.hidden=false;sendConfirm.focus()});
 const sendConfirm=button(sendLabel,async()=>{
  if(!account||busy)return;lock(true);
  try{
   await request('/api/contacts','POST',{account,id:c.id,revision:c.revision});
   sendBox.hidden=true;cardStatus.textContent='Карточка отправлена '+person+'.';
  }catch(e){cardStatus.textContent=e.message}
  finally{lock(false);}
 },'primary');
 sendBox.append(el('p','','Отправятся имя, телефон, email и Telegram, если они указаны. День рождения, метки и записки останутся у тебя.'),sendConfirm,button('Отмена',()=>{sendBox.hidden=true;share.focus()}));
 local.append(share);
 const digital=el('div','contact-digital');
 for(const [label,value,url] of [['Email',c.email,c.email?'mailto:'+encodeURIComponent(c.email):''],['Telegram',c.telegram?'@'+c.telegram:'',c.telegram?'https://t.me/'+encodeURIComponent(c.telegram):'']]){
  if(!value)continue;
  const row=el('div','contact-channel'), info=el('div');
  info.append(el('small','',label));
  if(!mobile()){
   const link=el('a','',value);link.href=url;
   if(label==='Telegram'){link.target='_blank';link.rel='noopener noreferrer'}
   info.append(link);
  }else info.append(el('span','',value));
  row.append(info,button('Копировать',async()=>{
   try{await navigator.clipboard.writeText(value);cardStatus.textContent=label+' скопирован.'}
   catch{cardStatus.textContent='Не удалось скопировать. Текст можно выделить вручную.'}
  },'secondary'));digital.append(row);
 }
 const notesBox=el('div','contact-linked');
 notesBox.append(el('h4','','Записки'),button('＋ Новая записка',()=>note(c)));
 const unlinked=linkedNotes.filter(n=>!n.contactId);
 if(unlinked.length){
  const existing=el('details','contact-link-existing'), summary=el('summary','','Привязать готовую записку');
  const choices=el('select');choices.setAttribute('aria-label','Выбери записку');
  const start=el('option','','Выбери записку');start.value='';choices.append(start);
  for(const n of unlinked){const option=el('option','',n.text.slice(0,74));option.value=n.id;choices.append(option)}
  const attach=button('Привязать',async()=>{
   const n=unlinked.find(n=>n.id===choices.value);if(!n||busy)return;
   lock(true);
   try{
    const response=await request('/api/notes','PUT',{id:n.id,revision:n.revision,text:n.text,color:n.color,contactId:c.id});
    linkedNotes=linkedNotes.map(x=>x.id===n.id?response.note:x);
    redrawCard();card._status.textContent='Записка привязана.';
   }catch(e){card._status.textContent=e.message}
   finally{lock(false)}
  });
  existing.append(summary,choices,attach);notesBox.append(existing);
 }
 for(const n of linkedNotes.filter(x=>x.contactId===c.id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))){
  const b=button(n.text,()=>note(c,n),'contact-note');b.dataset.tone=n.color;notesBox.append(b);
 }
 if(c.birthday){const row=el('div','contact-channel'), info=el('div');info.append(el('small','','День рождения'),el('span','',c.birthday));row.append(info);digital.append(row);}
 card.append(title,el('p','contact-number',c.phone),links,digital,local,sendBox,cardStatus);
 if(c.note)card.append(el('h4','','Короткая заметка'),el('p','contact-note-text',c.note));
 card.append(notesBox,remove,deleteBox);
 card._status=cardStatus;
}
function contactReminder(c,kind){
 dlg.close();
 document.dispatchEvent(new CustomEvent('shtab-contact-reminder',{detail:{name:c.name,kind}}));
}
function note(c,n){
 dlg.close();
 document.dispatchEvent(new CustomEvent('shtab-contact-note',{detail:{id:c.id,name:c.name,note:n??null}}));
}
function select(c){edit=null;picked=c.id;paintList();redrawCard();if(narrow())$('#contactBack').focus({preventScroll:true})}
function editor(c=null){
 edit=c??{id:crypto.randomUUID(),revision:0,name:'',phone:'',tag:'',note:'',favorite:false};duplicate=null;
 for(const n of ['name','phone','email','telegram','birthday','tag','note'])form.elements[n].value=edit[n]??'';
 form.elements.favorite.checked=edit.favorite;
 $('#contactFormTitle').textContent=edit.revision?'Редактировать контакт':'Новый контакт';
 $('#contactImport').hidden=!mobile()||!!edit.revision;$('#contactDuplicate').hidden=true;formStatus.textContent='';
 redrawCard();form.elements.name.focus({preventScroll:true});
}
async function refresh(){
 if(loading||busy||!dlg.open)return;loading=true;const e=++epoch;
 if(!initialized)status.textContent='Загружаю контакты…';paintList();
 try{
  const [book,notes]=await Promise.all([request('/api/contacts'),request('/api/notes').catch(()=>({items:[]}))]);
  if(e!==epoch||!dlg.open)return;
  if(account&&account!==book.account){picked='';edit=null;query.value='';filter='all';}
  account=book.account;role=book.role;items=book.items;incoming=book.incoming??[];linkedNotes=notes.items;initialized=true;status.textContent='';
  if(picked&&!selected())picked='';
 }catch(err){
  if(e!==epoch||!dlg.open)return;
  if(err.status===401){account='';role='';items=[];incoming=[];linkedNotes=[];picked='';edit=null;}
  const retry=button('Повторить',refresh,'ghost');status.replaceChildren(err.message,' ',retry);
 }finally{if(e===epoch){loading=false;paintList();redrawCard();}}
}
function update(c){items=items.filter(x=>x.id!==c.id);items.push(c)}
function lock(next){busy=next;for(const b of [...form.elements,...card.querySelectorAll('button'),...list.querySelectorAll('.contact-incoming button'),$('#contactClose'),$('#contactBack'),$('#contactAdd')])b.disabled=next;}
async function save(fields){
 if(!account||busy)return;
 lock(true);formStatus.textContent='';
 try{
  const {item}=await request('/api/contacts','PUT',{...fields,account});
  update(item);select(item);
 }catch(e){
  if(edit){formStatus.textContent=e.message;duplicate=e.duplicate;$('#contactDuplicate').hidden=!duplicate}
  else if(card._status)card._status.textContent=e.message;
 }finally{lock(false);}
}
async function erase(c){
 if(!account||busy)return;lock(true);
 try{
  await request('/api/contacts','DELETE',{id:c.id,revision:c.revision,account});
  items=items.filter(x=>x.id!==c.id);picked='';paintList();redrawCard();focusList();
 }catch(e){if(card._status)card._status.textContent=e.message}
 finally{lock(false);}
}
function goBack(){if(busy)return;if(edit){edit=null;}else picked='';paintList();redrawCard();focusList()}
$('#contactBack').onclick=goBack;
$('#contactCancel').onclick=goBack;
$('#contactAdd').onclick=()=>editor();
$('#contactClose').onclick=()=>{if(!busy)dlg.close()};
$('#contactDuplicate').onclick=()=>{if(duplicate){update(duplicate);editor(duplicate);picked=duplicate.id;paintList()}};
query.addEventListener('input',paintList);
form.onsubmit=e=>{
 e.preventDefault();if(!edit)return;
 const values=Object.fromEntries(new FormData(form));
 save({...edit,...values,favorite:form.elements.favorite.checked});
};
function open(from,create=false){
 if(dlg.open)return;
 if(document.querySelector('#openNotes')?.hidden)return;
 initiator=from;account='';role='';items=[];incoming=[];linkedNotes=[];picked='';edit=null;filter='all';activeTag='';initialized=false;query.value='';status.textContent='';
 dlg.showModal();redrawCard();focusList();
 const ready=refresh(), opened=epoch;
 if(create)void ready.then(()=>{if(dlg.open&&initiator===from&&epoch===opened&&account&&!edit&&!picked)editor();});
 return ready;
}
export function openNewContact(from){open(from,true);}
export async function openContactById(id){
 if(dlg.open||$('#openNotes')?.hidden)return false;
 const ready=open(null), opened=epoch;
 await ready;
 if(!dlg.open||epoch!==opened||!account||$('#openNotes')?.hidden||!items.some(c=>c.id===id))return false;
 picked=id;edit=null;paintList();redrawCard();return true;
}
for(const id of ['#topContacts','#compactContacts'])$(id).onclick=e=>open(e.currentTarget);
dlg.addEventListener('cancel',e=>{if(busy){e.preventDefault();return}if(narrow()&&(picked||edit)){e.preventDefault();goBack();}});
dlg.addEventListener('close',()=>{if(dlg.open)return;epoch++;loading=false;nonce='';account='';role='';items=[];incoming=[];linkedNotes=[];picked='';edit=null;form.reset();list.replaceChildren();card.replaceChildren();status.textContent='';if(initiator?.getClientRects().length)initiator.focus({preventScroll:true});else if(narrow())$('#shtab-edge')?.focus({preventScroll:true})});
window.addEventListener('focus',()=>{if(!edit&&!nonce)void refresh()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!edit&&!nonce)void refresh()});
$('#contactImport').onclick=e=>{
 if(!mobile()||!edit||busy){e.preventDefault();return;}
 const id=crypto.randomUUID();nonce=id;
 e.currentTarget.href='/__shtab_mobile/pick-contact?nonce='+id;
};
document.addEventListener('shtab-contact-picked',e=>{
 const d=e.detail;if(!nonce||d?.nonce!==nonce)return;nonce='';
 if(!dlg.open||!edit||!d.phone){if(d?.error&&dlg.open&&edit)formStatus.textContent='Не удалось прочитать выбранный номер. Его можно ввести вручную.';return;}
 form.elements.name.value=String(d.name??'').trim().slice(0,100);
 form.elements.phone.value=String(d.phone).trim().slice(0,40);
 duplicate=items.find(c=>c.number===phoneKey(form.elements.phone.value));
 $('#contactDuplicate').hidden=!duplicate;
 formStatus.textContent=duplicate?'Этот номер уже есть. Можно открыть и обновить его карточку.':'Проверь данные и нажми «Сохранить», чтобы увидеть контакт и в вебе.';
});
