"""Offscreen UI test for second term and unplanned purchases."""
import os,sys
from pathlib import Path
from datetime import timedelta
os.environ.setdefault("QT_QPA_PLATFORM","offscreen")
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from main import setup,App,sample
from local_fixture import isolated_app
from visuals import EventButton
import model as m
from PySide6 import QtCore as C, QtWidgets as W
app=setup()
data=sample(); now=m.today(); key=now.isoformat()
cal=data["calendar"]["data"]
cal["term"]["start"]=(now-timedelta(days=30)).isoformat()
cal["term"]["end"]=(now-timedelta(days=1)).isoformat()
cal["series"]=[]
cal["secondTerm"]={"term":{"start":key,"end":(now+timedelta(days=60)).isoformat()},
                   "series":[{"id":"semester-two","title":"Лекция второго семестра","group":"Тест","room":"1","from":key,"start":590,"end":680,"repeat":"once"}],
                   "exceptions":[]}
cal["purchases"]=[{"id":"unplanned","title":"Покупка без даты","done":False},
                  {"id":"list","title":"Чек-лист","done":False,"items":[{"title":"Тест","done":False}]}]
w=isolated_app(App,data); w.account="andrey"; w.show(); w.set_mode(1)
loop=C.QEventLoop();C.QTimer.singleShot(100,loop.quit);loop.exec()
rows=lambda: [b.event_row for b in w.board.findChildren(EventButton)]
second=next(r for r in rows() if r["item"].get("id")=="semester-two")
w.focus(second)
assert not w.edit.isEnabled() and not w.remove.isEnabled()
assert "веб-версии" in w.status.text()
writes=[]
w.write=lambda *args: writes.append(args)
w.lesson_exception(second["item"],{"kind":"cancel"})
assert not writes
loose=next(r for r in rows() if r["item"].get("id")=="unplanned")
w.focus(loose)
assert not w.remove.isEnabled() and w.complete.isEnabled()
w.complete_item()
assert len(writes)==1 and writes[-1][2]["data"]["purchases"][0]["done"] is True
assert not cal["purchases"][0]["done"],"UI should not mutate the snapshot before ACK"
checklist=next(r for r in rows() if r["item"].get("id")=="list")
w.focus(checklist); assert not w.complete.isEnabled()
assert "веб-версии" in w.status.text()
w.set_day(now+timedelta(days=1))
assert not any(r["item"].get("id")=="semester-two" for r in rows())
assert any(r["item"].get("id")=="unplanned" for r in rows())
w.close()
print("PASS: second-term view-only, loose purchase today/tomorrow, safe completion and checklist guard")
