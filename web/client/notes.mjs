const people={marina:'Марина',andrey:'Андрей'};
const dative={marina:'Марине',andrey:'Андрею'};
const exchangeTime=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
async function exchangeRequest(query={},body){
 const suffix=new URLSearchParams(query).toString();
 const r=await fetch('/api/note-exchange'+(suffix?'?'+suffix:''),{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(data.error||'Не удалось связаться со Штабом. Попробуй ещё раз.');
 return data;
}
function exchangeView(pane,allowed,onRead){
 const box=document.createElement('dialog');
 box.id='noteExchange';box.setAttribute('aria-labelledby','noteExchangeTitle');
 box.innerHTML='<header><h2 id="noteExchangeTitle">Обмен записками</h2><button type="button" class="secondary" data-exit aria-label="Закрыть обмен">×</button></header><nav aria-label="Список записок"><button data-view="in" type="button">Входящие</button><button data-view="out" type="button">Отправленные</button></nav><button type="button" class="secondary" data-back hidden>‹ К списку</button><p class="formNote" data-status role="status"></p><div data-exchange-list></div><div data-exchange-detail hidden></div><button type="button" class="secondary" data-more hidden>Показать ещё</button>';
 document.body.append(box);
 const q=s=>box.querySelector(s), list=q('[data-exchange-list]'), detail=q('[data-exchange-detail]'), status=q('[data-status]'), back=q('[data-back]'), more=q('[data-more]');
 let mode='in', stream=0, cursor=null, inDetail=false;
 const entry=document.createElement('div');entry.className='note-exchange-entry';
 entry.innerHTML='<button type="button" class="secondary" data-launch="in">Входящие</button><button type="button" class="secondary" data-launch="out">Отправленные</button>';
 pane.querySelector('.notes-head').after(entry);
 entry.addEventListener('click',e=>{const b=e.target.closest('button[data-launch]');if(b)show(b.dataset.launch);});
 const readDate=n=>Number.isFinite(n)?exchangeTime.format(n):'';
 function paper(target,text,ink){
  target.replaceChildren();
  if(text){const p=document.createElement('p');p.className='shared-note-text';p.textContent=text;target.append(p);}
  if(ink?.length){
   const region=document.createElement('figure');
   const canvas=document.createElement('canvas');canvas.width=680;canvas.height=1088;
   canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Рукописный лист');
   inkPaint(canvas,ink.map(inkDecode));region.append(canvas);target.append(region);
  }
 }
 async function load(next='in',append=false){
  if(!box.open||!allowed())return;
  mode=next;const seq=++stream, old=cursor;
  if(!append){list.replaceChildren();cursor=null;}
  inDetail=false;detail.hidden=back.hidden=true;detail.replaceChildren();list.hidden=false;more.hidden=true;
  for(const t of box.querySelectorAll('button[data-view]'))t.setAttribute('aria-pressed',String(t.dataset.view===mode));
  status.textContent='Загружаю…';
  try{
   const data=await exchangeRequest({view:mode,...(append?old:{})});
   if(!box.open||seq!==stream)return;
   for(const item of data.items){
    const row=document.createElement('button');row.type='button';row.className='shared-note-card';row.dataset.noteMessage=item.id;row.dataset.tone=item.color;
    const label=document.createElement('small');label.textContent=(mode==='in'?'Отправитель: '+people[item.from]:'Кому: '+dative[item.to])+' · '+readDate(item.sentAt);
    const title=document.createElement('strong');title.textContent=item.summary||'Рукописная записка';
    if(item.hasInk){const tag=document.createElement('small');tag.textContent='✎ Рукописный лист';row.append(label,title,tag);}else row.append(label,title);
    row.onclick=()=>void openOne(item.id);list.append(row);
   }
   status.textContent=list.childElementCount?'':mode==='in'?'Входящих записок пока нет.':'Ты ещё не отправлял записки.';
   cursor=data.next;more.hidden=!cursor;more.textContent='Показать ещё';
  }catch(e){if(box.open&&seq===stream){status.textContent=e.message;more.hidden=false;more.textContent='Повторить';}}
 }
 async function openOne(id,markRead){
  const seq=++stream, view=mode;inDetail=true;back.hidden=detail.hidden=false;list.hidden=more.hidden=true;
  detail.replaceChildren();status.textContent='Открываю записку…';
  try{
   const {item}=await exchangeRequest({view,id});
   if(!box.open||seq!==stream||!allowed())return;
   paper(detail,item.text,item.ink);
   status.textContent=(view==='in'?'Отправитель: '+people[item.from]:'Кому: '+dative[item.to])+' · '+readDate(item.sentAt);
   if(view==='in')(markRead??onRead)?.('note:'+id);
  }catch(e){if(box.open&&seq===stream)status.textContent=e.message;}
 }
 function show(view,id,markRead){
  if(!allowed())return false;
  if(!box.open)box.showModal();
  if(id){
   mode=view;for(const t of box.querySelectorAll('button[data-view]'))t.setAttribute('aria-pressed',String(t.dataset.view===mode));
   void openOne(id,markRead);
  }else void load(view);
  return true;
 }
 for(const t of box.querySelectorAll('button[data-view]'))t.onclick=()=>void load(t.dataset.view);
 back.onclick=()=>void load(mode);
 more.onclick=()=>void load(mode,!!cursor&&!inDetail);
 q('[data-exit]').onclick=()=>box.close();
 box.addEventListener('close',()=>{if(box.open)return;++stream;detail.replaceChildren();list.replaceChildren();status.textContent='';});
 return {show,paper,close(){if(box.open)box.close();}};
}

const inkMax=12000, inkPalette=['#182747','#1f5baa','#98373e'];
const inkTitle=n=>n.text||'Рукописная записка';
function inkDecode([mode,value]){
 const s=atob(value), p=[];
 for(let i=0;i<s.length;i+=3){const a=s.charCodeAt(i),b=s.charCodeAt(i+1),c=s.charCodeAt(i+2);p.push([(a<<4)|(b>>4),((b&15)<<8)|c]);}
 return {mode,p};
}
function inkEncode({mode,p}){
 let s='';
 for(const [x,y] of p)s+=String.fromCharCode(x>>4,((x&15)<<4)|(y>>8),y&255);
 return [mode,btoa(s)];
}
function inkPaint(canvas,strokes,preview=false){
 const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
 ctx.clearRect(0,0,w,h);
 ctx.lineCap=ctx.lineJoin='round';
 for(const {mode,p} of strokes){
  ctx.strokeStyle=inkPalette[mode]||'#000';
  ctx.globalCompositeOperation=mode===3?'destination-out':'source-over';
  ctx.lineWidth=w*(mode===3?.055:.007);
  ctx.beginPath();
  const x=p[0][0]*w/4095,y=p[0][1]*h/4095;
  ctx.moveTo(x,y);
  if(p.length===1)ctx.lineTo(x+.001,y);
  else for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0]*w/4095,p[i][1]*h/4095);
  ctx.stroke();
 }
 ctx.globalCompositeOperation='source-over';
}
function noteInkEditor(){
 const dialog=document.createElement('dialog');
 dialog.id='noteInkDialog';
 dialog.setAttribute('aria-labelledby','noteInkTitle');
 dialog.innerHTML='<header><h2 id="noteInkTitle">От руки</h2><button class="ghost" type="button" data-ink-back aria-label="Закрыть лист">×</button></header><div class="ink-tools" role="group" aria-label="Инструменты рисования"><button type="button" data-ink-tool="0" aria-label="Тёмные чернила">●</button><button type="button" data-ink-tool="1" aria-label="Синие чернила">●</button><button type="button" data-ink-tool="2" aria-label="Красные чернила">●</button><button type="button" data-ink-tool="3">Ластик</button><button type="button" data-ink-undo aria-label="Отменить последний штрих">↶</button><button type="button" data-ink-finger>Палец</button></div><div class="ink-paper"><canvas width="680" height="1088" aria-label="Лист для рукописной записки"></canvas></div><p class="ink-status" role="status"></p><footer><button type="button" class="secondary" data-ink-cancel>Назад</button><button type="button" class="primary" data-ink-done>Готово</button></footer>';
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s), canvas=q('canvas'), undo=q('[data-ink-undo]'), finger=q('[data-ink-finger]'), status=q('.ink-status');
 let strokes=[], count=0,mode=0,byFinger=false,active=null,frame=0,callback=null;
 function paint(){frame=0;inkPaint(canvas,strokes);}
 function queue(){if(!frame)frame=requestAnimationFrame(paint);}
 function controls(){
  for(const b of dialog.querySelectorAll('[data-ink-tool]'))b.setAttribute('aria-pressed',String(Number(b.dataset.inkTool)===mode));
  finger.setAttribute('aria-pressed',String(byFinger));undo.disabled=!strokes.length;
 }
 function point(e,r){
  const n=v=>Math.min(4095,Math.max(0,Math.round(v*4095)));
  return [n((e.clientX-r.left)/r.width),n((e.clientY-r.top)/r.height)];
 }
 function full(){status.textContent='Лист заполнен. Нажми «Готово» или отмени последний штрих.';}
 function append(e){
  const p=strokes.at(-1).p,r=canvas.getBoundingClientRect();
  for(const v of (e.getCoalescedEvents?.()?.length?e.getCoalescedEvents():[e])){
   if(count>=inkMax){full();break;}
   const pos=point(v,r), last=p.at(-1);
   if(last&&Math.hypot(last[0]-pos[0],last[1]-pos[1])<7)continue;
   p.push(pos);count++;
  }
  queue();
 }
 canvas.onpointerdown=e=>{
  if(active!==null||e.button!==0||(e.pointerType==='touch'&&!byFinger))return;
  if(count>=inkMax||strokes.length>=400){full();return;}
  e.preventDefault();active=e.pointerId;canvas.setPointerCapture(active);
  strokes.push({mode,p:[point(e,canvas.getBoundingClientRect())]});count++;queue();controls();
 };
 canvas.onpointermove=e=>{if(e.pointerId===active)append(e);};
 canvas.onpointerup=e=>{if(e.pointerId===active){append(e);active=null;}};
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===active)active=null;};
 for(const btn of dialog.querySelectorAll('[data-ink-tool]'))btn.onclick=()=>{mode=Number(btn.dataset.inkTool);controls();};
 finger.onclick=()=>{byFinger=!byFinger;controls();status.textContent=byFinger?'Можно рисовать пальцем и пером.':'Пиши пером. Касания пальцем не рисуют.';};
 undo.onclick=()=>{if(active!==null||!strokes.length)return;count-=strokes.pop().p.length;status.textContent='';controls();queue();};
 q('[data-ink-back]').onclick=q('[data-ink-cancel]').onclick=()=>dialog.close();
 q('[data-ink-done]').onclick=()=>{
  if(active!==null)return;
  // A completely erased page is equivalent to removing the sheet.
  if(frame){cancelAnimationFrame(frame);frame=0;}
  paint();
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  let visible=false;for(let i=3;i<pixels.length;i+=4){if(pixels[i]){visible=true;break;}}
  callback?.(visible?strokes.map(inkEncode):[]);dialog.close();
 };
 dialog.addEventListener('close',()=>{active=null;callback=null;strokes=[];count=0;if(frame){cancelAnimationFrame(frame);frame=0;}});
 return {show(data,onDone){
  strokes=data.map(inkDecode);count=strokes.reduce((a,s)=>a+s.p.length,0);mode=0;active=null;callback=onDone;
  status.textContent=byFinger?'Можно рисовать пальцем и пером.':'Пиши пером. Касания пальцем не рисуют.';
  controls();paint();dialog.showModal();
 },close(){if(dialog.open)dialog.close();}};
}

const colors={sun:'Жёлтый',rose:'Розовый',mint:'Мятный',sky:'Голубой',lilac:'Сиреневый',sand:'Персиковый'};
const $=s=>document.querySelector(s);
const sort=(a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id);
const failure='Нет связи с сервером записок. Попробуй ещё раз.';
async function request(method,body,linksOnly=false){
 const res=await fetch('/api/notes'+(linksOnly?'?links=1':''),{method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await res.json().catch(()=>({}));
 if(!res.ok){const e=new Error(data.error||failure);e.status=res.status;throw e}
 return data;
}
export function makeNotes({peer,onRead}){
 const pane=$('#notes'), link=$('#openNotes'), add=$('#addNote'), list=$('#noteList'), status=$('#notesStatus');
 const editor=$('#noteEditor'), form=$('#noteForm'), box=$('#noteText'), palette=$('#noteColors'), swaps=palette.querySelector('.note-swatches');
 const save=$('#saveNote'), cancel=$('#cancelNote'), close=$('#closeNote'), remove=$('#deleteNote'), confirm=$('#confirmDeleteNote');
 const inkRow=document.createElement('div');inkRow.id='noteInkRow';
 inkRow.innerHTML='<button id="openNoteInk" type="button" class="secondary" aria-haspopup="dialog"><canvas hidden id="noteInkThumb" width="100" height="160" aria-hidden="true"></canvas><span>✎ От руки</span></button><button type="button" class="ghost" id="removeNoteInk" hidden>Убрать лист</button>';
 box.after(inkRow);
 const inkButton=inkRow.querySelector('#openNoteInk'), inkLabel=inkButton.querySelector('span'), inkThumb=inkRow.querySelector('canvas'), inkRemove=inkRow.querySelector('#removeNoteInk');
 const inkEditor=noteInkEditor();
 let inkDraft, inkSaved, inkBusy=false, inkEpoch=0;
 function updateInk(){
  const data=inkDraft??inkSaved;
  const present=data?!!data.length:!!selected?.hasInk;
  inkRow.hidden=deleting;
  inkButton.disabled=saving||inkBusy;inkRemove.disabled=saving||inkBusy;
  inkLabel.textContent=inkBusy?'Загружаю лист…':present?'Рукописный лист':'✎ От руки';
  inkRemove.hidden=!present;
  inkThumb.hidden=!data?.length;
  if(data?.length)inkPaint(inkThumb,data.map(inkDecode));
  updateShare();
 }
 async function loadInk(){
  if(!selected?.hasInk||inkSaved)return true;
  const run=inkEpoch, note=selected;
  inkBusy=true;updateInk();
  try{
   const r=await fetch('/api/notes?ink='+encodeURIComponent(note.id),{cache:'no-store'});
   if(!r.ok)throw Error(failure);
   const payload=await r.json();
   if(run!==inkEpoch||!editor.open)return false;
   if(payload.revision!==note.revision){err.textContent='Записка изменилась на другом устройстве. Открой её заново.';return false;}
   inkSaved=payload.ink;return true;
  }catch{if(run===inkEpoch&&editor.open)err.textContent='Не удалось открыть рукописный лист. Попробуй ещё раз.';return false;}
  finally{if(run===inkEpoch){inkBusy=false;updateInk();}}
 }
 inkButton.onclick=async()=>{
  if(inkBusy||saving||deleting)return;
  err.textContent='';box.blur();
  if(inkDraft===undefined&&!await loadInk())return;
  if(!editor.open||saving||deleting)return;
  inkEditor.show(inkDraft??inkSaved??[],data=>{inkDraft=data;updateInk();});
 };
 inkRemove.onclick=()=>{inkDraft=[];updateInk();};
 const confirmText=$('#noteConfirm'), err=$('#noteError');
 let hidden=false,items=[],selected=null,ready=false,fetching=false,saving=false,deleting=false,serial=0,listVersion=null;
 const imageRow=document.createElement('section');
 imageRow.id='noteImageRow';
 imageRow.innerHTML='<div class="note-image-tools"><button type="button" class="secondary" data-image-add>＋ Изображение</button><button type="button" class="ghost" data-image-remove hidden>Убрать</button><input type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Изображение для записки"></div><a data-image-view hidden target="_blank" rel="noopener" title="Открыть в полном размере"><img hidden alt="Изображение в записке"></a><div data-image-status role="status"></div>';
 inkRow.after(imageRow);
 const imageInput=imageRow.querySelector('input'), imagePreview=imageRow.querySelector('img'), imageView=imageRow.querySelector('[data-image-view]');
 const imageAdd=imageRow.querySelector('[data-image-add]'), imageRemove=imageRow.querySelector('[data-image-remove]'), imageStatus=imageRow.querySelector('[data-image-status]');
 let imageSelection, imageUrl='', imageRun=0, imageBusy=false, savedImage=false, loadFailed=false;
 const imageApi=id=>'/api/note-image?id='+encodeURIComponent(id);
 function imageControls(){
  imageRow.hidden=deleting;imageAdd.disabled=saving||imageBusy;
  imageRemove.hidden=!imageUrl;imageRemove.disabled=saving||imageBusy;
 }
 function previewImage(blob){
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  imageUrl=blob?URL.createObjectURL(blob):'';
  if(imageUrl){imagePreview.src=imageUrl;imageView.href=imageUrl;}else{imagePreview.removeAttribute('src');imageView.removeAttribute('href');}
  imageView.hidden=!imageUrl;
  imagePreview.hidden=!imageUrl;imageControls();
 }
 function resetImage(){
  ++imageRun;imageSelection=undefined;imageBusy=false;savedImage=false;loadFailed=false;
  imageInput.value='';imageStatus.textContent='';previewImage(null);
 }
 async function loadImage(note){
  if(!note?.revision)return;
  const run=imageRun;
  try{
   const res=await fetch(imageApi(note.id),{cache:'no-store'});
   if(res.status===204)return;
   if(!res.ok)throw Error();
   const blob=await res.blob();
   if(run!==imageRun||imageSelection!==undefined||imageBusy)return;
   savedImage=true;previewImage(blob);
  }catch{if(run===imageRun&&imageSelection===undefined){loadFailed=true;imageStatus.textContent='Не удалось открыть картинку. Открой записку заново.'}}
 }
 async function chooseImage(file){
  if(!file||saving||deleting||imageBusy)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12e6){imageStatus.textContent='Выбери PNG, JPEG или WebP размером до 12 МБ.';return;}
  const run=++imageRun;imageBusy=true;imageControls();imageStatus.textContent='Сжимаю изображение…';
  let bitmap;
  try{
   bitmap=await createImageBitmap(file);
   if(bitmap.width*bitmap.height>50e6)throw Error();
   const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
   let blob;
   for(const [edge,quality] of [[1600,.89],[1600,.78],[1440,.75],[1200,.68],[960,.66]]){
    const ratio=Math.min(1,edge/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    blob=await new Promise(r=>canvas.toBlob(r,'image/webp',quality));
    if(blob?.type==='image/webp'&&blob.size<=250000)break;
   }
   if(!blob||blob.type!=='image/webp'||blob.size>250000)throw Error();
   if(run!==imageRun)return;
   imageSelection=blob;previewImage(blob);imageStatus.textContent='Изображение сохранится вместе с запиской.';
  }catch{if(run===imageRun)imageStatus.textContent='Не удалось подготовить изображение.';}
  finally{bitmap?.close();if(run===imageRun){imageBusy=false;imageControls();}}
 }
 imageAdd.onclick=()=>imageInput.click();
 imageInput.onchange=()=>{const file=imageInput.files[0];imageInput.value='';void chooseImage(file);};
 imageRemove.onclick=()=>{imageSelection= (selected?.revision||savedImage||loadFailed)?null:undefined;previewImage(null);imageStatus.textContent=imageSelection===null?'Картинка будет удалена при сохранении.':'';};
 editor.addEventListener('paste',e=>{
  if(!editor.open||saving||deleting)return;
  const file=Array.from(e.clipboardData?.files??[]).find(x=>x.type.startsWith('image/'));
  if(file){e.preventDefault();void chooseImage(file);}
 });
 async function saveImage(note){
  if(imageSelection===undefined)return;
  const type=imageSelection===null?'DELETE':'PUT';
  const res=await fetch(imageApi(note.id),{method:type,headers:{'X-Note-Revision':String(note.revision),...(type==='PUT'?{'Content-Type':'image/webp'}:{})},...(type==='PUT'?{body:imageSelection}:{})});
  if(!res.ok){const data=await res.json().catch(()=>({}));throw Error(data.error||'Повтори сохранение картинки.');}
 }

 let trigger=null, owner='', statusEpoch=0, linkedItems=[], stateTarget=null, pickerRun=0, pickerBusy=false;
 const exchange=exchangeView(pane,()=>Boolean(owner&&!hidden&&people[peer()]),onRead);
 const share=document.createElement('button');share.type='button';share.id='shareSavedNote';share.className='secondary';share.textContent='Отправить копию';share.hidden=true;
 inkRow.append(share);
 const preview=document.createElement('dialog');preview.id='noteShareConfirm';preview.setAttribute('aria-labelledby','noteShareTitle');
 preview.innerHTML='<header><h2 id="noteShareTitle">Отправить записку</h2></header><p data-share-intro></p><div data-share-preview></div><p data-share-status role="status"></p><footer><button type="button" class="secondary" data-share-cancel>Назад</button><button type="button" class="primary" data-share-send>Отправить</button></footer>';
 document.body.append(preview);
 const confirmSend=preview.querySelector('[data-share-send]'), cancelShare=preview.querySelector('[data-share-cancel]'), shareStatus=preview.querySelector('[data-share-status]'), shareBody=preview.querySelector('[data-share-preview]');
 let dispatch=null, sending=false;
 cancelShare.onclick=()=>{if(!sending)preview.close();};
 preview.addEventListener('cancel',e=>{if(sending)e.preventDefault();});
 preview.addEventListener('close',()=>{if(!preview.open)shareBody.replaceChildren();});
 const sendIds=new Map();
 function shareKey(n){return n.id+':'+n.revision;}
 function updateShare(){share.hidden=deleting||!selected?.revision||!people[peer()];share.disabled=saving||inkBusy||sending;}
 share.onclick=async()=>{
  if(share.disabled||share.hidden||!editor.open||!owner||hidden)return;
  err.textContent='';
  const n=selected, currentColor=String(new FormData(form).get('color'));
  const epoch=statusEpoch,target=peer();
  if(box.value.trim()!==n.text||currentColor!==n.color||inkDraft!==undefined){
   err.textContent='Сначала сохрани правки, затем снова открой записку и отправь копию.';return;
  }
  if(n.hasInk&&!await loadInk())return;
  if(!editor.open||selected!==n||epoch!==statusEpoch||target!==peer()||hidden)return;
  const key=shareKey(n), id=sendIds.get(key)??crypto.randomUUID();
  sendIds.set(key,id);
  dispatch={id,noteId:n.id,revision:n.revision,key,epoch};
  preview.querySelector('[data-share-intro]').textContent=dative[target]+' уйдёт только то, что видно ниже. Связи с контактами, делами и задачами не передаются.';
  exchange.paper(shareBody,n.text,inkSaved??[]);
  shareStatus.textContent='';confirmSend.textContent='Отправить '+dative[target];
  box.blur();preview.showModal();cancelShare.focus();
 };
 confirmSend.onclick=async()=>{
  const send=dispatch;
  if(!send||sending||hidden||!owner||send.epoch!==statusEpoch)return;
  sending=true;confirmSend.disabled=cancelShare.disabled=true;shareStatus.textContent='Отправляю…';updateShare();
  try{
   const result=await exchangeRequest({}, {id:send.id,noteId:send.noteId,revision:send.revision});
   if(!result.sent)throw Error('Штаб не подтвердил отправку. Попробуй ещё раз.');
   sendIds.delete(send.key);
   if(send.epoch!==statusEpoch||hidden)return;
   preview.close();err.textContent='Копия отправлена '+dative[peer()]+'.';
  }catch(e){if(send.epoch===statusEpoch)shareStatus.textContent=e.message;}
  finally{sending=false;confirmSend.disabled=cancelShare.disabled=false;updateShare();}
 };

 const picker=document.createElement('dialog');
 picker.className='entity-note-dialog';
 picker.innerHTML='<header><div><h2>Записки</h2><p data-note-target-title></p></div><button type="button" class="ghost" data-note-close aria-label="Закрыть">×</button></header><div data-note-bound></div><div class="entity-note-options"><label>Записка из списка<select data-note-select aria-label="Записка из списка"></select></label><button type="button" class="secondary" data-note-attach>Прикрепить</button><button type="button" class="ghost" data-note-new>＋ Новая записка</button></div><p data-note-status role="status"></p>';
 document.body.append(picker);
 const bound=picker.querySelector('[data-note-bound]'), chooser=picker.querySelector('[data-note-select]'), pickerStatus=picker.querySelector('[data-note-status]');
 const attach=picker.querySelector('[data-note-attach]'), newNote=picker.querySelector('[data-note-new]');
 let source=null;
 const matches=(a,b)=>a.kind===b.kind&&a.id===b.id;
 const linked=(note,target)=>(note.links??[]).some(t=>matches(t,target));
 const glyph='<svg aria-hidden="true" focusable="false" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-13A.5.5 0 0 1 5 20V4a.5.5 0 0 1 .5-.5H7Z"/><path d="M14.5 3.5V8H19M8.5 12h7m-7 4h5"/></svg>';
 function targetButtons(){
  const index=new Set(linkedItems.flatMap(n=>(n.links??[]).map(t=>t.kind+':'+t.id)));
  for(const b of document.querySelectorAll('button[data-shtab-note-badge]')){
   const has=index.has(b.dataset.shtabNoteEntity+':'+b.dataset.shtabNoteId);
   b.hidden=hidden||!owner||(!has&&!b.hasAttribute('data-shtab-note-always'));
   b.title=has?'Открыть прикреплённые записки':'Прикрепить записку';
   b.setAttribute('aria-label',b.title);
   b.toggleAttribute('data-linked',has);
  }
  for(const b of document.querySelectorAll('button[data-shtab-note-menu]')){
   const label=index.has(b.dataset.shtabNoteEntity+':'+b.dataset.shtabNoteId)?'Прикреплённые записки':'Прикрепить записку';
   if(b.textContent!==label)b.textContent=label;
  }
 }
 function replaceLinked(next){linkedItems=next;targetButtons();}
 let linkPromise=null;
 function refreshLinks(){
  if(!owner||hidden||saving||pickerBusy||document.hidden)return;
  if(linkPromise)return linkPromise;
  const epoch=statusEpoch, revision=serial;
  const run=request('GET',undefined,true).then(data=>{
   if(epoch===statusEpoch&&revision===serial&&!pickerBusy)replaceLinked(data.items);
  }).catch(()=>{}).finally(()=>{if(linkPromise===run)linkPromise=null});
  linkPromise=run;
  return run;
 }
 window.addEventListener('focus',refreshLinks);
 document.addEventListener('visibilitychange',refreshLinks);
 setInterval(refreshLinks,60000);
 function dialogButton(text,fn){
  const b=document.createElement('button');b.type='button';b.className='ghost';b.textContent=text;b.addEventListener('click',fn);return b;
 }
 function fillPicker(){
  if(!picker.open||!stateTarget)return;
  const shown=items.filter(n=>linked(n,stateTarget));
  const options=items.filter(n=>!linked(n,stateTarget));
  bound.replaceChildren();
  if(!shown.length){const p=document.createElement('p');p.textContent='Пока нет прикреплённых записок.';bound.append(p);}
  for(const n of shown){
   const row=document.createElement('div');row.className='entity-note-row';
   const edit=dialogButton(inkTitle(n),()=>open(n,null,null,stateTarget));
   const unlink=dialogButton('Открепить',()=>updateLink(n,false));
   edit.disabled=unlink.disabled=pickerBusy;
   row.append(edit,unlink);bound.append(row);
  }
  const fallback=document.createElement('option');fallback.value='';fallback.textContent=options.length?'Выбери записку':'Нет других записок';
  chooser.replaceChildren(fallback,...options.map(n=>{const el=document.createElement('option');el.value=n.id;el.textContent=inkTitle(n).replace(/\s+/g,' ').slice(0,100);return el;}));
  chooser.disabled=pickerBusy||!options.length;
  attach.disabled=true;newNote.disabled=pickerBusy;
 }
 chooser.addEventListener('change',()=>{attach.disabled=pickerBusy||!chooser.value;});
 async function loadPicker(){
  const run=++pickerRun, epoch=statusEpoch, revision=serial;
  pickerBusy=true;fillPicker();pickerStatus.textContent='Загружаю записки…';
  try{
   const data=await request('GET');
   if(run!==pickerRun||epoch!==statusEpoch||revision!==serial)return;
   items=data.items.sort(sort);ready=true;showList();replaceLinked(items);
   pickerStatus.textContent='';
  }catch{if(run===pickerRun)pickerStatus.textContent=failure;}
  finally{if(run===pickerRun){pickerBusy=false;fillPicker();}}
 }
 function showTarget(t,b){
  if(!owner||hidden||picker.open||editor.open||saving)return;
  source=b;stateTarget=t;picker.querySelector('[data-note-target-title]').textContent=(t.kind==='task'?'Задача: ':'Дело: ')+t.title;
  bound.replaceChildren();picker.showModal();void loadPicker();
 }
 async function updateLink(n,want){
  if(!n||!stateTarget||pickerBusy||hidden)return;
  const run=++pickerRun, epoch=statusEpoch;
  pickerBusy=true;++serial;fillPicker();pickerStatus.textContent='Сохраняю…';
  try{
   const {note}=await request('PATCH',{id:n.id,revision:n.revision,target:stateTarget,linked:want});
   if(run!==pickerRun||epoch!==statusEpoch)return;
   items=items.map(x=>x.id===note.id?note:x);showList();replaceLinked(items);
   pickerStatus.textContent=want?'Записка прикреплена.':'Записка откреплена и осталась в общем списке.';
  }catch(e){
   if(run===pickerRun){await loadPicker();pickerStatus.textContent=e.status?e.message:failure;}
  }finally{if(run===pickerRun){pickerBusy=false;fillPicker();chooser.focus({preventScroll:true});}}
 }
 attach.onclick=()=>void updateLink(items.find(n=>n.id===chooser.value),true);
 newNote.onclick=()=>open(null,newNote,null,stateTarget);
 picker.querySelector('[data-note-close]').onclick=()=>{if(!pickerBusy)picker.close();};
 picker.addEventListener('cancel',e=>{if(pickerBusy)e.preventDefault()});
 picker.addEventListener('close',()=>{++pickerRun;stateTarget=null;pickerBusy=false;if(source?.isConnected)source.focus({preventScroll:true});source=null;});

 for(const [color,name] of Object.entries(colors)){
  const label=document.createElement('label'), radio=document.createElement('input'), sample=document.createElement('span');
  label.className='note-swatch';label.dataset.tone=color;label.title=name;
  radio.type='radio';radio.name='color';radio.value=color;radio.setAttribute('aria-label',name);
  sample.setAttribute('aria-hidden','true');sample.textContent='✓';label.append(radio,sample);swaps.append(label);
 }
 function showList(){
  add.disabled=!ready;
  const version=items.map(x=>x.id+':'+x.revision).join(',');
  if(listVersion===version)return;
  listVersion=version;
  list.replaceChildren(...items.map(note=>{
   const li=document.createElement('li'), card=document.createElement('button'), text=document.createElement('span'), hint=document.createElement('span');
   card.type='button';card.className='note-card';card.dataset.tone=note.color;card.dataset.noteId=note.id;
   text.className='note-copy';text.textContent=inkTitle(note);
   hint.className='note-edit';hint.textContent=note.hasInk?'✎ Рукописный лист':'Редактировать';
   card.append(text,hint);card.addEventListener('click',()=>open(note,card));li.append(card);
   return li;
  }));
 }
 function message(text,retry=false){
  status.textContent=text;
  if(retry){
   const b=document.createElement('button');b.type='button';b.className='ghost';b.textContent='Повторить';
   b.addEventListener('click',()=>refresh());status.append(' ',b);
  }
 }
 async function refresh(){
  if(hidden||!pane.open||saving||fetching||editor.open||document.hidden)return;
  fetching=true;
  const version=serial;
  if(!ready)message('Загружаю записки…');
  try{
   const data=await request('GET');
   if(serial!==version||pickerBusy)return;
   items=data.items.sort(sort);ready=true;showList();replaceLinked(items);
   message(items.length?'':'Пока нет записок. Добавь первую.');
  }catch{if(serial===version)message(failure,true)}
  finally{fetching=false;if(serial!==version&&!ready&&owner)void refresh()}
 }
 function reveal(){if(!hidden){pane.open=true;void refresh()}}
 link.addEventListener('click',reveal);
 window.addEventListener('hashchange',()=>{if(location.hash==='#notes')reveal()});
 pane.addEventListener('toggle',()=>{if(pane.open)void refresh()});
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',refresh);
 setInterval(refresh,20000);
 if(location.hash==='#notes')reveal();
 function tone(){editor.dataset.tone=new FormData(form).get('color')||'sun'}
 palette.addEventListener('change',tone);
 function confirmMode(next){
  deleting=next;
  confirmText.hidden=!next;confirm.hidden=!next;save.hidden=next;
  remove.hidden=next||!selected?.revision;
  box.readOnly=next||saving;palette.disabled=next||saving;
  cancel.textContent=next?'Назад':'Отмена';updateInk();imageControls();
 }
 function open(note,source,contact=null,target=null){
  if((!ready&&!contact&&!target)||hidden||saving||editor.open)return false;
  selected=note??{id:crypto.randomUUID(),...(contact?{contactId:contact.id}:{}),...(target?{links:[{kind:target.kind,id:target.id}]}:{})};
  trigger=source;
  ++inkEpoch;inkDraft=inkSaved=undefined;inkBusy=false;
  $('#noteEditorTitle').textContent=note?'Редактировать записку':'Новая записка';
  err.textContent='';box.value=note?.text??'';
  const badge=$('#noteContactLabel');badge.hidden=!selected.contactId&&!target;badge.textContent=contact?'Контакт: '+contact.name:target?(target.kind==='task'?'Задача: ':'Дело: ')+target.title:'Записка привязана к контакту';
  form.elements.namedItem('color').value=note?.color??'sun';tone();
  resetImage();confirmMode(false);editor.showModal();void loadImage(note);if(selected.hasInk){inkButton.focus();void loadInk();}else box.focus();return true;
 }
 add.addEventListener('click',()=>open(null,add));
 function abort(){
  if(saving)return;
  if(deleting){confirmMode(false);remove.focus()}
  else editor.close();
 }
 cancel.addEventListener('click',abort);
 close.addEventListener('click',()=>{if(!saving)editor.close()});
 editor.addEventListener('cancel',e=>{if(saving||deleting){e.preventDefault();abort()}});
 editor.addEventListener('close',()=>{if(editor.open)return;resetImage();++inkEpoch;inkEditor.close();inkDraft=inkSaved=undefined;inkBusy=false;if(trigger?.isConnected)trigger.focus({preventScroll:true});trigger=null;void refresh()});
 remove.addEventListener('click',()=>{err.textContent='';confirmMode(true);cancel.focus()});
 function pending(next){
  saving=next;
  close.disabled=next;cancel.disabled=next;save.disabled=next;confirm.disabled=next;remove.disabled=next;
  box.readOnly=deleting||next;palette.disabled=deleting||next;updateInk();imageControls();
 }
 async function write(method){
  if(saving||hidden||!selected)return;
  if(method!=='DELETE'&&imageBusy){err.textContent='Дождись подготовки изображения.';return;}
  const text=box.value.trim(), color=String(new FormData(form).get('color')??'');
  if(method!=='DELETE'&&((!text&&!(inkDraft!==undefined?inkDraft.length:selected.hasInk))||!Object.hasOwn(colors,color))){err.textContent='Добавь текст или рукописный лист и выбери цвет.';return}
  const {id,revision,contactId,links}=selected;
  const epoch=statusEpoch;
  serial++;pending(true);err.textContent='';
  try{
   const data=await request(method,method==='DELETE'?{id,revision}:{id,revision,text,color,...(contactId?{contactId}:{}),...(method==='POST'&&links?{links}:{}),...(inkDraft!==undefined?{ink:inkDraft}:{})});
   if(epoch!==statusEpoch)return;
   items=items.filter(x=>x.id!==id);
   if(data.note)items.push(data.note);
   items.sort(sort);showList();replaceLinked(items);
   if(data.note&&imageSelection!==undefined){
    selected=data.note;
    try{await saveImage(data.note);}
    catch(e){if(epoch===statusEpoch)err.textContent='Текст сохранён. Картинка не обновлена: '+e.message;return;}
    if(epoch!==statusEpoch)return;
   }
   if(picker.open){fillPicker();trigger=newNote;}else trigger=list.querySelector('[data-note-id="'+id+'"]')||add;
   message(method==='DELETE'?'Записка удалена.':'Записка сохранена.');
   editor.close();
  }catch(e){err.textContent=e.status?e.message:failure}
  finally{pending(false)}
 }
 form.addEventListener('submit',e=>{e.preventDefault();if(!deleting)void write(selected?.revision?'PUT':'POST')});
 confirm.addEventListener('click',()=>void write('DELETE'));
 async function openById(id){
  if(!owner||hidden||saving||editor.open)return false;
  const account=owner, version=serial;
  try{const data=await request('GET');if(owner!==account||serial!==version||hidden||saving||editor.open)return false;
   const found=data.items.find(n=>n.id===id);if(!found)return false;
   items=data.items.sort(sort);ready=true;pane.open=true;showList();replaceLinked(items);return open(found,null);
  }catch{return false;}
 }
 return {glyph,showTarget,targetButtons,openById, openExchange(id){return exchange.show('in',id)}, setOwner(next){
  if(owner===next)return;
  owner=next;++serial;++statusEpoch;linkPromise=null;items=[];ready=false;
  exchange.close();sendIds.clear();if(preview.open)preview.close();
  inkEditor.close();if(picker.open)picker.close();if(editor.open)editor.close();
  showList();replaceLinked([]);void refresh();void refreshLinks();
 },openContact(contact){if(hidden)return false;pane.open=true;return open(contact.note,null,contact);},setShared(next){
  if(hidden===next)return;
  hidden=next;pane.hidden=link.hidden=next;
  if(next){exchange.close();if(preview.open)preview.close();inkEditor.close();}
  if(next&&editor.open&&!saving)editor.close();
  if(next&&picker.open)picker.close();
  targetButtons();
  if(!next){if(location.hash==='#notes')reveal();else void refresh();void refreshLinks()}
 }};
}
