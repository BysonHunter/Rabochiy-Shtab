"""Local synthetic Chromium test, no production or external network requests.
Run from anywhere: python3 web/tests/atlas-panels.browser.py
Requires Playwright and /usr/bin/chromium. Fixture depends on actual analysis module.
"""
from pathlib import Path
import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
handler=partial(SimpleHTTPRequestHandler,directory=str(root))
server=ThreadingHTTPServer(('127.0.0.1',0),handler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/tests/atlas-panels.fixture.html'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--disable-gpu'],headless=True)
    for w in [320,360,480,1000]:
        page=browser.new_page(viewport={'width':w,'height':780}); errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url); page.wait_for_function('window.panels !== undefined')
        page.locator('#atlasOpenWeekly').click()
        panel=page.locator('#atlasWeeklyDialog'); panel.wait_for(state='visible')
        assert panel.locator('.atlas-chart-day').count()==7
        assert 'Загрузка недели' in panel.inner_text()
        assert 'Выполнено: 0 из 2' in panel.inner_text()
        assert panel.locator('.atlas-week-range').inner_text()=='28 декабря – 3 января'
        assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),(w,panel.evaluate('(el)=>[el.scrollWidth,el.clientWidth]'))
        assert page.evaluate('loaded')==0
        panel.get_by_role('button',name='Следующая неделя').click()
        assert panel.locator('.atlas-week-range').inner_text()=='4 января – 10 января'
        panel.get_by_role('button',name='Сегодня').click()
        # A suggestion invokes the callback and closes without changing source tasks.
        panel.get_by_role('button',name='Выбрать время для задачи: Проверить <b>лекцию</b>').click()
        panel.wait_for(state='hidden'); assert page.evaluate('actions.at(-1)[0]')=='suggestion'
        assert page.evaluate('actions.at(-1)[1].taskId')=='t'
        page.get_by_role('button',name='Поиск',exact=True).click(); search=page.locator('#atlasSearchDialog');search.wait_for(state='visible')
        page.wait_for_function('loaded===1');search.locator('input[type="search"]').fill('лекцию')
        search.locator('.atlas-result').first.wait_for(state='visible')
        assert search.locator('.atlas-result strong').inner_text()=='Проверить <b>лекцию</b>'
        assert search.locator('.atlas-result strong b').count()==0
        page.evaluate('resolve()');page.wait_for_function("document.querySelector('#atlasSearchDialog .atlas-panel-status').innerText.includes('Синтетическое уведомление')")
        search.locator('input[type="search"]').fill('матр');page.wait_for_timeout(120)
        assert search.locator('.atlas-result').count()==0
        search.locator('input[type="search"]').fill('матанализ');search.locator('.atlas-result strong').first.wait_for(state='visible')
        assert search.locator('.atlas-result strong').inner_text()=='Пара по матанализу'
        search.locator('.atlas-result').click();search.wait_for(state='hidden')
        assert page.evaluate('actions.at(-1)[1].id')=='l'
        page.keyboard.press('Control+k');search.wait_for(state='visible')
        page.wait_for_function('loaded===2');page.evaluate("setScope('synthetic-profile-2')");search.wait_for(state='hidden');
        assert page.evaluate('signal.aborted')
        page.evaluate('resolve()');page.wait_for_timeout(100)
        assert search.locator('.atlas-result').count()==0
        page.locator('#atlasOpenWeekly').click();panel.wait_for(state='visible');page.evaluate('setAllowed(false)');panel.wait_for(state='hidden')
        assert page.locator('#atlasPanelLaunchers').is_hidden()
        assert not errors,errors
        print(f'{w}px: layout, week navigation, suggestion, search, escaping, owner change, aborted request PASS')
        page.close()
    browser.close()
server.shutdown()
