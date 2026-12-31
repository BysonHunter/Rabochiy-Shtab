"""Regression for a borderless time column and a real mini-month grid."""
import os, sys
from pathlib import Path
from datetime import timedelta
os.environ.setdefault("QT_QPA_PLATFORM","offscreen")
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from main import setup,App,sample
from visuals import DayButton, EventButton
from local_fixture import isolated_app
from PySide6 import QtCore as C, QtWidgets as W
import model as m

def wait(ms):
    l=C.QEventLoop(); C.QTimer.singleShot(ms,l.quit); l.exec()
app=setup(); w=isolated_app(App,sample()); w.account="andrey"; w.on_snapshot(sample()); w.resize(1434,840)
w.show(); w.set_mode(1); wait(120)
for theme in range(4):
    w.set_theme(theme); wait(75)
    grid=w.mini.findChild(W.QFrame,"miniGrid")
    assert grid is not None
    layout=grid.layout()
    assert layout.columnCount()==7 and layout.rowCount()==7 and layout.spacing()==1
    assert len(grid.findChildren(W.QLabel,"miniWeekday"))==7
    dates=grid.findChildren(DayButton)
    assert len(dates)==42 and all(not b.styleSheet() for b in dates)
    assert min(d.width() for d in dates)>=20
    assert max(d.width() for d in dates)-min(d.width() for d in dates)<=1
    chosen=next(x for x in dates if x.property("current"))
    assert chosen.day==m.today() and len(chosen.event_colors)>=3
    assert all(x.geometry().height()>=x.fontMetrics().height() for x in dates)
    times=w.board.findChildren(W.QLabel,"eventTime")
    assert times and all(t.parentWidget().objectName()=="eventCard" for t in times)
    assert len(set(t.x() for t in times))==1
    assert all("QFrame#eventCard" in t.parentWidget().styleSheet() for t in times)
    assert all(t.width()>=t.fontMetrics().horizontalAdvance(t.text()) for t in times)
w.set_theme(2); wait(150)
if "--shot" in sys.argv: assert w.grab().save(str(ROOT/"Штаб-Desktop-0.2.2.png"))
tomorrow=next(x for x in w.mini.findChildren(DayButton) if x.day==m.today()+timedelta(days=1))
tomorrow.click(); assert w.day==m.today()+timedelta(days=1)
assert w.mini.findChild(W.QFrame,"miniGrid") is not None
w.set_mode(31); assert w.content.currentWidget()==w.calendar
w.set_mode(3); assert w.mini.findChild(W.QFrame,"miniGrid") is not None
print("PASS: borderless time, table with 42 square cells and working quick navigation in all 4 themes")
