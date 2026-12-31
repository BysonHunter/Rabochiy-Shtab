import sys
import uuid
from copy import deepcopy
from html import escape
from datetime import timedelta
from pathlib import Path
from PySide6 import QtCore as C, QtGui as G, QtWidgets as W
from client import Client, Error
import model as M
from visuals import Cat, Mast, FlipClock, DropFrame, DayButton, EventButton, Sheet, bell_icon, strike_title
from credential_vault import VaultError, platform_vault

ASSETS=Path(__file__).parent/"assets"
KINDS=["Пара","Задача","Дело","Покупка"]
SECTIONS=["План","Задачи","Дела","Проекты","Покупки","Записки","Контакты"]
MONTHS="Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split()
REPEATS={"once":"Один раз","daily":"Каждый день","weekly":"Каждую неделю","monthly":"Каждый месяц",
         "yearly":"Каждый год","custom":"Выбрать следующую дату","odd":"По нечётным неделям","even":"По чётным неделям"}
THEMES={"Вермеер · светлая":("#f4f7fc","#fefefe","#172343","#cedcf7","#223e8a","#ffffff","#405579","#ebf1fb","#dfe9fa"),
        "Вермеер · тёмная":("#111a2b","#1c293e","#f2ebdd","#475b79","#b5d5f7","#192943","#c0cfe1","#23334c","#304866"),
        "Стимпанк · светлая":("#f4ede0","#fff8ec","#19334a","#c2a673","#284e71","#fff9ed","#4b5a68","#f0e2c7","#dfdfe0"),
        "Стимпанк · тёмная":("#101e2b","#1b2c3a","#fbefd8","#8c7550","#efd099","#1d2c3a","#c6d1da","#223646","#324658")}
def button(text, fn=None, accent=False):
    b=W.QPushButton(text)
    if fn: b.clicked.connect(fn)
    if accent: b.setObjectName("accent")
    return b
def label(text="", name="", wrap=False):
    w=W.QLabel()
    w.setTextFormat(C.Qt.TextFormat.PlainText); w.setText(text); w.setWordWrap(wrap)
    policy=w.sizePolicy(); policy.setVerticalPolicy(W.QSizePolicy.Policy.Minimum); w.setSizePolicy(policy)
    if name: w.setObjectName(name)
    return w
def qdate(d): return C.QDate(d.year,d.month,d.day)
def dateedit(d):
    x=W.QDateEdit(qdate(d)); x.setDisplayFormat("dd.MM.yyyy"); x.setCalendarPopup(True); x.setDateRange(C.QDate(2000,1,1),C.QDate(2099,12,31)); return x
def datestr(w): return w.date().toString("yyyy-MM-dd")
def combo(values):
    c=W.QComboBox()
    for k,v in values: c.addItem(v,k)
    return c
def choose(c,value):
    i=c.findData(value)
    if i>=0: c.setCurrentIndex(i)
def textinput(s,maxlen=120):
    t=W.QLineEdit(s); t.setMaxLength(maxlen); return t
def timeedit(m):
    t=W.QTimeEdit(C.QTime(m//60,m%60)); t.setDisplayFormat("HH:mm"); return t
def mins(t): return t.time().hour()*60+t.time().minute()
def copy_id(): return str(uuid.uuid4())

class Signal(C.QObject):
    finished=C.Signal(object,object)
class Job(C.QRunnable):
    def __init__(self,fun):
        super().__init__(); self.fun=fun; self.signals=Signal()
    def run(self):
        fun,self.fun=self.fun,None
        try: answer=fun()
        except Error as e: self.signals.finished.emit(None,e)
        except Exception:
            self.signals.finished.emit(None,Error("Не удалось обработать ответ Штаба. Попробуй обновить."))
        else: self.signals.finished.emit(answer,None)

class Table(W.QTableWidget):
    def __init__(self,headers, stretch=1):
        super().__init__(0,len(headers)); self.setHorizontalHeaderLabels(headers)
        self.verticalHeader().hide(); self.setShowGrid(False); self.setAlternatingRowColors(True)
        self.setSelectionBehavior(W.QAbstractItemView.SelectionBehavior.SelectRows)
        self.setEditTriggers(W.QAbstractItemView.EditTrigger.NoEditTriggers)
        self.setWordWrap(False)
        h=self.horizontalHeader()
        h.setSectionResizeMode(W.QHeaderView.ResizeMode.ResizeToContents)
        h.setSectionResizeMode(stretch,W.QHeaderView.ResizeMode.Stretch)
    def fill(self, entries, fmt):
        self.entries=entries
        self.setUpdatesEnabled(False); self.clearContents(); self.setRowCount(len(entries))
        for i,row in enumerate(entries):
            for j,txt in enumerate(fmt(row)):
                item=W.QTableWidgetItem(str(txt))
                item.setToolTip("<span>"+escape(str(txt))+"</span>")
                if j==1 and strike_title(row):
                    font=G.QFont(self.font()); font.setStrikeOut(True)
                    item.setFont(font)
                self.setItem(i,j,item)
            self.setRowHeight(i,max(37,self.fontMetrics().height()+14))
        self.setUpdatesEnabled(True)
    def selected(self):
        i=self.currentRow()
        return self.entries[i] if 0<=i<len(self.entries) else None

class Form(W.QDialog):
    def __init__(self,parent,title):
        super().__init__(parent); self.setWindowTitle(title); self.setMinimumWidth(420)
        self.box=W.QVBoxLayout(self); self.fields=W.QFormLayout(); self.box.addLayout(self.fields)
        self.problem=label("","warning",True); self.box.addWidget(self.problem)
        buttons=W.QDialogButtonBox()
        buttons.addButton("Отмена",W.QDialogButtonBox.ButtonRole.RejectRole)
        buttons.addButton("Сохранить",W.QDialogButtonBox.ButtonRole.AcceptRole).setObjectName("accent")
        buttons.rejected.connect(self.reject); buttons.accepted.connect(self.accept); self.box.addWidget(buttons)
    def add(self,key,widget):
        self.fields.addRow(key,widget); return widget

class App(W.QMainWindow):
    def __init__(self,client=None,source=None,vault=None):
        super().__init__()
        self.client=client or Client(); self.data=None; self.shared=None
        self.vault=vault if vault is not None else (platform_vault() if client is None and source is None else None)
        self.has_saved_login=False
        self.account=""; self.day=M.today(); self.mode=3; self.page="План"; self.busy=False; self.offline=False
        self.theme_index=int(C.QSettings().value("theme",0) or 0)%4
        self.setWindowTitle("Рабочий штаб"); self.resize(1440,940); self.setMinimumSize(1000,690)
        self.mini_day=self.day.replace(day=1); self.dragged=None
        self.pool=C.QThreadPool(self); self.pool.setMaxThreadCount(1)
        self.logo=G.QPixmap(str(ASSETS/"maneki-neko.webp"))
        if not self.logo.isNull(): self.setWindowIcon(G.QIcon(self.logo))
        self.stack=W.QStackedWidget(); self.setCentralWidget(self.stack)
        self.build_sign_in(); self.build_main(); self.set_theme(self.theme_index); self.tick()
        self.timer=C.QTimer(self); self.timer.timeout.connect(self.tick); self.timer.start(1000)
        self.sync=C.QTimer(self); self.sync.timeout.connect(self.background); self.sync.start(30000)
        if source: self.on_snapshot(source)
        elif self.vault: self.prefill_login()
    def build_sign_in(self):
        outer=W.QWidget(); l=W.QVBoxLayout(outer)
        l.addStretch()
        line=W.QHBoxLayout(); line.addStretch()
        card=W.QFrame(); card.setObjectName("card"); card.setFixedWidth(410)
        col=W.QVBoxLayout(card); col.setContentsMargins(35,32,35,34); col.setSpacing(14)
        col.addWidget(Cat(61))
        col.addWidget(label("РАБОЧИЙ ШТАБ","eyebrow")); col.addWidget(label("Вход в Штаб","hero"))
        col.addWidget(label("Войди тем же логином и паролем, что на сайте.", "muted",True))
        self.login=textinput("",64); self.login.setPlaceholderText("Логин Штаба"); self.login.setAccessibleName("Логин Штаба"); self.login.returnPressed.connect(lambda:self.password.setFocus())
        self.password=textinput("",128); self.password.setPlaceholderText("Пароль"); self.password.setAccessibleName("Пароль")
        self.password.setEchoMode(W.QLineEdit.EchoMode.Password); self.password.returnPressed.connect(self.sign_in)
        self.login.textEdited.connect(self.password.clear)
        col.addWidget(self.login); col.addWidget(self.password)
        self.remember=W.QCheckBox("Запомнить вход на этом компьютере")
        self.remember.setEnabled(self.vault is not None)
        self.remember.setToolTip("Пароль хранится в системном хранилище." if self.vault else "Системное хранилище паролей недоступно.")
        self.remember.toggled.connect(self.remember_toggled); col.addWidget(self.remember)
        if self.vault is None and sys.platform.startswith("linux"):
            col.addWidget(label("Для запоминания входа нужны системная связка ключей и secret-tool.","muted",True))
        self.enter=button("Войти",self.sign_in,True); col.addWidget(self.enter)
        self.sign_error=label("","warning",True); col.addWidget(self.sign_error)
        line.addWidget(card); line.addStretch(); l.addLayout(line); l.addStretch()
        self.stack.addWidget(outer)
    def build_main(self):
        root=W.QWidget(); self.stack.addWidget(root)
        shell=W.QVBoxLayout(root); shell.setContentsMargins(0,0,0,0); shell.setSpacing(0)
        self.mast=Mast(); mast=W.QHBoxLayout(self.mast); mast.setContentsMargins(36,0,36,0); mast.setSpacing(10)
        mast.addWidget(Cat()); brand=W.QVBoxLayout(); brand.setSpacing(0); brand.setAlignment(C.Qt.AlignmentFlag.AlignVCenter)
        self.brand_labels=[label("Рабочий штаб","brandTitle"),label("Календарь и задачи","brandSub")]
        for item in self.brand_labels:
            policy=item.sizePolicy(); policy.setHorizontalPolicy(W.QSizePolicy.Policy.Minimum); item.setSizePolicy(policy)
            brand.addWidget(item)
        self.brand_box=W.QWidget(); self.brand_box.setLayout(brand); mast.addWidget(self.brand_box); mast.addStretch(1)
        self.nav={}
        for name in SECTIONS:
            b=button("Календарь" if name=="План" else name,lambda _,s=name:self.select(s))
            b.setObjectName("mastButton"); b.setCheckable(True); mast.addWidget(b); self.nav[name]=b
        self.theme_button=button("◐ Тема",self.theme_menu); self.theme_button.setObjectName("mastButton"); mast.addWidget(self.theme_button)
        self.compact_nav=button("Разделы ▾",self.sections_menu); self.compact_nav.setObjectName("mastButton"); mast.addWidget(self.compact_nav); self.compact_nav.hide()
        self.mast.resized.connect(self.fit_mast)
        mast.addStretch(1)
        notice=button("",self.notices_menu); notice.setIcon(bell_icon()); notice.setIconSize(C.QSize(20,20)); notice.setFixedWidth(40); notice.setObjectName("mastButton"); notice.setAccessibleName("Уведомления"); notice.setToolTip("Уведомления"); mast.addWidget(notice)
        self.time=FlipClock(); mast.addWidget(self.time); shell.addWidget(self.mast)
        body=W.QWidget(); interior=W.QVBoxLayout(body); interior.setContentsMargins(24,22,24,10); interior.setSpacing(12); shell.addWidget(body,1)
        header=W.QFrame(); header.setObjectName("heroCard")
        header.setSizePolicy(W.QSizePolicy.Policy.Preferred,W.QSizePolicy.Policy.Minimum)
        hl=W.QHBoxLayout(header); hl.setSizeConstraint(W.QLayout.SizeConstraint.SetMinimumSize)
        hl.setContentsMargins(20,14,20,14)
        text=W.QVBoxLayout(); text.setSpacing(2)
        self.kicker=label("","eyebrow"); self.heading=label("Ближайшие дни","hero"); self.subtitle=label("","muted")
        for w in (self.kicker,self.heading,self.subtitle): text.addWidget(w)
        hl.addLayout(text); hl.addStretch()
        self.add=button("＋ Создать",self.add_item,True); hl.addWidget(self.add)
        interior.addWidget(header)
        self.schedule=W.QFrame(); self.schedule.setObjectName("card")
        sb=W.QVBoxLayout(self.schedule); sb.setContentsMargins(9,8,9,8); sb.setSpacing(7)
        bar=W.QHBoxLayout()
        self.previous=button("‹",lambda:self.step(-1)); self.previous.setAccessibleName("Предыдущий период"); bar.addWidget(self.previous)
        bar.addWidget(button("Сегодня",lambda:self.set_day(M.today())))
        self.next=button("›",lambda:self.step(1)); self.next.setAccessibleName("Следующий период"); bar.addWidget(self.next)
        self.range_title=label("","rangeTitle"); bar.addWidget(self.range_title); bar.addStretch()
        self.datepick=dateedit(self.day); self.datepick.dateChanged.connect(self.date_changed); self.datepick.hide()
        modebox=W.QFrame(); modebox.setObjectName("segmented")
        modes=W.QHBoxLayout(modebox); modes.setContentsMargins(3,3,3,3); modes.setSpacing(2)
        self.modes={}
        for n,s in ((1,"День"),(3,"3 дня"),(7,"Неделя"),(31,"Месяц")):
            b=button(s,lambda _,n=n:self.set_mode(n)); b.setObjectName("segment"); b.setCheckable(True); modes.addWidget(b); self.modes[n]=b
        bar.addWidget(modebox); sb.addLayout(bar)
        sl=W.QHBoxLayout(); self.scope=combo([("own","Мой"),("marina","Календарь Марины")]); self.scope.hide(); self.scope.currentIndexChanged.connect(self.change_scope)
        self.scope_group=W.QFrame(); self.scope_group.setObjectName("segmented")
        slb=W.QHBoxLayout(self.scope_group); slb.setContentsMargins(3,3,3,3); slb.setSpacing(2)
        self.scope_buttons=[]
        for i,k in enumerate(("Мой","Календарь Марины")):
            b=button(k,lambda _,i=i:self.scope.setCurrentIndex(i)); b.setObjectName("segment"); b.setCheckable(True); self.scope_buttons.append(b); slb.addWidget(b)
        sl.addWidget(self.scope_group); sl.addStretch(); sb.addLayout(sl)
        interior.addWidget(self.schedule)
        self.actions=W.QWidget(); al=W.QHBoxLayout(self.actions); al.setContentsMargins(0,0,0,0)
        self.edit=button("Изменить",self.edit_item); al.addWidget(self.edit)
        self.complete=button("Готово / отменить",self.complete_item); al.addWidget(self.complete)
        self.remove=button("Убрать…",self.remove_item); al.addWidget(self.remove)
        self.send=button("Отправить…",self.send_item); al.addWidget(self.send); al.addStretch()
        self.filter=textinput("",100); self.filter.setPlaceholderText("Поиск по названию"); self.filter.textChanged.connect(self.render); al.addWidget(self.filter)
        interior.addWidget(self.actions)
        self.content=W.QStackedWidget(); interior.addWidget(self.content,1)
        self.table=Table(["Время / дата","Название","Тип / детали","Статус"])
        self.table.doubleClicked.connect(self.edit_item)
        self.table.itemSelectionChanged.connect(self.buttons)
        self.content.addWidget(self.table)
        self.board=W.QWidget(); board_shell=W.QHBoxLayout(self.board); board_shell.setContentsMargins(0,0,0,0); board_shell.setSpacing(10)
        self.columns=W.QWidget(); self.boards=W.QHBoxLayout(self.columns); self.boards.setContentsMargins(0,0,0,0); self.boards.setSpacing(10)
        board_shell.addWidget(self.columns,1); self.mini=W.QFrame(); self.mini.setObjectName("card"); self.mini.setFixedWidth(244)
        mini_outer=W.QVBoxLayout(self.mini); mini_outer.setContentsMargins(1,1,1,1)
        self.mini_scroll=W.QScrollArea(); self.mini_scroll.setWidgetResizable(True); self.mini_scroll.setFrameShape(W.QFrame.Shape.NoFrame)
        self.mini_scroll.setHorizontalScrollBarPolicy(C.Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        mini_body=W.QWidget(); mini_body.setObjectName("eventList")
        self.mini_layout=W.QVBoxLayout(mini_body); self.mini_layout.setSizeConstraint(W.QLayout.SizeConstraint.SetMinimumSize)
        self.mini_layout.setContentsMargins(10,11,10,11); self.mini_layout.setSpacing(7)
        self.mini_scroll.setWidget(mini_body); mini_outer.addWidget(self.mini_scroll)
        board_shell.addWidget(self.mini); self.content.addWidget(self.board)
        self.calendar=W.QCalendarWidget(); self.calendar.setLocale(C.QLocale("ru_RU")); self.calendar.setGridVisible(True)
        self.calendar.activated.connect(lambda d:(self.set_mode(1),self.date_changed(d)))
        self.calendar.clicked.connect(lambda d:(self.set_mode(1),self.date_changed(d)))
        self.calendar.currentPageChanged.connect(self.calendar_page)
        self.content.addWidget(self.calendar)
        bottom=W.QHBoxLayout()
        self.manage=button("Управление занятиями",lambda:self.select("Пары")); bottom.addWidget(self.manage)
        self.status=label("","muted",True); bottom.addWidget(self.status,1)
        self.who=label("","muted"); bottom.addWidget(self.who)
        self.update_button=button("↻ Обновить",self.reload); bottom.addWidget(self.update_button)
        bottom.addWidget(button("Выйти",self.sign_out))
        interior.addLayout(bottom)
        refresh=G.QShortcut(G.QKeySequence("F5"),self); refresh.activated.connect(self.reload)
    def fit_mast(self):
        if not hasattr(self,"time"): return
        labels=[*self.nav.values(),self.theme_button]
        for widget in [*labels,*self.brand_labels,self.compact_nav]: widget.ensurePolished()
        brand=max(w.fontMetrics().horizontalAdvance(w.text())+6 for w in self.brand_labels)
        self.brand_box.setMinimumWidth(brand)
        def button_width(b): return b.fontMetrics().horizontalAdvance(b.text())+24
        wide=sum(button_width(b) for b in labels)+10*(len(labels)+6)+brand+42+40+116+72
        compact=self.mast.width()<wide
        for b in labels:
            b.setVisible(not compact)
            b.setMinimumWidth(button_width(b) if not compact else 0)
        self.compact_nav.setVisible(compact)
        self.compact_nav.setMinimumWidth(button_width(self.compact_nav))
    def sections_menu(self):
        menu=W.QMenu(self)
        for k,b in self.nav.items(): menu.addAction(b.text(),lambda _=False,k=k:self.select(k))
        menu.addSeparator(); menu.addAction("Тема",self.theme_menu)
        menu.exec(G.QCursor.pos())
    def theme_menu(self):
        menu=W.QMenu(self)
        for i,k in enumerate(THEMES):
            ac=menu.addAction(k); ac.setCheckable(True); ac.setChecked(i==self.theme_index); ac.triggered.connect(lambda _,i=i:self.set_theme(i))
        menu.exec(G.QCursor.pos())
    def notices_menu(self):
        menu=W.QMenu(self)
        menu.addAction("Новые уведомления",lambda:self.select("Уведомления"))
        menu.addAction("Отправленные",lambda:self.select("Отправленные"))
        menu.exec(G.QCursor.pos())
    def set_theme(self,index):
        self.theme_index=index; C.QSettings().setValue("theme",index); self.mast.theme=index; self.mast.update(); self.time.theme=index; self.time.update()
        bg,paper,fg,line,accent,on,muted,soft,picked=list(THEMES.values())[index]
        self.colors=(bg,paper,fg,line,accent,on,muted,soft,picked)
        self.setStyleSheet(f"""
        QWidget {{color:{fg};font-size:13px;}} QMainWindow,QDialog {{background:{bg};}}
        QFrame#card,QFrame#daycard,QTableWidget,QCalendarWidget {{background:{paper};border:1px solid {line};border-radius:11px;}}
        QFrame#heroCard {{background:qlineargradient(x1:0,y1:0,x2:1,y2:0,stop:0 {paper},stop:1 {soft});border:1px solid {line};border-radius:11px; min-height:82px;}}
        QFrame#dayhead {{background:{soft};border-bottom:1px solid {line};border-top-left-radius:9px;border-top-right-radius:9px;}}
        QFrame#dayhead[selected=true] {{background:{picked};}}
        QFrame#segmented {{background:{soft};border:1px solid {line};border-radius:10px;}}
        QLabel#hero {{font-size:37px;font-weight:700;}}
        QLabel#brandTitle {{font-size:18px;font-weight:700;color:#fff4dd;}}
        QLabel#brandSub {{font-size:11px;color:#d0dbe8;}}
        QLabel#eyebrow {{font-size:10px;font-weight:700;color:{muted};letter-spacing:1px;}}
        QLabel#muted {{color:{muted};}} QLabel#warning {{font-weight:600;}}
        QLabel#day {{font-size:16px;font-weight:700;}} QLabel#rangeTitle {{font-size:14px;font-weight:700;}}
        QLabel#daynum {{background:{paper};color:{accent};font-size:23px;font-weight:700;border-radius:8px;}}
        QLabel#daynum[selected=true] {{background:{accent};color:{on};}}
        QLabel#badge {{background:{paper};color:{muted};font-size:9px;font-weight:600;border-radius:6px;padding:2px 6px;}}
        QLabel#count {{font-size:10px;color:{muted};}}
        QPushButton,QComboBox,QLineEdit,QDateEdit,QTimeEdit,QSpinBox,QTextEdit {{background:{paper};border:1px solid {line};border-radius:7px;padding:6px 9px;min-height:17px;}}
        QPushButton:hover,QPushButton:focus,QLineEdit:focus,QTableWidget:focus {{border:1px solid {accent};}}
        QPushButton:disabled {{color:{muted};}} QPushButton#accent {{background:{accent};color:{on};border-color:{accent};font-size:15px;font-weight:700;padding:10px 15px;}}
        QPushButton#mastButton {{background:#192e50;color:#f3eddf;border:1px solid #4c607e;font-weight:700;}}
        QPushButton#mastButton:hover,QPushButton#mastButton:checked {{background:#31486a;color:#fff4dd;border-color:#ada07b;}}
        QPushButton#segment {{background:{soft};border:1px solid transparent;color:{muted};font-weight:700;}} QPushButton#segment:checked {{background:{paper};color:{accent};border-color:{line};}}
        QFrame#miniGrid {{background:{line};}}
        QLabel#miniWeekday {{background:{soft};color:{muted};font-size:10px;font-weight:600;}}
        QPushButton#miniDay {{padding:2px 0 7px;border:1px solid transparent;border-radius:0;background:{paper};color:{fg};font-size:11px;font-weight:600;}}
        QPushButton#miniDay[outside=true] {{background:{bg};color:{muted};}}
        QPushButton#miniDay[range=true] {{background:{picked};color:{accent};}}
        QPushButton#miniDay[current=true] {{background:{accent};color:{on};}}
        QPushButton#miniDay:hover,QPushButton#miniDay:focus {{border-color:{accent};}}
        QPushButton#miniDay[current=true]:focus {{border-color:{on};}}
        QLabel#eventTime {{background:transparent;border:0;border-radius:0;color:{fg};font-size:14px;font-weight:700;}}
        QPushButton#quiet {{border:1px solid transparent;text-align:left;color:{muted};font-weight:700;}}
        QPushButton#quiet:hover {{border-color:{line};color:{accent};}}
        QCheckBox#dayDealCheck {{spacing:0px;}}
        QCheckBox#dayDealCheck::indicator {{width:17px;height:17px;}}
        QScrollArea,QWidget#eventList {{background:{paper};}}
        QTableWidget {{alternate-background-color:{bg};selection-background-color:{accent};selection-color:{on};}}
        QHeaderView::section {{background:{paper};color:{muted};border:0;border-bottom:1px solid {line};padding:8px;font-size:12px;}}
        QCalendarWidget QToolButton {{color:{fg};background:{paper};padding:5px;}}
        QCalendarWidget QAbstractItemView {{background:{paper};selection-background-color:{accent};selection-color:{on};color:{fg};}}
        """)
        self.fit_mast()
        if self.data: self.render()
    def tick(self): self.time.tick()
    def background(self):
        if self.data and not self.busy and not W.QApplication.activeModalWidget() and self.isVisible():
            self.reload()
    def start(self,fun,then,*,signing=False,recover=True):
        if self.busy: return
        self.busy=True; self.enter.setEnabled(False); self.buttons()
        if not signing: self.status.setText("Синхронизация…")
        if signing:
            self.login.setEnabled(False); self.password.setEnabled(False); self.remember.setEnabled(False)
        j=Job(fun)
        def finish(result,err):
            self.busy=False; self.enter.setEnabled(True); self.buttons()
            if signing:
                self.login.setEnabled(True); self.password.setEnabled(True)
                self.remember.setEnabled(self.vault is not None)
            if err:
                if signing: self.sign_error.setText(str(err))
                elif err.status==401:
                    self.clear_session(); self.sign_error.setText(str(err))
                else:
                    self.status.setText(str(err))
                    if err.status==409 and recover:
                        W.QMessageBox.warning(self,"Штаб",str(err)); self.reload()
            else: then(result)
        j.signals.finished.connect(finish,C.Qt.ConnectionType.QueuedConnection)
        self.job=j; self.pool.start(j)
    def prefill_login(self):
        def run():
            try: return self.vault.load(),False
            except VaultError: return None,True
        def done(result):
            credentials,failed=result
            if failed:
                self.sign_error.setText("Не удалось прочитать системное хранилище. Можно войти вручную.")
            elif credentials:
                user,pw=credentials
                self.has_saved_login=True
                self.login.setText(user); self.password.setText(pw)
                self.remember.setChecked(True); self.enter.setFocus()
        self.start(run,done,signing=True)

    def remember_toggled(self,enabled):
        if enabled or not self.has_saved_login or not self.vault or self.busy: return
        self.password.clear()
        def run():
            try: self.vault.forget(); return True
            except VaultError: return False
        def done(removed):
            if removed: self.has_saved_login=False
            else:
                self.remember.setChecked(True)
                self.sign_error.setText("Не удалось удалить сохранённый вход. Проверь системное хранилище.")
        self.start(run,done,signing=True)

    def sign_in(self):
        if self.busy: return
        user=self.login.text().strip().lower(); pw=self.password.text()
        remember=self.vault is not None and self.remember.isChecked()
        self.password.clear(); self.sign_error.clear()
        if not user or not pw:
            self.sign_error.setText("Введи логин и пароль."); return
        def run():
            self.client.sign_in(user,pw)
            try: data=self.client.snapshot()
            except Exception:
                self.client.jar.clear()
                raise
            if remember:
                try: self.vault.save(user,pw)
                except VaultError: return data,False
            return data,True
        def done(result):
            data,saved=result
            if remember and saved: self.has_saved_login=True
            self.account=user; self.on_snapshot(data)
            if not saved: self.status.setText("Вход выполнен, но сохранить пароль в системном хранилище не удалось.")
        self.start(run,done,signing=True)

    def sign_out(self):
        if self.busy: return
        forget=self.vault is not None and self.has_saved_login
        def run():
            try: self.client.sign_out()
            except Error: pass
            if forget:
                try: self.vault.forget()
                except VaultError: return False
            return True
        def done(removed):
            if removed:
                self.has_saved_login=False
                self.remember.setChecked(False)
            self.clear_session(); self.login.clear()
            self.sign_error.setText("" if removed else "Выход выполнен, но сохранённый вход не удалён. Проверь системное хранилище.")
        self.start(run,done)
    def clear_session(self):
        self.client.jar.clear(); self.data=None; self.shared=None; self.current=None; self.account=""
        self.scope.blockSignals(True); self.scope.setCurrentIndex(0); self.scope.blockSignals(False)
        self.table.fill([],lambda _:[]); self.clean_board(); self.stack.setCurrentIndex(0); self.password.clear()
    def on_snapshot(self,data):
        old=self.data
        self.data=data; self.offline=False
        self.who.setText({"andrey":"Андрей","marina":"Марина"}.get(self.account,"Тестовый профиль"))
        self.scope_group.setVisible(self.account=="andrey")
        self.stack.setCurrentIndex(1)
        if old!=data: self.render()
        self.status.setText("Синхронизировано с сервером · "+M.datetime.now(M.MSK).strftime("%H:%M:%S")+" МСК")
    def reload(self):
        if not self.data: return
        # Capture widget state before starting background work.
        shared=self.scope.currentData()=="marina"
        def run(): return self.client.snapshot(),self.client.request("/api/calendar/marina") if shared else None
        def done(p):
            changed=self.shared!=p[1]; self.shared=p[1]; self.on_snapshot(p[0])
            if changed: self.render()
        self.start(run,done,recover=False)
    def change_scope(self):
        self.render()
        if self.data and self.scope.currentData()=="marina": self.reload()
    def select(self,name):
        self.page=name; self.filter.clear(); self.render()
    def set_mode(self,n):
        self.mode=n; self.render()
    def date_changed(self,d):
        self.set_day(d.toPython())
    def set_day(self,d):
        self.day=d; self.mini_day=d.replace(day=1); self.datepick.blockSignals(True); self.datepick.setDate(qdate(d)); self.datepick.blockSignals(False); self.render()
    def step(self,delta):
        if self.mode==31: self.set_day(qdate(self.day).addMonths(delta).toPython())
        else: self.set_day(self.day+timedelta(days=self.mode*delta))
    def calendar_page(self,y,m):
        if self.mode==31 and (self.day.year,self.day.month)!=(y,m):
            self.set_day(M.date(y,m,1))
    def shared_mode(self):
        return self.page=="План" and self.scope.currentData()=="marina"
    def active_agenda(self,d,include_unplanned=True):
        if self.shared_mode():
            return M.agenda({"calendar":self.shared},d,True) if self.shared else []
        return M.agenda(self.data,d,include_unplanned=include_unplanned)
    def clean_board(self):
        while self.boards.count():
            w=self.boards.takeAt(0).widget()
            if w: w.setParent(None); w.deleteLater()
    def shown_dates(self):
        if self.mode==7:
            first=M.monday(self.day); return [first+timedelta(days=i) for i in range(7)]
        return [self.day+timedelta(days=i) for i in range(1 if self.mode==1 else 3)]
    def pretty_range(self):
        days=self.shown_dates()
        if self.mode==31: return f"{MONTHS[self.day.month-1]} {self.day.year}"
        if len(days)==1: return M.caption(days[0])
        a,b=days[0],days[-1]
        return f"{a.day}–{M.caption(b)}" if a.month==b.month else f"{M.caption(a)} – {M.caption(b)}"
    def gap_rows(self,rows,day):
        if day<M.today(): return []
        at=480; gaps=[]
        for r in rows:
            if r["kind"] not in ("Пара","Задача") or r["start"] is None or r["end"]<=at: continue
            if r["start"]>at:
                gaps.append({"kind":"Окно","item":{"title":"Свободное окно"},"start":at,"end":r["start"],"done":False,"day":day.isoformat(),"instance":None})
            at=max(at,r["end"])
        if at<1320: gaps.append({"kind":"Окно","item":{"title":"Свободное окно"},"start":at,"end":1320,"done":False,"day":day.isoformat(),"instance":None})
        return gaps
    def render_mini(self):
        lay=self.mini_layout
        while lay.count():
            el=lay.takeAt(0).widget()
            if el: el.setParent(None); el.deleteLater()
        lay.addWidget(label("БЫСТРЫЙ ПЕРЕХОД","eyebrow"))
        head=W.QWidget(); hl=W.QHBoxLayout(head); hl.setContentsMargins(0,0,0,0); hl.setSpacing(3)
        d=self.mini_day
        hl.addWidget(label(f"{MONTHS[d.month-1]} {d.year}","day")); hl.addStretch()
        for delta,txt in ((-1,"‹"),(1,"›")):
            b=button(txt,lambda _,delta=delta:self.mini_step(delta)); b.setFixedWidth(25); hl.addWidget(b)
        lay.addWidget(head)
        grid=W.QFrame(); grid.setObjectName("miniGrid")
        g=W.QGridLayout(grid); g.setContentsMargins(1,1,1,1); g.setSpacing(1); first=M.monday(d)
        for i,k in enumerate(("Пн","Вт","Ср","Чт","Пт","Сб","Вс")):
            g.setColumnStretch(i,1)
            w=label(k,"miniWeekday"); w.setAlignment(C.Qt.AlignmentFlag.AlignCenter); w.setMinimumHeight(18); g.addWidget(w,0,i)
        colors=({"Пара":"#6488c8","Задача":"#365caa","Дело":"#8456a8","Покупка":"#a77130"} if self.theme_index%2==0 else
                {"Пара":"#91bdf1","Задача":"#65a8dc","Дело":"#dba4f0","Покупка":"#efbe81"})
        shown=self.shown_dates()
        for i in range(42):
            day=first+timedelta(days=i)
            x=DayButton(str(day.day),self.drop_to_day,day); x.clicked.connect(lambda _,day=day:self.set_day(day)); x.setObjectName("miniDay")
            x.setProperty("range",day in shown); x.setProperty("current",day==self.day); x.setProperty("outside",day.month!=d.month and day not in shown)
            x.setMinimumHeight(26); types={r["kind"] for r in self.active_agenda(day,include_unplanned=False)}
            if types:
                x.setToolTip(M.caption(day)+" · "+", ".join(k for k in colors if k in types))
                if day.month==d.month: x.set_event_colors(tuple(colors[k] for k in colors if k in types))
            x.setAccessibleName(M.caption(day)); g.addWidget(x,1+i//7,i%7)
        lay.addWidget(grid)
        legend=W.QLabel()
        legend.setObjectName("count"); legend.setTextFormat(C.Qt.TextFormat.RichText); legend.setWordWrap(True)
        legend.setText(" &nbsp; ".join(f'<span style="color:{color}">●</span> {title}'
                     for color,title in zip(colors.values(),("Пары","Задачи","Дела","Покупки"))))
        legend.setSizePolicy(W.QSizePolicy.Policy.Preferred,W.QSizePolicy.Policy.Minimum); lay.addWidget(legend)
        lay.addWidget(label(self.pretty_range()+" · Открыто на доске","muted",True))
        lay.addWidget(label("Перетащи задачу или дело на колонку либо дату справа.","muted",True))
        full=button("Развернуть месяц  ↗",lambda:self.set_mode(31)); lay.addWidget(full); lay.addStretch()
    def mini_step(self,n):
        self.mini_day=qdate(self.mini_day).addMonths(n).toPython(); self.render_mini()
    def render(self,*_):
        if not self.data: return
        self.current=None
        for n,b in self.nav.items(): b.setChecked(n==self.page)
        for n,b in self.modes.items(): b.setChecked(n==self.mode)
        for i,b in enumerate(self.scope_buttons): b.setChecked(i==self.scope.currentIndex())
        self.schedule.setVisible(self.page=="План"); self.actions.setVisible(self.page!="План")
        self.manage.setVisible(self.page=="План")
        self.heading.setText({1:"Лист дня",3:"Ближайшие дни",7:"Неделя",31:"Месяц"}[self.mode] if self.page=="План" else self.page)
        self.kicker.setText((MONTHS[self.day.month-1]+" "+str(self.day.year)).upper() if self.page=="План" else "РАБОЧИЙ ШТАБ")
        self.subtitle.setText((M.DAYS[self.day.weekday()].lower()+", "+M.caption(self.day)) if self.page=="План" else "Календарь и задачи")
        self.range_title.setText(self.pretty_range())
        self.nav["Покупки"].setText("Покупки  "+str(sum(not a["done"] for a in self.data["calendar"]["data"].get("purchases",[]))))
        self.fit_mast()
        query=self.filter.text().casefold().strip() if self.page!="План" else ""
        def match(row): return query in row["item"]["title"].casefold()
        if self.page=="План" and self.mode==31:
            self.content.setCurrentWidget(self.calendar)
            self.calendar.blockSignals(True); self.calendar.setSelectedDate(qdate(self.day))
            self.calendar.setCurrentPage(self.day.year,self.day.month)
            self.calendar.setDateTextFormat(C.QDate(),G.QTextCharFormat())
            for i in range(1,M.monthrange(self.day.year,self.day.month)[1]+1):
                d=self.day.replace(day=i)
                if self.active_agenda(d,include_unplanned=False):
                    fmt=G.QTextCharFormat(); fmt.setFontWeight(G.QFont.Weight.Bold); fmt.setForeground(G.QColor(self.colors[4])); self.calendar.setDateTextFormat(qdate(d),fmt)
            self.calendar.blockSignals(False)
        elif self.page=="План" and self.mode in (1,3):
            self.content.setCurrentWidget(self.board); self.clean_board()
            for d in self.shown_dates():
                self.draw_day(d)
            self.render_mini()
        else:
            self.content.setCurrentWidget(self.table)
            rows=self.list_rows()
            self.table.fill([r for r in rows if match(r)],lambda r:[self.when(r),r["item"]["title"],
                         r["kind"]+" · "+self.detail(r) if self.detail(r) else r["kind"],"Готово" if r["done"] else ""])
        self.buttons()
    def draw_day(self,d):
        rows=self.active_agenda(d)
        col=Sheet(self.drop_to_day,d,self.theme_index%2==1) if self.mode==1 else DropFrame(self.drop_to_day,d)
        if self.mode!=1: col.setObjectName("daycard")
        l=W.QVBoxLayout(col); l.setContentsMargins(43 if self.mode==1 else 1,1,1,1); l.setSpacing(2)
        dh=W.QFrame(); dh.setObjectName("dayhead"); dh.setProperty("selected",d==self.day)
        bar=W.QHBoxLayout(dh); bar.setContentsMargins(9,8,9,8); bar.setSpacing(8)
        num=label(f"{d.day:02}","daynum"); num.setProperty("selected",d==self.day)
        num.setAlignment(C.Qt.AlignmentFlag.AlignCenter); num.setFixedSize(40,42); bar.addWidget(num)
        details=W.QVBoxLayout(); details.setSpacing(1)
        details.addWidget(label(M.DAYS[d.weekday()],"day"))
        a=sum(r["kind"]=="Пара" for r in rows); b=len(rows)-a
        details.addWidget(label(f"Пар: {a} · Событий: {b}","count"))
        if self.mode==1:
            details.addWidget(label(f"Готово: {sum(r['done'] for r in rows)} из {b}","count"))
        bar.addLayout(details); bar.addStretch()
        diff=(d-M.today()).days
        if diff in (0,1,2): bar.addWidget(label(("Сегодня","Завтра","Послезавтра")[diff],"badge"),0,C.Qt.AlignmentFlag.AlignTop)
        l.addWidget(dh)
        sc=W.QScrollArea(); sc.setWidgetResizable(True); sc.setFrameShape(W.QFrame.Shape.NoFrame); sc.setHorizontalScrollBarPolicy(C.Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        inside=DropFrame(self.drop_to_day,d); inside.setObjectName("eventList")
        if self.mode==1:
            sc.setStyleSheet("QScrollArea {background:transparent;} QScrollArea > QWidget > QWidget {background:transparent;}")
            sc.viewport().setAutoFillBackground(False)
            inside.setStyleSheet("QFrame#eventList {background:transparent;}")
        listing=W.QVBoxLayout(inside); listing.setSizeConstraint(W.QLayout.SizeConstraint.SetMinimumSize); listing.setContentsMargins(9,7,9,4); listing.setSpacing(6)
        allrows=rows+([] if self.shared_mode() else self.gap_rows(rows,d))
        for r in sorted(allrows,key=lambda r: r["start"] if r["start"] is not None else 1440):
            self.draw_record(r,listing)
        if not allrows: listing.addWidget(label("Нет событий","muted"))
        listing.addStretch(); sc.setWidget(inside); l.addWidget(sc,1)
        if not self.shared_mode():
            add=button("＋ Добавить событие",lambda _,d=d:self.add_at(d.isoformat())); add.setObjectName("quiet"); l.addWidget(add)
        self.boards.addWidget(col,1)
    def draw_record(self,r,layout):
        kind=r["kind"]; gap=kind=="Окно"; one=self.mode==1
        color,bg=("#607491",self.colors[1]) if gap else {
            "Пара":("#557eaf","#ebf1fa"),"Задача":("#4567ad","#eaf0fd"),"Дело":("#8256a5","#f4edf9"),"Покупка":("#ab783b","#fff4df")}[kind]
        if self.theme_index%2 and not gap: bg={"Пара":"#253d57","Задача":"#28405b","Дело":"#3e3251","Покупка":"#423520"}[kind]; color=self.colors[6]
        rbox=W.QFrame(); rbox.setObjectName("eventCard")
        rbox.setSizePolicy(W.QSizePolicy.Policy.Preferred,W.QSizePolicy.Policy.Fixed)
        rbox.setStyleSheet(f"QFrame#eventCard {{background:{bg};border:1px {'dashed' if gap else 'solid'} {self.colors[3]};border-left:3px solid {color};border-radius:8px;}}")
        l=W.QHBoxLayout(rbox); l.setContentsMargins(7,3,4,3); l.setSpacing(4)
        if one:
            clock_label=label(self.when(r),"eventTime")
            clock_label.ensurePolished()
            fm=clock_label.fontMetrics()
            clock_label.setMinimumWidth(max(fm.horizontalAdvance(t) for t in (clock_label.text(),"00:00–00:00","Без времени"))+8)
            l.addWidget(clock_label,0,C.Qt.AlignmentFlag.AlignVCenter)
        title=r["item"]["title"]
        if gap:
            d=r["end"]-r["start"]; duration=(f"{d//60} ч " if d>=60 else "")+(f"{d%60} мин" if d%60 else "")
            suffix=duration.strip()
        else: suffix=kind+(" · Готово" if r["done"] and kind not in ("Задача","Дело") else "")
        meta=(self.when(r)+" · " if not one else "")+suffix
        b=EventButton(title,meta,self,r); b.setCheckable(not gap)
        b.setStyleSheet(f"QPushButton {{text-align:left;background:transparent;border:1px solid transparent;padding:4px 2px;color:{self.colors[2]};}} QPushButton:hover,QPushButton:checked{{border-color:{color};}}")
        b.setAccessibleName(kind+" "+title+(" · выполнено" if r["done"] else "")); b.setToolTip("<span>"+escape(title)+"<br>"+escape(self.detail(r))+"</span>")
        if gap: b.clicked.connect(lambda _,r=r:self.add_at(r["day"],r["start"]))
        else: b.clicked.connect(lambda _,r=r:self.focus(r))
        l.addWidget(b,1)
        if not self.shared_mode():
            if kind=="Дело":
                check=W.QCheckBox(); check.setObjectName("dayDealCheck"); check.setChecked(r["done"])
                check.setAccessibleName(("Отменить выполнение: " if r["done"] else "Отметить выполненным: ")+title)
                check.setToolTip(check.accessibleName())
                check.clicked.connect(lambda _,r=r,check=check:self.toggle_deal(r,check))
                l.addWidget(check,0,C.Qt.AlignmentFlag.AlignVCenter)
            more=button("⋯",lambda _,r=r:self.event_menu(r)); more.setFixedWidth(33); more.setAccessibleName("Действия: "+title)
            tools=W.QVBoxLayout(); tools.setSpacing(2); tools.addWidget(more,0,C.Qt.AlignmentFlag.AlignRight)
            if kind=="Задача" and r["done"]:
                tools.addWidget(label("Готово","badge"),0,C.Qt.AlignmentFlag.AlignRight)
            l.addLayout(tools)
        layout.addWidget(rbox)
    def toggle_deal(self,r,check):
        # The snapshot is authoritative; when it arrives, render() updates the checkmark.
        check.setChecked(r["done"])
        if self.busy or self.shared_mode(): return
        self.focus(r); self.complete_item()

    def event_menu(self,r):
        if self.busy or self.shared_mode(): return
        if r["kind"]=="Окно": self.add_at(r["day"],r["start"]); return
        self.focus(r); menu=W.QMenu(self)
        if self.edit.isEnabled(): menu.addAction("Изменить",self.edit_item)
        if self.complete.isEnabled(): menu.addAction("Отменить выполнение" if r["done"] else "Отметить выполненным",self.complete_item)
        if self.send.isEnabled(): menu.addAction("Отправить…",self.send_item)
        if self.remove.isEnabled(): menu.addAction("Убрать из этого дня",self.remove_item)
        if menu.actions(): menu.exec(G.QCursor.pos())
    def drop_to_day(self,d):
        r=self.dragged; self.dragged=None
        if not r or self.busy or self.shared_mode() or r["done"]: return
        day=d.isoformat(); base=r["day"]; today=M.today().isoformat()
        if not (day==today and base>today or day>today and day>base):
            self.status.setText("Можно перенести на сегодня или на более позднюю дату."); return
        t=r["item"]
        if r["kind"]=="Дело":
            self.write("reminders","PATCH",{"id":t["id"],"revision":t["revision"],"moveDay":base,"instanceDay":r["instance"],"to":day}); return
        if r["kind"]!="Задача" or (not t.get("repeat") and (t.get("plan") or {}).get("date")!=base): return
        n=deepcopy(t); start=r["start"]
        if start is not None:
            rows=self.active_agenda(d)
            duration=t["duration"]
            def free(x): return 480<=x and x+duration<=1320 and not any(q["kind"] in ("Пара","Задача") and q["start"] is not None and x<q["end"] and q["start"]<x+duration for q in rows)
            if not free(start):
                gaps=self.gap_rows(rows,d); candidates=[q["start"] for q in gaps if q["end"]-q["start"]>=duration]
                start=next((x for x in candidates if x>=start),candidates[0] if candidates else None)
                if start is None: self.status.setText("На выбранную дату нет подходящего свободного окна."); return
        if t.get("repeat"):
            origin=r["instance"]; state=n.setdefault("occurrences",{}).setdefault(origin,{})
            if origin==day: state.pop("movedTo",None)
            else: state["movedTo"]=day
            state["start"]=start
        else: n["plan"]={"date":day,"start":start}
        self.save_task(t,n)
    def detail(self,r):
        t=r["item"]
        return " · ".join(str(x) for x in (t.get("project"),t.get("group"),t.get("room"),{"andrey":"От Андрея","marina":"От Марины"}.get(t.get("receivedFrom") or t.get("from"))) if x)
    def when(self,r):
        s=r.get("start"); e=r.get("end")
        if self.mode==7 and self.page=="План":
            return M.caption(M.dt(r["day"]))+("  "+M.clock(s) if s is not None else "")
        if s is not None: return M.clock(s)+(f"–{M.clock(e)}" if e is not None else "")
        return M.caption(M.dt(r["day"])) if r.get("day") and self.page!="План" and r["kind"]!="Проект" else "Без времени" if self.page=="План" else "—"
    def list_rows(self):
        d=self.data; cal=d["calendar"]["data"]
        def w(kind,items,date_field="day"):
            return [{"kind":kind,"item":t,"done":bool(t.get("done") or t.get("completedUnscheduled")),
                     "day":t.get(date_field) or "","start":None,"end":None,"instance":None} for t in items]
        if self.page=="Записки":
            return w("Записка",[{**t,"title":t["text"].replace("\n"," ")[:170]} for t in sorted(d.get("notes",{}).get("items",[]),key=lambda a:a.get("updatedAt",""),reverse=True)])
        if self.page=="Контакты":
            own=[{**a,"title":a["name"],"project":" · ".join(y for y in (a.get("phone"),a.get("email"),("@"+a["telegram"] if a.get("telegram") else "")) if y)} for a in d.get("contacts",{}).get("items",[])]
            inbox=[{**a,"title":a["name"],"project":"Входящий · "+a["phone"],"incomingContact":True} for a in d.get("contacts",{}).get("incoming",[])]
            return w("Контакт",inbox+sorted(own,key=lambda a:(not a.get("favorite"),a["name"].casefold())))
        if self.page=="Уведомления":
            return w("Уведомление",[{**a,"title":a.get("title","Новое уведомление"),"done":a.get("read",False)} for a in d.get("notices",{}).get("items",[])])
        if self.page=="План":
            a=M.monday(self.day); return [r for i in range(7) for r in self.active_agenda(a+timedelta(days=i))]
        if self.page=="Пары": return w("Пара",cal.get("series",[]),"from")
        if self.page=="Задачи": return w("Задача",d["tasks"]["items"]+d["incoming"]["items"],"due")
        if self.page=="Дела": return w("Дело",d["reminders"]["items"])
        if self.page=="Покупки": return w("Покупка",cal.get("purchases",[]))
        if self.page=="Отправленные":
            rows=[]
            for t in d.get("transfers",{}).get("items",[]):
                status={"open":"Ожидает выполнения","done":"Получатель выполнил","removed":"Удалено у получателя","unknown":"Статус недоступен","series":"Выполнено повторов: "+str(t.get("count",0))}.get(t.get("status"),"")
                rows+=w({"task":"Задача","deal":"Дело","purchase":"Покупка"}.get(t.get("kind"),"Карточка"),[{"title":t["title"],"project":status,"done":t.get("status")=="done","assigned":True}])
            return rows
        names=list(dict.fromkeys(d["tasks"].get("projects",[])+[t["project"] for t in d["tasks"]["items"]+d["incoming"]["items"]]))
        return w("Проект",[{"title":n,"project":f"Задач: {sum(t['project']==n for t in d['tasks']['items']+d['incoming']['items'])}"} for n in names if n!="Без проекта"])
    def focus(self,r):
        for b in self.board.findChildren(W.QPushButton):
            b.setChecked(getattr(b,"event_row",None) is r)
        self.current=r
        text=r["kind"]+" · "+r["item"]["title"]
        if r["kind"]=="Пара" and r["item"].get("_semester")==2:
            text+=" · Второй семестр: редактирование в веб-версии"
        elif r["kind"]=="Покупка" and r["item"].get("items"):
            text+=" · Пункты чек-листа можно отметить в веб-версии"
        self.status.setText(text); self.buttons()
    def row(self):
        return self.table.selected() if self.content.currentWidget()==self.table and hasattr(self.table,"entries") else getattr(self,"current",None)
    def buttons(self):
        if not hasattr(self,"add"): return
        enabled=bool(self.data) and not self.busy and not self.shared_mode()
        r=self.row() if enabled else None
        self.add.setEnabled(enabled and self.page not in ("Отправленные","Уведомления")); self.update_button.setEnabled(not self.busy)
        second=bool(r and r["kind"]=="Пара" and r["item"].get("_semester")==2)
        checklist=bool(r and r["kind"]=="Покупка" and r["item"].get("items"))
        loose=bool(r and self.page=="План" and r["kind"]=="Покупка" and not r["item"].get("plan"))
        self.edit.setEnabled(bool(r and self.page!="Отправленные" and not second))
        self.complete.setEnabled(bool(r and self.page!="Отправленные" and r["kind"] in ("Задача","Дело","Покупка") and not checklist and
             not (self.page!="План" and (r["item"].get("repeat") or (r["kind"]=="Дело" and r["item"].get("day"))))))
        for check in self.board.findChildren(W.QCheckBox,"dayDealCheck"):
            check.setEnabled(enabled)
        self.remove.setEnabled(bool(r and self.page not in ("Отправленные","Уведомления") and not second and not loose))
        self.send.setEnabled(bool(r and self.account in ("marina","andrey") and r["kind"] in ("Дело","Задача","Покупка","Контакт") and not (r["item"].get("receivedFrom") or r["item"].get("assigned") or r["item"].get("incomingContact"))))
    def write(self, route, method, fields):
        snapshot=self.data
        def run():
            self.client.write(route,method,fields,snapshot)
            try: return self.client.snapshot(),None
            except Error as e: return None,e
        def done(result):
            data,err=result
            if data:
                self.on_snapshot(data); self.status.setText("Сохранено и синхронизировано.")
            elif err.status == 401:
                self.clear_session(); self.sign_error.setText("Изменение сохранено. Для обновления войди снова.")
            else: self.status.setText("Изменение сохранено. Чтобы увидеть его, нажми «Обновить».")
        self.start(run,done)
    def set_calendar(self,fn):
        cal=self.data["calendar"]; d=deepcopy(cal["data"]); fn(d)
        self.write("calendar","PUT",{"revision":cal["revision"],"data":d})
    def add_item(self):
        if self.busy or self.shared_mode(): return
        kinds={"Пары":"Пара","Задачи":"Задача","Дела":"Дело","Покупки":"Покупка","Проекты":"Проект"}
        if self.page in ("Контакты","Записки"):
            self.book_editor(self.page,{})
        elif self.page in kinds: self.editor(kinds[self.page],{},None)
        elif self.page=="План": self.add_at(self.day.isoformat())
    def add_at(self,day,start=None):
        if self.busy or self.shared_mode(): return
        kind,ok=W.QInputDialog.getItem(self,"Добавить событие","Что добавить?",KINDS,0,False)
        if ok: self.editor(kind,{},{"day":day,"suggested":start})
    def edit_item(self,*_):
        r=self.row()
        if not (r and self.edit.isEnabled()): return
        t=r["item"]
        if r["kind"]=="Уведомление":
            W.QMessageBox.information(self,"Уведомление",escape(t["title"]))
            if not t.get("read"): self.write("notices","PATCH",{"ids":[t["id"]]})
        elif r["kind"] in ("Контакт","Записка"):
            if t.get("incomingContact"):
                if W.QMessageBox.question(self,"Входящий контакт","Сохранить контакт себе?")==W.QMessageBox.StandardButton.Yes:
                    self.write("contacts","PATCH",{"id":t["id"],"revision":t["revision"],"action":"accept"})
            else: self.book_editor(self.page,t)
        else: self.editor(r["kind"],t,r)
    def book_editor(self,section,t):
        note=section=="Записки"; f=Form(self,"Записка" if note else "Контакт")
        if note:
            content=f.add("Текст",W.QTextEdit()); content.setPlainText(t.get("text","")); content.setMinimumHeight(155)
            colors={"sun":"Жёлтый","rose":"Розовый","mint":"Мятный","sky":"Голубой","lilac":"Сиреневый","sand":"Песочный"}
            color=f.add("Цвет",combo(colors.items())); choose(color,t.get("color","sun"))
        else:
            fields={}
            for key,caption,limit in (("name","Имя",100),("phone","Телефон",40),("email","Email",254),("telegram","Telegram",33),("tag","Метка",32),("note","Заметка",400)):
                fields[key]=f.add(caption,textinput(t.get(key,"") or "",limit))
            fav=f.add("В избранное",W.QCheckBox()); fav.setChecked(bool(t.get("favorite")))
        def save():
            b={"id":t.get("id") or copy_id(),"revision":t.get("revision",0)}
            if note:
                data=content.toPlainText().strip()
                if not data or len(data)>2400: f.problem.setText("Введи текст до 2400 символов."); return
                b.update(text=data,color=color.currentData())
                f.accept(); self.write("notes","PUT" if t else "POST",b)
            else:
                b.update({k:v.text().strip() for k,v in fields.items()},favorite=fav.isChecked())
                if not b["name"] or not b["phone"]: f.problem.setText("Укажи имя и телефон."); return
                f.accept(); self.write("contacts","PUT",b)
        bb=f.findChild(W.QDialogButtonBox); bb.accepted.disconnect(); bb.accepted.connect(save)
        f.exec()
    def complete_item(self):
        r=self.row()
        if not r or not self.complete.isEnabled(): return
        t=r["item"]; k=r["kind"]
        if k=="Задача": self.save_task(t,M.task_update(t,r))
        if k=="Дело":
            body={"id":t["id"],"revision":t["revision"]}
            if self.page=="План": body.update(completeDay=r["day"],instanceDay=r["instance"],done=not r["done"])
            else: body.update(completeUnscheduled=not r["done"])
            self.write("reminders","PATCH",body)
        if k=="Покупка": self.set_calendar(lambda d:d.update(purchases=[{**a,"done":not r["done"]} if a["id"]==t["id"] else a for a in d.get("purchases",[])]))
    def save_task(self,old,new):
        self.write("incoming" if old.get("assigned") else "tasks","PUT",
                   {"id":old.get("id") or copy_id(),"revision":old.get("revision",0),"task":new})
    def remove_item(self):
        r=self.row()
        if not r or not self.remove.isEnabled(): return
        t=r["item"]; k=r["kind"]; day=r["day"]; plan=self.page=="План"
        msg=("Убрать событие только из этого дня?" if plan else "Удалить запись из общего списка?")
        if k=="Пара" and not plan: msg="Удалить пару и все её повторения?"
        if W.QMessageBox.question(self,"Рабочий штаб",msg,W.QMessageBox.StandardButton.Yes|W.QMessageBox.StandardButton.No,W.QMessageBox.StandardButton.No)!=W.QMessageBox.StandardButton.Yes: return
        if k=="Проект": self.write("tasks","PATCH",{"removeProject":t["title"]})
        if k=="Записка": self.write("notes","DELETE",{"id":t["id"],"revision":t["revision"]})
        if k=="Контакт":
            b={"id":t["id"],"revision":t["revision"]}
            if t.get("incomingContact"): self.write("contacts","PATCH",{**b,"action":"decline"})
            else: self.write("contacts","DELETE",b)
        if k=="Задача":
            if plan: self.save_task(t,M.task_update(t,r,True))
            else: self.write("incoming" if t.get("assigned") else "tasks","DELETE",{"id":t["id"],"revision":t["revision"]})
        if k=="Дело":
            fields={"id":t["id"],"revision":t["revision"]}
            if plan: fields.update(removeDay=day,instanceDay=r["instance"])
            self.write("reminders","PATCH" if plan else "DELETE",fields)
        if k=="Покупка":
            def op(d):
                p=d.get("purchases",[])
                if plan:
                    for a in p:
                        if a["id"]==t["id"]: a.pop("plan",None)
                else: d["purchases"]=[a for a in p if a["id"]!=t["id"]]
            self.set_calendar(op)
        if k=="Пара":
            if plan: self.lesson_exception(t,{"kind":"cancel"})
            else: self.set_calendar(lambda d:d.update(series=[s for s in d["series"] if s["id"]!=t["id"]],exceptions=[e for e in d["exceptions"] if e["id"]!=t["id"]]))
    def send_item(self):
        r=self.row()
        if not r or not self.send.isEnabled(): return
        t=r["item"]; target="Марине" if self.account=="andrey" else "Андрею"
        if W.QMessageBox.question(self,"Отправить",f"Отправить {target}: «{t['title']}»?",W.QMessageBox.StandardButton.Yes|W.QMessageBox.StandardButton.No,W.QMessageBox.StandardButton.No)!=W.QMessageBox.StandardButton.Yes: return
        if r["kind"]=="Покупка": self.write("purchase-send","POST",{"id":t["id"]})
        elif r["kind"]=="Задача": self.write("incoming","POST",{"id":copy_id(),"sourceId":t["id"],"task":t})
        elif r["kind"]=="Контакт": self.write("contacts","POST",{"id":t["id"],"revision":t["revision"]})
        else: self.write("transfers","POST",{"id":t["id"],"revision":t["revision"]})
    def lesson_exception(self,t,details):
        if t.get("_semester")==2:
            self.status.setText("Занятия второго семестра можно изменить в веб-версии.")
            return
        def op(d):
            ident={"id":t["id"],"original":t["original"]}
            d["exceptions"]=[e for e in d["exceptions"] if not (e["id"]==ident["id"] and e["original"]==ident["original"])]
            d["exceptions"].append({**ident,**details})
        self.set_calendar(op)
    def editor(self,kind,t,row):
        f=Form(self,("Изменить серию" if t.get("repeat") and kind in ("Задача","Дело") else "Изменить" if t else "Добавить")+" · "+kind.lower())
        title=f.add("Название",textinput(t.get("title",""),{"Пара":110,"Задача":100,"Дело":140,"Проект":60}.get(kind,120)))
        p=t.get("plan") or {}; rep=t.get("repeat") or {}
        ref=(row or {}).get("day") if self.page=="План" else None
        anchor=ref or self.day.isoformat()
        def daywidget(k,d): return f.add(k,dateedit(M.dt(d or anchor)))
        def check(k,v):
            w=W.QCheckBox(); w.setChecked(bool(v)); w.setAccessibleName(k); return f.add(k,w)
        def time(k,v): return f.add(k,timeedit(v))
        def repeat(keys,source):
            w=f.add("Повтор",combo((k,REPEATS[k]) for k in keys)); choose(w,source); return w
        if kind=="Пара":
            day=daywidget("Дата", t.get("date") or t.get("from"))
            start=time("Начало",t.get("start",(row or {}).get("suggested") or 480)); end=time("Конец",t.get("end",570))
            if not t or not ref: cadence=repeat(("once","weekly","odd","even"),t.get("repeat","once"))
            g=f.add("Группа",textinput(t.get("group",""),100)); room=f.add("Аудитория",textinput(t.get("room",""),60))
            slot=f.add("Время пары",combo([(None,"Указать вручную")]+[(ab,f"{i+1} · {M.clock(ab[0])}–{M.clock(ab[1])}") for i,ab in enumerate(M.QUICK)]))
            def time_slot(_):
                if slot.currentData():
                    a,b=slot.currentData(); start.setTime(C.QTime(a//60,a%60)); end.setTime(C.QTime(b//60,b%60))
            slot.currentIndexChanged.connect(time_slot)
        elif kind=="Задача":
            project=f.add("Проект",W.QComboBox()); project.setEditable(True)
            project.addItems(list(dict.fromkeys(["Без проекта"]+self.data["tasks"].get("projects",[])+[a["project"] for a in self.data["tasks"]["items"]])))
            project.setCurrentText(t.get("project","Без проекта")); project.lineEdit().setMaxLength(60)
            duration=f.add("Минут",W.QSpinBox()); duration.setRange(5,540); duration.setValue(t.get("duration",30))
            hasdue=check("Указать срок",t.get("due")); due=daywidget("Срок",t.get("due"))
            planned=check("Добавить в план",p or not t and self.page=="План"); day=daywidget("Дата плана",p.get("date") or rep.get("start"))
            start=time("Начало",p.get("start",(row or {}).get("suggested") or 480))
            cadence=repeat(("once","daily","weekly","monthly","yearly","custom"),rep.get("kind","once")); following=daywidget("Следующая дата",rep.get("next") or (M.dt(anchor)+timedelta(days=1)).isoformat())
            combine_l=check("Совместить с парой (дифзачёт)",t.get("combineLesson"))
            combine_c=check("Совместить с другим дифзачётом",t.get("combineCredits"))
        elif kind=="Дело":
            planned=check("Указать дату",t.get("day") or not t and self.page=="План"); day=daywidget("Дата",t.get("day"))
            has_time=check("Указать время",t.get("time")); start=time("Время",M.minute(t["time"]) if t.get("time") else 540)
            cadence=repeat(("once","daily","weekly","monthly","yearly","custom"),rep.get("kind","once")); following=daywidget("Следующая дата",rep.get("next") or (M.dt(anchor)+timedelta(days=1)).isoformat())
            count=f.add("Количество появлений",W.QSpinBox()); count.setRange(0,999); count.setSpecialValueText("Без ограничения"); count.setValue(rep.get("count") or 0)
        elif kind=="Покупка":
            planned=check("Добавить в план",p or not t and self.page=="План"); day=daywidget("Дата",p.get("date")); start=time("Время",p.get("start",(row or {}).get("suggested") or 1080))
            other=check("Для другого пользователя",t.get("forOther"))
        def write():
            v=title.text().strip()
            if not v: f.problem.setText("Укажи название."); return
            if kind=="Проект":
                fields={"project":v}
                if t: fields["renameFrom"]=t["title"]
                action=lambda:self.write("tasks","PATCH",fields)
            elif kind=="Пара":
                if mins(end)<=mins(start): f.problem.setText("Конец должен быть позже начала."); return
                fields={"title":v,"start":mins(start),"end":mins(end),"group":g.text().strip(),"room":room.text().strip()}
                cal=self.data["calendar"]["data"]; term=cal.get("term",{})
                if not term.get("start","")<=datestr(day)<=term.get("end",""):
                    f.problem.setText("Дата вне семестра. Границы семестра можно изменить в веб-версии."); return
                if t and ref: action=lambda:self.lesson_exception(t,{**fields,"date":datestr(day),"kind":"move"})
                else:
                    i=t.get("id") or copy_id()
                    if t and any(e["id"]==i for e in cal["exceptions"]) and (t["from"]!=datestr(day) or cadence.currentData()!=t["repeat"]):
                        f.problem.setText("У пары есть исключения. Изменить дату всей серии можно в веб-версии."); return
                    def change(d):
                        fields2={**fields,"id":i,"from":datestr(day),"repeat":cadence.currentData()}
                        d["series"]=[s for s in d["series"] if s["id"]!=i]+[fields2]
                    action=lambda:self.set_calendar(change)
            elif kind=="Задача":
                n={**t,"title":v,"project":project.currentText().strip() or "Без проекта","duration":duration.value(),"due":datestr(due) if hasdue.isChecked() else "","done":bool(t.get("done")),"combineLesson":combine_l.isChecked(),"combineCredits":combine_c.isChecked()}
                key=datestr(day); ck=cadence.currentData()
                if ck=="custom" and datestr(following)<=key: f.problem.setText("Следующая дата должна быть позже первой."); return
                if ck=="once": n.pop("repeat",None); n.pop("occurrences",None)
                else:
                    rule={"kind":ck,"start":key}
                    if ck=="custom": rule["next"]=datestr(following)
                    if n.get("occurrences") and rule!=rep: f.problem.setText("Есть изменённые повторы. Настройки серии можно изменить в веб-версии."); return
                    n["repeat"]=rule
                if planned.isChecked():
                    a=mins(start); b=a+n["duration"]
                    if not 480<=a<b<=1320: f.problem.setText("Задача должна помещаться между 08:00 и 22:00."); return
                    import re
                    def credit(s): return bool(re.search(r"дифф?[\s.\-]*зач[её]т|дифференцированн\w*\s+зач[её]т",s,re.I))
                    collisions=[r for r in M.agenda(self.data,M.dt(key)) if r["item"].get("id")!=t.get("id") and r["kind"] in ("Пара","Задача") and r["start"] is not None and r["start"]<b and a<r["end"] and not (credit(v) and (r["kind"]=="Пара" and combine_l.isChecked() and r["start"]<=a and b<=r["end"] or r["kind"]=="Задача" and combine_c.isChecked() and r["start"]==a and credit(r["item"]["title"])))]
                    if collisions: f.problem.setText("В это время уже есть пара или задача."); return
                    n["plan"]={"date":key,"start":a}
                else: n.pop("plan",None)
                action=lambda:self.save_task(t,n)
            elif kind=="Дело":
                ck=cadence.currentData(); key=datestr(day) if planned.isChecked() else ""
                if ck!="once" and not key: f.problem.setText("Для повторения нужна дата."); return
                if ck=="custom" and datestr(following)<=key: f.problem.setText("Следующая дата должна быть позже первой."); return
                data={"id":t.get("id") or copy_id(),"revision":t.get("revision",0),"title":v,"day":key,"time":M.clock(mins(start)) if key and has_time.isChecked() else "","repeatKind":ck,
                      "repeatCount":(count.value() or None) if ck not in ("custom","once") else None}
                if ck=="custom": data["repeatNext"]=datestr(following)
                action=lambda:self.write("reminders","PUT",data)
            else:
                i=t.get("id") or copy_id()
                n={**t,"id":i,"title":v,"done":bool(t.get("done")),"forOther":other.isChecked()}
                if planned.isChecked():
                    if not 480<=mins(start)<1320: f.problem.setText("Выбери время между 08:00 и 22:00."); return
                    n["plan"]={"date":datestr(day),"start":mins(start)}
                else: n.pop("plan",None)
                def change(d):
                    purchases=d.get("purchases",[])
                    d["purchases"]=[n if a["id"]==i else a for a in purchases] if t else purchases+[n]
                action=lambda:self.set_calendar(change)
            f.accept(); action()
        bb=f.findChild(W.QDialogButtonBox)
        bb.accepted.disconnect()
        bb.accepted.connect(write)
        f.exec()

def setup():
    w=W.QApplication(sys.argv)
    w.setApplicationName("RabochiyShtabDesktop")
    w.setApplicationVersion("0.2.3")
    w.setDesktopFileName("org.rabochiyshtab.Desktop")
    w.setOrganizationName("RabochiyShtab")
    w.setStyle("Fusion")
    w.setFont(G.QFont("Segoe UI" if sys.platform=="win32" else "Sans Serif",10))
    return w
def sample():
    d=M.today().isoformat()
    end=(M.today()+timedelta(days=120)).isoformat()
    return {"calendar":{"revision":0,"data":{"term":{"start":d,"end":end},"series":[{"id":"demo","title":"Искусственный интеллект в логистике","group":"ЦК · демонстрация","room":"ауд. 312","repeat":"once","from":d,"start":590,"end":680}],"exceptions":[],"purchases":[{"id":"demo-p","title":"Бумага для принтера","done":False,"plan":{"date":d,"start":1030}}]}},
            "tasks":{"key":"demo","reset":"","projects":["Преподавание"],"items":[{"id":"demo-t","revision":1,"title":"Проверить практические работы","duration":45,"project":"Преподавание","due":d,"plan":{"date":d,"start":800},"done":False}]},
            "incoming":{"items":[]},"reminders":{"key":"demo","items":[{"id":"demo-d","revision":1,"title":"Позвонить в деканат","day":d,"time":"","completed":[]}]}}
def main():
    app=setup()
    demo="--demo" in sys.argv or "--smoke-test" in sys.argv
    demo_data=sample() if demo else None
    if demo_data and "--demo" in sys.argv:
        demo_data["tasks"]["items"][0]["done"]=True
        checked=deepcopy(demo_data["reminders"]["items"][0])
        checked.update(id="demo-done",title="Отправить материалы к занятию",time="08:30",completed=[M.today().isoformat()])
        demo_data["reminders"]["items"].append(checked)
    window=App(source=demo_data)
    if demo:
        class DemoClient:
            def snapshot(self): return sample()
            def write(self,*_): raise Error("Демонстрационные записи не сохраняются.")
            jar=type("Jar",(),{"clear":lambda self:None})()
            def sign_out(self): pass
        window.client=DemoClient()
        window.status.setText("Демонстрация · сервер не используется")
        window.sync.stop()
        window.update_button.setEnabled(False)
    window.show()
    if "--smoke-test" in sys.argv: C.QTimer.singleShot(800,app.quit)
    return app.exec()
if __name__=="__main__": sys.exit(main())
