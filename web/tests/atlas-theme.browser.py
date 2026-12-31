import os, threading, functools, json, datetime, time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from pathlib import Path
from zoneinfo import ZoneInfo
base=Path(__file__).resolve().parents[1]
repo=base.parent
today=datetime.datetime.now(ZoneInfo('Europe/Moscow')).date().isoformat()
start=(datetime.date.fromisoformat(today)-datetime.timedelta(days=15)).isoformat()
end=(datetime.date.fromisoformat(today)+datetime.timedelta(days=120)).isoformat()
key='a'*64
role='andrey'
cal={'term':{'start':start,'end':end},'series':[{'id':'lesson-1','title':'Операционные системы','group':'Группа 01','room':'305','from':today,'repeat':'once','start':480,'end':570},{'id':'lesson-2','title':'Практическое занятие','group':'Группа 02','room':'311','from':today,'repeat':'once','start':900,'end':990}], 'exceptions':[], 'purchases':[{'id':'buy-1','title':'Кофе в зёрнах','done':False},{'id':'buy-2','title':'Блокнот A5','done':False},{'id':'buy-3','title':'Батарейки AAA','done':False,'plan':{'date':today,'start':1080}}]}
tasks=[{'id':'task-1','title':'Подготовить лекцию','project':'Преподавание','duration':120,'due':today,'plan':{'date':today,'start':600},'done':False},{'id':'task-2','title':'Проверить отчёты','project':'Преподавание','duration':45,'due':today,'plan':{'date':today,'start':720},'done':True}]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
httpd=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(repo/'web/client')))
threading.Thread(target=httpd.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{httpd.server_port}/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 context=browser.new_context(viewport={'width':1280,'height':930})
 page=context.new_page()
 errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
 def serve(r):
  req=r.request;path=req.url.split('?')[0].removeprefix(url)
  if not req.url.startswith(url): return r.abort()
  if not path.startswith('api/'): return r.continue_()
  if req.method!='GET': return r.fulfill(status=405,body='{}',content_type='application/json')
  d={'key':key,'reset':'','items':[],'serverTime':int(time.time()*1000),'revision':1,'events':[],'enabled':False,'connected':False,
     'contacts':[],'groups':[],'notes':[],'notices':[]}
  if path=='api/calendar':d.update(data=cal,profile={'key':key,'calendarRole':role},taskReset='')
  if path=='api/tasks':d['items']=tasks
  return r.fulfill(status=200,body=json.dumps(d),content_type='application/json')
 page.route('**/*',serve)
 page.goto(url)
 page.locator('#webThemeLaunch').wait_for(state='visible',timeout=15000)
 page.locator('#webThemeLaunch').click()
 page.locator('[data-web-choice=atlas]').click()
 page.locator('.atlas-stats').wait_for();page.wait_for_timeout(300)
 assert page.locator('.atlas-stat').count()==4
 assert page.locator('.atlas-stat').all_text_contents()==['2','2','0','1'],page.locator('.atlas-stat').all_text_contents()
 assert page.locator('.atlas-buy').is_visible()
 assert 'Кофе в зёрнах' in page.locator('.atlas-buy').inner_text()
 assert page.locator('.nb-gap').count()>0
 page.locator('[data-atlas-free]').click()
 assert page.locator('.nb-gap').count()==0
 page.locator('[data-nb-filter]').click()
 assert page.locator('.nb-done').count()==1
 assert not page.locator('.nb-done').is_visible()
 page.reload()
 page.locator('.atlas-stats').wait_for()
 assert page.locator('.nb-gap').count()==0
 assert page.locator('[data-nb-filter]').get_attribute('aria-pressed')=='true'
 assert page.locator('[data-atlas-free]').get_attribute('aria-pressed')=='false'
 page.locator('[data-nb-filter]').click()
 page.locator('[data-atlas-free]').click()
 page.screenshot(path=str(Path(os.environ.get("ATLAS_SCREENSHOTS", "."))/'atlas-day.png'))
 page.locator('.atlas-dock-menu').click()
 assert page.locator('#atlas-web-dock-tray').is_visible()
 page.screenshot(path=str(Path(os.environ.get("ATLAS_SCREENSHOTS", "."))/'atlas-dock.png'))
 page.locator('#atlas-web-dock-tray button',has_text='Проекты').click()
 progress=page.locator('[data-project="Преподавание"] progress')
 assert progress.get_attribute('value')=='1'
 assert progress.get_attribute('max')=='2'
 assert 'Ближайший срок' in page.locator('[data-project="Преподавание"]').inner_text()
 page.locator('#closeProjectList').click()
 page.locator('#atlas-web-dock-tray button',has_text='Календарь').click()
 assert page.locator('.month-cell').count()>0
 assert page.locator('#atlas-web-dock').is_visible()
 page.locator('.atlas-dock-add').click()
 assert page.locator('[data-entry-action=atlasPurchase]').is_visible()
 page.locator('#calendarEntryClose').click()
 page.locator('#atlas-web-dock-tray button',has_text='День').click()
 assert page.locator('.atlas-stats').is_visible()
 page.locator('#webThemeLaunch').click()
 page.locator('[data-web-choice=steam-light]').click()
 assert not page.locator('#atlas-web-dock').is_visible()
 assert page.locator('html').get_attribute('data-shtab-web-theme')=='steam-light'
 page.locator('#webThemeLaunch').click()
 page.locator('[data-web-choice=atlas]').click()
 page.set_viewport_size({'width':950,'height':780})
 page.wait_for_timeout(300)
 page.screenshot(path=str(Path(os.environ.get("ATLAS_SCREENSHOTS", "."))/'atlas-950.png'))
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 # Another signed-in profile must not receive the Atlas option or local appearance.
 role='marina';key='b'*64
 page.reload();page.locator('#webThemeLaunch').wait_for(state='visible')
 page.locator('#webThemeLaunch').click()
 assert not page.locator('[data-web-choice=atlas]').is_visible()
 assert page.locator('html').get_attribute('data-shtab-web-theme') is None
 assert not page.locator('#atlas-web-dock').is_visible()
 assert not errors,errors
 print('Atlas integration: 23 assertions passed using synthetic local API; no write requests sent.')
 browser.close()
httpd.shutdown()
