"""Native UI regressions: completion applies to the occurrence, and consent to save."""
import os, sys
from copy import deepcopy
from secrets import token_urlsafe
# Ephemeral input for an entirely in-memory fake client and fake vault.
FIXTURE_INPUT = token_urlsafe(24)
from datetime import timedelta
from pathlib import Path
os.environ.setdefault("QT_QPA_PLATFORM","offscreen")
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from main import setup,App,sample
from visuals import EventButton
from client import Error
from credential_vault import Vault, VaultError
from PySide6 import QtCore as C, QtWidgets as W
import model as m

def wait(ms=75):
    loop=C.QEventLoop()
    C.QTimer.singleShot(ms,loop.quit)
    loop.exec()

def ready(w):
    for _ in range(100):
        if not w.busy:
            wait()
            return
        wait(10)
    raise AssertionError("background request did not finish")

class Backend:
    value=None
    writes=0
    err=False
    def read(self): return self.value
    def write(self,payload):
        if self.err: raise VaultError()
        self.value=payload
        self.writes+=1
    def clear(self): self.value=None

class FakeClient:
    def __init__(self,data):
        from http.cookiejar import CookieJar
        self.jar=CookieJar(); self.data=data; self.requests=[]; self.auth=0
    def sign_in(self,u,p):
        self.auth+=1
        if (u,p)!=("andrey",FIXTURE_INPUT): raise Error("Не принят",401)
    def sign_out(self): self.jar.clear()
    def snapshot(self): return deepcopy(self.data)
    def write(self,k,method,body,unused):
        self.requests.append((k,method,deepcopy(body)))
        row=self.data[k]["items"][0]
        if k=="reminders":
            d=body["instanceDay"]
            row["completed"]=[d] if body["done"] else []
        if k=="tasks": self.data[k]["items"][0]=deepcopy(body["task"])

app=setup()
now=m.today(); key=now.isoformat(); next_day=(now+timedelta(days=1)).isoformat()
d=sample()
t=d["tasks"]["items"][0]
t.update(title="Проверить подробные отчёты по всем практическим работам группы",
         repeat={"start":key,"kind":"daily","count":2},occurrences={key:{"done":True}})
r=d["reminders"]["items"][0]
r.update(completed=[key],time="08:30",repeat={"start":key,"kind":"daily","count":2})
fc=FakeClient(d)
win=App(client=fc,source=fc.snapshot()); win.account="andrey"; win.show()
win.sync.stop()
win.resize(1450,900); win.set_theme(2); wait()
events=lambda: win.board.findChildren(EventButton)
today_events=lambda: [x for x in events() if x.event_row["day"]==key]
for mode in (1,3):
    win.set_mode(mode)
    for theme in range(4):
        win.set_theme(theme); wait()
        for b in events():
            h,_,meta,_=b._blocks(b.width())
            target=b.event_row["day"]==key and b.event_row["kind"] in ("Задача","Дело")
            assert h.font().strikeOut() is target
            assert not meta.font().strikeOut()
            assert b.height()>=b.required_height(b.width())-1
    assert sum(x.title_struck for x in today_events())==2
win.set_theme(2); wait()
if "--shot" in sys.argv:
    shot=Path(sys.argv[sys.argv.index("--shot")+1])
    assert win.grab().save(str(shot))
find_check=lambda: next(x.parentWidget().findChild(W.QCheckBox,"dayDealCheck") for x in today_events() if x.event_row["kind"]=="Дело")
assert find_check().isChecked()
find_check().click(); ready(win)
assert fc.requests[-1]==("reminders","PATCH",{"id":r["id"],"revision":r["revision"],"instanceDay":key,"completeDay":key,"done":False})
assert not find_check().isChecked()
find_check().click(); ready(win)
assert find_check().isChecked()
assert not next(x for x in events() if x.event_row["kind"]=="Дело" and x.event_row["day"]==next_day).title_struck
task=next(x for x in today_events() if x.event_row["kind"]=="Задача")
win.focus(task.event_row); win.complete_item(); ready(win)
assert not next(x for x in today_events() if x.event_row["kind"]=="Задача").title_struck
win.set_mode(7)
dealrow=next(i for i,row in enumerate(win.table.entries) if row["kind"]=="Дело" and row["day"]==key)
assert win.table.item(dealrow,1).font().strikeOut() and not win.table.item(dealrow,0).font().strikeOut()
win.close()

backend=Backend(); vault=Vault(backend)
w=App(client=fc,vault=vault); w.sync.stop(); ready(w)
def fields(password=FIXTURE_INPUT):
    w.login.setText("andrey"); w.password.setText(password)
assert not w.remember.isChecked()
fields("wrong"); w.remember.setChecked(True); w.sign_in(); ready(w)
assert backend.writes==0 and w.stack.currentIndex()==0
fields(); w.remember.setChecked(False); w.sign_in(); ready(w)
assert backend.writes==0 and w.stack.currentIndex()==1
w.sign_out(); ready(w)
assert not w.login.text() and not w.password.text()
fields(); w.remember.setChecked(True); w.sign_in(); ready(w)
assert backend.writes==1 and w.stack.currentIndex()==1 and not w.password.text()
w.close()
auths=fc.auth
w=App(client=fc,vault=vault); w.sync.stop(); ready(w)
assert fc.auth==auths and w.stack.currentIndex()==0 and w.remember.isChecked()
assert w.password.echoMode()==W.QLineEdit.EchoMode.Password
assert (w.login.text(),w.password.text())==vault.load()
w.enter.click(); ready(w); assert fc.auth==auths+1
w.sign_out(); ready(w)
assert vault.load() is None and not w.remember.isChecked() and not w.password.text()
vault.save("andrey",FIXTURE_INPUT)
w.close(); w=App(client=fc,vault=vault); w.sync.stop(); ready(w)
w.remember.setChecked(False); ready(w)
assert vault.load() is None and not w.password.text()
backend.err=True
fields(); w.remember.setChecked(True); w.sign_in(); ready(w)
assert w.stack.currentIndex()==1 and vault.load() is None and "не удалось" in w.status.text()
w.close()
print("PASS: completion rendering, occurrence checkbox, opt-in save, masked prefill and forgetting")
