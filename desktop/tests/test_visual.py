import os
os.environ["QT_QPA_PLATFORM"]="offscreen"
import sys
from pathlib import Path
from datetime import timedelta
from copy import deepcopy
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from main import setup,App,sample
from visuals import Cat,EventButton,DayButton
import model as m
from local_fixture import isolated_app
from PySide6 import QtCore as C, QtWidgets as W
def wait(ms):
    loop=C.QEventLoop(); C.QTimer.singleShot(ms,loop.quit); loop.exec()
def main():
    app=setup()
    data=sample()
    w=isolated_app(App,sample())
    w.account="andrey"
    w.on_snapshot(data)
    w.show(); w.set_theme(0); wait(120)
    assert w.heading.text()=="Ближайшие дни"
    assert w.nav["План"].text()=="Календарь"
    assert len(w.mini.findChildren(DayButton))==42
    assert len(w.board.findChildren(EventButton))>=4
    cat=w.mast.findChild(Cat); assert cat.waving and cat.timer.isActive()
    a=cat.grab().toImage()
    wait(930)
    assert a!=cat.grab().toImage(),"the paw must actually change native pixels"
    cat.click(); assert not cat.waving and not cat.timer.isActive()
    a=cat.grab().toImage(); wait(130); assert a==cat.grab().toImage()
    cat.click(); assert cat.waving
    assert not w.windowIcon().isNull()
    # Existing task completion, drag semantics and the mini-calendar.
    b=next(b for b in w.board.findChildren(EventButton) if b.event_row["kind"]=="Задача")
    writes=[]
    w.write=lambda *args: writes.append(args)
    b.click(); assert w.complete.isEnabled(); w.complete.click()
    assert writes[-1][2]["task"]["done"]
    w.dragged=b.event_row; w.drop_to_day(m.today()+timedelta(days=1))
    assert writes[-1][2]["task"]["plan"]["date"]==(m.today()+timedelta(days=1)).isoformat()
    size=len(writes); w.dragged=b.event_row; w.drop_to_day(m.today()-timedelta(days=1))
    assert len(writes)==size
    tomorrow=next(x for x in w.mini.findChildren(DayButton) if x.day==m.today()+timedelta(days=1))
    tomorrow.click(); assert w.day==m.today()+timedelta(days=1)
    w.set_mode(31); assert w.content.currentWidget()==w.calendar
    w.calendar.clicked.emit(w.datepick.date().addDays(1)); assert w.mode==1 and w.heading.text()=="Лист дня"
    w.select("Задачи")
    def submit():
        dialog=W.QApplication.activeModalWidget()
        dialog.findChildren(W.QLineEdit)[0].setText("Учебная задача")
        box=dialog.findChild(W.QDialogButtonBox)
        next(x for x in box.buttons() if x.text()=="Сохранить").click()
    C.QTimer.singleShot(100,submit); w.add.click()
    assert writes[-1][2]["task"]["title"]=="Учебная задача"
    for tab in ("Контакты","Записки","Проекты","Пары","Дела","Покупки","Уведомления","Отправленные"):
        w.select(tab); assert w.heading.text()==tab
    # The reference picture contains only synthetic planner events.
    w.select("План"); w.set_day(m.today()); w.set_mode(3)
    w.set_theme(1); assert w.colors[0]=="#111a2b"; w.set_theme(0)
    wait(120)
    if "--shot" in sys.argv:
        assert w.grab().save(str(ROOT/"Рабочий-штаб-Desktop-0.2.png"))
    print("PASS Qt: four views, date selection, task editing, drag rules, waving pet and app icon")
if __name__=="__main__": main()
