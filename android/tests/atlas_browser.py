"""Exercise the real Android-injected shell + public web app with synthetic API responses.
No network calls leave the synthetic origin. Run with Python Playwright/Chromium installed.
"""
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import urlparse
import json, mimetypes, os
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[2]
assets=repo/'android/app/src/main/assets'
web=Path(os.environ.get('ATLAS_WEB_ROOT',str(repo/'web/client')))
css='\n'.join((assets/name).read_text() for name in ['mobile.css','steampunk.css','notebook.css','ios.css','ubuntu.css','redesigned-day.css','reference-layout.css','eink.css','onenote-native.css','atlas-native.css'])
js=(assets/'mobile.js').read_text()
now=datetime.now(ZoneInfo('Europe/Moscow'));day=now.date().isoformat();begin=(now.date()-timedelta(days=10)).isoformat();end=(now.date()+timedelta(days=10)).isoformat()
key='b'*64
calendar={"term":{"start":begin,"end":end},"series":[{"id":"synthetic-lesson","title":"Операционные системы","group":"2 курс","room":"305","from":day,"repeat":"once","start":480,"end":570}],"exceptions":[],"example":False,"purchases":[{"id":"test-coffee","title":"Кофе в зёрнах","done":False},{"id":"test-paper","title":"Блокнот","done":False}],"taskReset":""}
items=[{"id":"test-task","title":"Подготовить лекцию","project":"Преподавание","duration":60,"due":"","done":False,"plan":{"date":day,"start":600},"revision":1}]
reminders=[{"id":"test-deal","title":"Позвонить в деканат","day":day,"time":"12:00","completed":[],"revision":1}]

def check(page,role='andrey',theme=9):
 errors=[]; requests=[]
 notices=[{'id':f'local-notice-{i}','kind':'task','title':f'Синтетическое уведомление {i}: Подготовить подробный текст и проверить перенос строки','created':int(now.timestamp()*1000)-i*60000,'read':False,'from':'marina' if role=='andrey' else 'andrey'} for i in range(12)]
 page.on('pageerror',lambda e: errors.append(str(e)))
 def route(r):
  p=urlparse(r.request.url)
  if p.netloc!='shtab-offline.test':r.abort();raise AssertionError('unexpected network')
  path=p.path
  if path.startswith('/api/') or path.startswith('/__shtab_mobile/'):
   requests.append((r.request.method,path))
   if path=='/api/calendar':obj={'data':calendar,'profile':{'key':key,'calendarRole':role},'revision':1}
   elif path=='/api/tasks':obj={'key':key,'reset':'','items':items,'projects':[]}
   elif path=='/api/reminders':obj={'key':key,'items':reminders,'serverTime':now.timestamp()*1000}
   elif path=='/api/notices':
    if r.request.method=='PATCH':
     for n in notices:n['read']=True
    obj={'items':notices}
   elif path=='/api/google-calendar/status':obj={'configured':False,'connected':False}
   else:obj={'key':key,'items':[],'serverTime':now.timestamp()*1000}
   r.fulfill(status=200,content_type='application/json',body=json.dumps(obj));return
  f=web/(path.lstrip('/') or 'index.html')
  if f.is_file():r.fulfill(status=200,content_type={'mjs':'text/javascript'}.get(f.suffix[1:],mimetypes.guess_type(f.name)[0] or 'application/octet-stream'),body=f.read_bytes());return
  r.fulfill(status=404,body='Not found')
 page.route('**/*',route)
 page.goto('http://shtab-offline.test/',wait_until='domcontentloaded')
 page.wait_for_function("document.querySelector('#timeline > .row.lesson') && document.querySelector('#timeline > .row.task')")
 def inject(t=theme,personal=role=='andrey'):
  page.evaluate('v=>{document.documentElement.dataset.shtabBootAppearance=v.personal?"personal":"classic";window.__shtabBoot=v.boot}',{'personal':personal,'boot':{'css':css,'dark':False,'personalTheme':t,'generation':1,'tab':'today'}})
  return page.evaluate('(function(){'+js+'})()')
 inject()
 if role=='andrey':
  page.wait_for_selector('.atlas-native-counts',state='visible')
  page.wait_for_function("[...document.querySelectorAll('.atlas-native-counts b')].map(e=>e.textContent).join(',')==='1,1,1,2'")
  page.wait_for_selector('#shtab-atlas-native-dock',state='visible')
  assert page.locator('#shtab-atlas-native-strip').is_hidden()
  page.locator('.atlas-native-toggle').click();assert page.locator('#shtab-atlas-native-strip').is_visible()
  page.locator('[data-atlas-tab=calendar]').click();assert page.locator('#overview').is_visible()
  page.locator('[data-atlas-tab=today]').click();assert page.locator('#dayPlan').is_visible()
  page.locator('.atlas-native-add').click();assert page.locator('#valleyCreateMenu').is_visible()
  page.locator('#valleyCreateMenu header button').click()
  page.locator('.atlas-native-toggle').click();assert page.locator('#shtab-atlas-native-strip').is_hidden()
  page.wait_for_selector('.atlas-native-eye',state='visible')
  original=page.locator('#dayOpenOnly').get_attribute('aria-pressed');page.locator('.atlas-native-eye').click();assert page.locator('#dayOpenOnly').get_attribute('aria-pressed')!=original
  free=page.locator('#dayPlan .reference-free-toggle').first;before=free.get_attribute('aria-pressed');free.click();assert free.get_attribute('aria-pressed')!=before
  # Confirm no horizontal document overflow at narrow and typical widths.
  for w in [320,392,460]:
   page.set_viewport_size({'width':w,'height':800});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  photo=Path(os.environ.get('ATLAS_SCREENSHOT','atlas-native-browser.png'));page.set_viewport_size({'width':392,'height':800});page.screenshot(path=str(photo))
  # Open via the same hidden inline control used by MainActivity.showNotices.
  page.evaluate("document.getElementById('inlineNotices').click()")
  page.wait_for_selector('#noticesDialog[open] .personal-notice')
  page.wait_for_function("!document.getElementById('readNotices').disabled")
  for w in [320,392,460]:
   page.set_viewport_size({'width':w,'height':800})
   for text_size in [16,21,24,28]:
    page.evaluate('n=>document.documentElement.style.fontSize=n+"px"',text_size)
    dims=page.evaluate("""()=>{const dlg=document.querySelector('#noticesDialog'),q=s=>dlg.querySelector(s),box=el=>el.getBoundingClientRect().toJSON();return {width:innerWidth,height:innerHeight,dlg:box(dlg),head:box(q('.dialogHead')),title:box(q('#noticesHeading')),close:box(q('#closeNotices')),read:box(q('#readNotices')),sent:box(q('#openTransfers')),scrollWidth:dlg.scrollWidth,clientWidth:dlg.clientWidth,radius:getComputedStyle(q('#readNotices')).borderRadius,closeRadius:getComputedStyle(q('#closeNotices')).borderRadius}}""")
    d=dims['dlg'];head=dims['head'];read=dims['read'];sent=dims['sent'];close=dims['close'];title=dims['title']
    assert d['left']>=0 and d['right']<=w+1 and d['height']<=min(800*.7,520)+1,(w,text_size,dims)
    assert dims['scrollWidth']<=dims['clientWidth']+1,(w,text_size,dims)
    for btn in (read,sent,close):
     assert btn['left']>=d['left'] and btn['right']<=d['right'] and btn['height']>=43.9,(w,text_size,dims)
    assert (read['right']<=sent['left'] or read['bottom']<=sent['top']) and title['right']<=close['left'] and head['height']<150,(w,text_size,dims)
    assert dims['radius']=='999px' and dims['closeRadius']=='50%',dims
    if text_size==24 and w==320:page.screenshot(path='atlas-notices-320-large.png')
  page.evaluate("document.documentElement.style.fontSize='16px'")
  page.set_viewport_size({'width':392,'height':800});page.screenshot(path='atlas-notices-392.png')
  page.locator('#readNotices').click();page.wait_for_function("document.getElementById('readNotices').disabled && [...document.querySelectorAll('#noticesList .personal-notice')].every(x=>x.classList.contains('is-read'))")
  page.locator('#openTransfers').click();assert page.locator('#transfersDialog').is_visible();page.locator('#closeTransfers').click()
  page.wait_for_selector('#noticesDialog[open]');page.locator('#closeNotices').click()
  print('notifications: 12 layout combinations, 320/392/460 and 100/131/150/175% root text, buttons and real actions PASS')
  # Native chooser selection changes same document to a previous theme.
  inject(8);assert page.locator('#shtab-atlas-native-dock').is_hidden();assert page.locator('.atlas-native-counts').is_hidden()
  page.evaluate("document.getElementById('inlineNotices').click()");page.wait_for_selector('#noticesDialog[open]');assert page.locator('#readNotices').evaluate("e=>getComputedStyle(e).borderRadius")!='999px';page.locator('#closeNotices').click()
 else:
  assert page.locator('html').get_attribute('data-shtab-atlas-native') is None
  assert page.locator('#shtab-atlas-native-dock').is_hidden()
  page.evaluate("document.getElementById('inlineNotices').click()");page.wait_for_selector('#noticesDialog[open]');assert page.locator('#readNotices').evaluate("e=>getComputedStyle(e).borderRadius")!='999px';page.locator('#closeNotices').click()
 assert not errors,errors
 print(role,'passed',len(requests),'synthetic API interactions')

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for role in ['andrey','marina']:
  page=browser.new_page(viewport={'width':392,'height':800},user_agent='Mozilla/5.0 (Linux; Android 15; Test) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 ShtabShell/34')
  check(page,role);page.close()
 browser.close()
