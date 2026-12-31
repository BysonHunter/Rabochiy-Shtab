"""Dense board screenshot + geometry regression across platform and text scales."""
import os,sys
os.environ.setdefault("QT_QPA_PLATFORM","offscreen")
from pathlib import Path
from datetime import timedelta
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"baseline" if "--baseline" in sys.argv else ROOT))
from main import setup,App,sample,label
from visuals import EventButton,Cat
from local_fixture import isolated_app
from PySide6 import QtCore as C, QtGui as G, QtWidgets as W
import model as m

def wait(ms):
    loop=C.QEventLoop(); C.QTimer.singleShot(ms,loop.quit); loop.exec()
def fixture():
    d=sample(); now=m.today()
    d["reminders"]["items"]=[]
    texts=["Сверить рабочую программу и методические рекомендации",
           "Проверить практические работы группы и подготовить подробный отзыв",
           "ПроверитьСверхдлинноеНазваниеБезПробеловЧтобыОноТожеПереносилосьПоШирине",
           "Подготовить иллюстрации для презентации"]
    for delta,n in enumerate([11,9,4]):
        for i in range(n):
            start=430+i*38
            d["reminders"]["items"].append({"id":f"{delta}-{i}","revision":1,"title":texts[i%len(texts)],"day":(now+timedelta(days=delta)).isoformat(),"time":m.clock(start),"completed":[]})
    return d

def assert_layout(w):
    card=w.heading.rect(); fm=w.heading.fontMetrics()
    assert card.height()>=fm.height(), (card.height(),fm.height(),w.heading.text())
    rows=w.board.findChildren(EventButton)
    assert len(rows)>20,len(rows)
    for row in rows:
        fg=row.fontMetrics()
        available=row.height()
        if hasattr(row,"required_height"):
            required=row.required_height(row.width())
        else:
            required=2*fg.height()+8
        assert available>=required-1,(available,required,row.width(),fg.height(),row.event_row["kind"])
    scrolls=w.columns.findChildren(W.QScrollArea)
    assert len(scrolls)==3
    assert sum(x.verticalScrollBar().maximum()>0 for x in scrolls)>=2
    for sc in scrolls:
        sc.verticalScrollBar().setValue(sc.verticalScrollBar().maximum())
        wait(30)
        events=sc.widget().findChildren(EventButton)
        if events:
            r=events[-1]; upper=r.mapTo(sc.viewport(),C.QPoint(0,0)); bottom=upper.y()+r.height()
            assert upper.y()>=-1 and bottom<=sc.viewport().height()+1,(upper,bottom,sc.viewport().height())
        sc.verticalScrollBar().setValue(0)
    if hasattr(w,"compact_nav"):
        assert all(x.width()>=x.fontMetrics().horizontalAdvance(x.text()) for x in w.brand_labels)
        for x in [*w.nav.values(),w.theme_button,w.compact_nav]:
            if x.isVisible(): assert x.width()>=x.fontMetrics().horizontalAdvance(x.text())+15, x.text()
        dates=[x for x in w.mini.findChildren(W.QPushButton) if x.objectName()=="miniDay"]
        assert len(dates)==42 and all(x.height()>=x.fontMetrics().height() for x in dates)
        if w.mini_scroll.verticalScrollBar().maximum()>0:
            sb=w.mini_scroll.verticalScrollBar(); sb.setValue(sb.maximum()); wait(30); sb.setValue(0)
    return rows

app=setup(); win=isolated_app(App,sample()); win.account="andrey"; win.on_snapshot(fixture())
win.resize(1120,730); win.show(); wait(140)
win.set_theme(2)
if "--large-text" in sys.argv:
    win.setStyleSheet(win.styleSheet().replace("font-size:13px","font-size:19px")
                            .replace("font-size:37px","font-size:52px"))
    win.render()
wait(160)
assert_layout(win)
if "--shot" in sys.argv:
    win.grab().save(str(ROOT/"Штаб-Desktop-0.2.1-масштаб.png"))
win.resize(1440,860); wait(150); assert_layout(win)
win.set_mode(1); wait(100)
assert win.heading.height()>=win.heading.fontMetrics().height()
assert all(x.height()>=x.required_height(x.width())-1 for x in win.board.findChildren(EventButton))
assert win.mast.findChild(Cat).timer.isActive()
assert not win.windowIcon().isNull()
print("PASS: header, crop-free multiline rows, scroll-to-last and native theme at scale "+os.getenv("QT_SCALE_FACTOR","1"))
