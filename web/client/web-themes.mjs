const names={
 'vermeer-light':'Вермеер, светлая',
 'vermeer-dark':'Вермеер, тёмная',
 'steam-light':'Стимпанк, светлая',
 'steam-dark':'Стимпанк, тёмная'
};
const initial='vermeer-light';
export function makeWebThemes(wideWeb){
 const root=document.documentElement;
 const launch=document.getElementById('webThemeLaunch');
 const dialog=document.getElementById('webThemeDialog');
 const clock=document.getElementById('mastClock');
 const bar=document.querySelector('.bar'), hero=document.querySelector('.hero');
 const art=document.getElementById('webSteamArt');
 let identity='', choice=initial;
 const options=[...dialog.querySelectorAll('button[data-web-choice]')];
 function sync(){
  const allowed=Boolean(identity&&wideWeb());
  // Native shells own their clock and theme. Never reparent the Android clock.
  launch.hidden=!allowed;
  const active=allowed?choice:initial, steam=active.startsWith('steam-');
  if(active===initial)delete root.dataset.shtabWebTheme;
  else if(root.dataset.shtabWebTheme!==active)root.dataset.shtabWebTheme=active;
  art.hidden=!steam;
  if(steam&&art.getAttribute('src')!=='/web-steam-compass.webp')art.setAttribute('src','/web-steam-compass.webp');
  if(steam&&clock.parentElement===bar)hero.append(clock);
  else if(!steam&&clock.parentElement===hero&&!root.classList.contains('shtab-mobile'))bar.append(clock);
  if(!allowed&&dialog.open)dialog.close();
  if(allowed){
   launch.title='Тема: '+names[choice];
   for(const option of options)option.setAttribute('aria-pressed',String(option.dataset.webChoice===choice));
  }
 }
 function storageKey(){return 'rabochiy-shtab.web-theme.'+identity;}
 function setProfile(role,key){
  const next=(role==='andrey'||role==='marina')?key:'';
  if(next!==identity){
   identity=next;choice=initial;
   try{const saved=identity&&localStorage.getItem(storageKey());if(Object.hasOwn(names,saved))choice=saved;}catch{}
  }
  sync();
 }
 launch.onclick=()=>{if(identity&&wideWeb()&&!dialog.open)dialog.showModal();};
 document.getElementById('webThemeClose').onclick=()=>dialog.close();
 for(const option of options)option.onclick=()=>{
  if(!identity||!wideWeb())return;
  choice=option.dataset.webChoice;
  try{localStorage.setItem(storageKey(),choice);}catch{}
  sync();dialog.close();launch.focus({preventScroll:true});
 };
 window.addEventListener('storage',e=>{
  if(identity&&e.key===storageKey()){
   choice=Object.hasOwn(names,e.newValue)?e.newValue:initial;sync();
  }
 });
 return {sync,setProfile};
}
