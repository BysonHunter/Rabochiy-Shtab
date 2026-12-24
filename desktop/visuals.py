"""Native paint and input widgets shared by the desktop calendar views."""
from math import cos, pi
from pathlib import Path
from PySide6 import QtCore as C, QtGui as G, QtWidgets as W
from model import datetime, MSK
ASSETS=Path(__file__).parent/"assets"
FADE=C.Qt.TransformationMode.SmoothTransformation
MIME="application/x-shtab-desktop-card"
def path(parts):
    p=G.QPainterPath()
    for name,args in parts: getattr(p,name)(*args)
    p.closeSubpath()
    return p
def make(parts):
    cmds={"M":"moveTo","L":"lineTo","Q":"quadTo"}
    return path((cmds[s[0]],s[1:]) for s in parts)
class Cat(W.QAbstractButton):
    """Same body / wrist / palm masks and up-down movement as the website."""
    def __init__(self,size=42):
        super().__init__(); self.setObjectName("cat")
        self.setFixedSize(size,size); self.setCursor(C.Qt.CursorShape.PointingHandCursor)
        self.setAccessibleName("Котик удачи"); self.setToolTip("Котик удачи")
        self.art=G.QPixmap(str(ASSETS/"maneki-neko.webp")); self.setIcon(G.QIcon(self.art))
        self.waving=True; self.elapsed=C.QElapsedTimer()
        self.timer=C.QTimer(self); self.timer.setInterval(32); self.timer.timeout.connect(self.update)
        self.clicked.connect(self.toggle)
        self.body=make([("M",0,0),("L",93,0),("L",93,35),("L",94,39),("L",94,42),("L",93,47),("L",93,51),("L",92,56),("L",91,61),("Q",91,66,88,71),("Q",85,76,90,81),("L",128,81),("L",128,128),("L",0,128)])
        self.paw=make([("M",94,34),("L",128,34),("L",128,78),("L",102,81),("Q",97,84,90,81),("Q",85,77,87.5,71),("Q",90,66,90,61),("L",91,56),("L",92,51),("L",92,47),("L",93,42)])
    def showEvent(self,e):
        if not self.elapsed.isValid(): self.elapsed.start()
        if self.waving: self.timer.start()
        super().showEvent(e)
    def hideEvent(self,e): self.timer.stop(); super().hideEvent(e)
    def toggle(self):
        self.waving=not self.waving
        if self.waving: self.elapsed.restart(); self.timer.start()
        else: self.timer.stop()
        self.setToolTip("Остановить взмах лапки" if self.waving else "Возобновить взмах лапки")
        self.update()
    def paintEvent(self,e):
        q=G.QPainter(self); q.setRenderHints(G.QPainter.RenderHint.Antialiasing|G.QPainter.RenderHint.SmoothPixmapTransform)
        q.setBrush(G.QColor("#162844")); q.setPen(G.QPen(G.QColor("#b09a76"),1)); q.drawRoundedRect(C.QRectF(self.rect()).adjusted(.5,.5,-.5,-.5),9,9)
        q.translate(4,4); factor=(self.width()-8)/128; q.scale(factor,factor)
        base=C.QRectF(0,0,128,128); src=C.QRectF(self.art.rect())
        if not self.waving: q.drawPixmap(base,self.art,src); return
        t=(1-cos(pi*(self.elapsed.elapsed()%2000)/1000))/2
        q.save(); q.setClipRect(C.QRectF(0,54,128,74))
        q.translate(0,75); q.scale(1,1-.57*t); q.translate(0,-75)
        q.setClipPath(self.paw,C.Qt.ClipOperation.IntersectClip); q.drawPixmap(base,self.art,src); q.restore()
        q.save(); q.setClipRect(C.QRectF(0,0,128,59)); q.translate(0,10*t)
        q.setClipPath(self.paw,C.Qt.ClipOperation.IntersectClip); q.drawPixmap(base,self.art,src); q.restore()
        q.setClipPath(self.body); q.drawPixmap(base,self.art,src)
class Mast(W.QWidget):
    resized=C.Signal()
    def __init__(self):
        super().__init__(); self.setObjectName("mast"); self.setFixedHeight(97)
        self.vermeer=G.QPixmap(str(ASSETS/"vermeer-masthead.webp"))
        self.steam=G.QPixmap(str(ASSETS/"web-steam-compass.webp"))
        self.theme=0
    def resizeEvent(self,e):
        super().resizeEvent(e)
        self.resized.emit()
    def paintEvent(self,e):
        q=G.QPainter(self); q.setRenderHint(G.QPainter.RenderHint.SmoothPixmapTransform)
        r=self.rect(); q.fillRect(r,G.QColor("#162844"))
        pic=self.vermeer if self.theme<2 else self.steam
        if not pic.isNull():
            pw=self.width()*.89
            ph=pw*pic.height()/pic.width()
            if self.theme<2: q.drawPixmap(C.QRectF(0,(self.height()-ph)*.61,pw,ph),pic,C.QRectF(pic.rect()))
            else: q.drawPixmap(C.QRectF(self.width()*.68,-self.width()*.12,self.width()*.31,self.width()*.31*pic.height()/pic.width()),pic,C.QRectF(pic.rect()))
        g=G.QLinearGradient(0,0,self.width(),0)
        for t,color in ((0,"#17284422"),(.18,"#3d142440"),(.50,"#90152540"),(.79,"#30192e50"),(.94,"#ed192e50"),(1,"#ff1b3156")):
            g.setColorAt(t,G.QColor(color if t else "#22172844"))
        q.fillRect(r,g); q.fillRect(0,r.height()-2,r.width(),2,G.QColor("#b99761"))
class FlipClock(W.QWidget):
    def __init__(self):
        super().__init__(); self.setFixedSize(116,40); self.value=""; self.last=""; self.parity=0
        self.change=C.QElapsedTimer(); self.theme=0
        self.timer=C.QTimer(self); self.timer.setInterval(32); self.timer.timeout.connect(self.frame)
        self.tick()
    def tick(self):
        n=datetime.now(MSK); text=n.strftime("%H%M")
        if self.value!=text:
            self.last=self.value or text; self.value=text; self.change.start(); self.timer.start()
        self.parity=n.second%2; self.setToolTip(n.strftime("%H:%M")+" · московское время")
        self.setAccessibleName(self.toolTip()); self.update()
    def frame(self):
        if self.change.elapsed()>=300: self.timer.stop()
        self.update()
    def paintEvent(self,e):
        q=G.QPainter(self); q.setRenderHint(G.QPainter.RenderHint.Antialiasing)
        f=q.font(); f.setPixelSize(21); f.setBold(True); q.setFont(f)
        top,bottom,ink,dots=("#233c63","#2b456b","#fff3da","#f3d9a3") if self.theme!=2 else ("#fff2d6","#ead5ad","#132f46","#e4b66c")
        for i,x in enumerate((0,27,64,91)):
            r=C.QRectF(x,1,25,38); grad=G.QLinearGradient(0,1,0,39)
            for s,c in ((0,top),(.499,top),(.5,bottom),(1,bottom)): grad.setColorAt(s,G.QColor(c))
            q.setPen(C.Qt.PenStyle.NoPen); q.setBrush(grad); q.drawRoundedRect(r,4,4)
            q.setPen(G.QColor(ink))
            a=min(1,self.change.elapsed()/270)
            if self.value[i]!=self.last[i] and a<1:
                q.save(); q.translate(0,20); q.scale(1,max(.04,abs(1-2*a))); q.translate(0,-20)
                q.drawText(r,C.Qt.AlignmentFlag.AlignCenter,self.last[i] if a<.5 else self.value[i]); q.restore()
            else: q.drawText(r,C.Qt.AlignmentFlag.AlignCenter,self.value[i])
            q.setPen(G.QColor("#32132135")); q.drawLine(x,20,x+25,20)
        q.setPen(C.Qt.PenStyle.NoPen)
        for i,y in enumerate((12,25)):
            c=G.QColor(dots); c.setAlphaF(1 if i==self.parity else .36); q.setBrush(c); q.drawEllipse(C.QRectF(56,y,4,4))
class DropFrame(W.QFrame):
    def __init__(self,accept,day):
        super().__init__(); self.accept=accept; self.day=day; self.setAcceptDrops(True)
    def dragEnterEvent(self,e):
        if e.mimeData().hasFormat(MIME): e.acceptProposedAction()
    def dropEvent(self,e):
        if e.mimeData().hasFormat(MIME):
            e.acceptProposedAction(); C.QTimer.singleShot(0,lambda:self.accept(self.day))
class DayButton(W.QPushButton):
    def __init__(self,text,accept,day):
        super().__init__(text); self.accept=accept; self.day=day; self.setAcceptDrops(True)
    event_colors=()
    def set_event_colors(self,colors):
        self.event_colors=tuple(colors); self.update()
    def paintEvent(self,e):
        super().paintEvent(e)
        if not self.event_colors: return
        painter=G.QPainter(self)
        painter.setRenderHint(G.QPainter.RenderHint.Antialiasing)
        painter.setPen(C.Qt.PenStyle.NoPen)
        # Discrete indicators inside a square cell, not a coloured border.
        step=5; diameter=2.8
        center=(self.width()-(len(self.event_colors)-1)*step)/2
        for i,color in enumerate(self.event_colors):
            dot=G.QColor(color)
            if self.property("current"): dot=G.QColor("#eaf1ff") if len(self.event_colors)==1 else dot.lighter(155)
            painter.setBrush(dot); painter.drawEllipse(C.QRectF(center+step*i-diameter/2,self.height()-5.6,diameter,diameter))
    def dragEnterEvent(self,e):
        if e.mimeData().hasFormat(MIME): e.acceptProposedAction()
    def dropEvent(self,e):
        if e.mimeData().hasFormat(MIME):
            e.acceptProposedAction(); C.QTimer.singleShot(0,lambda:self.accept(self.day))
def strike_title(row):
    return row["kind"] in ("Задача", "Дело") and bool(row["done"])

class EventButton(W.QPushButton):
    XPAD, YPAD, GAP = 5, 6, 2
    def __init__(self,title,meta,parent_app,row):
        # The platform's QPushButton style may reserve only one line for native
        # button text at high DPI. Keep the interaction, lay out the text ourselves.
        super().__init__()
        self.app=parent_app; self.event_row=row; self.at=None
        self.title_text=title; self.meta_text=meta
        self.title_struck=strike_title(row)
        self.setSizePolicy(W.QSizePolicy.Policy.Expanding,W.QSizePolicy.Policy.Fixed)
        self._text_cache=None
        self._resize_for_text()
    def _layout(self,text,font,width):
        layout=G.QTextLayout(text,font,self)
        opt=G.QTextOption()
        opt.setWrapMode(G.QTextOption.WrapMode.WrapAtWordBoundaryOrAnywhere)
        layout.setTextOption(opt); layout.setCacheEnabled(True)
        layout.beginLayout(); height=0.
        while True:
            line=layout.createLine()
            if not line.isValid(): break
            line.setLineWidth(width); line.setPosition(C.QPointF(0,height))
            height+=line.height()
        layout.endLayout()
        return layout,height
    def _blocks(self,width):
        width=max(1,width-2*self.XPAD)
        font=self.font()
        key=(width,font.toString(),self.logicalDpiX(),self.logicalDpiY())
        if self._text_cache and self._text_cache[0]==key: return self._text_cache[1:]
        meta=G.QFont(font)
        if font.pixelSize()>0: meta.setPixelSize(max(10,font.pixelSize()-1))
        elif font.pointSizeF()>0: meta.setPointSizeF(max(8.,font.pointSizeF()-.75))
        title_font=G.QFont(font)
        title_font.setBold(True)
        title_font.setStrikeOut(self.title_struck)
        head,h=self._layout(self.title_text,title_font,width)
        detail,d=self._layout(self.meta_text,meta,width)
        self._text_cache=(key,head,h,detail,d)
        return head,h,detail,d
    def required_height(self,width):
        from math import ceil
        _,h,_,d=self._blocks(width)
        return ceil(h+d+2*self.YPAD+self.GAP+2)
    def sizeHint(self):
        hint=super().sizeHint()
        return C.QSize(max(125,hint.width()),self.required_height(max(72,self.width())))
    def minimumSizeHint(self):
        return C.QSize(45,self.required_height(max(72,self.width())))
    def _resize_for_text(self):
        # Before the first layout pass use a reasonable width; resizeEvent
        # measures again using the real column width, including its scrollbar.
        h=self.required_height(max(72,self.width()))
        if self.minimumHeight()!=h:
            self.setMinimumHeight(h)
            self.updateGeometry()
    def resizeEvent(self,event):
        super().resizeEvent(event)
        self._resize_for_text()
    def changeEvent(self,event):
        super().changeEvent(event)
        if event.type() in (C.QEvent.Type.FontChange,C.QEvent.Type.StyleChange) and hasattr(self,"_text_cache"):
            self._text_cache=None
            self._resize_for_text()
    def paintEvent(self,event):
        super().paintEvent(event)
        head,h,detail,_=self._blocks(self.width())
        q=G.QPainter(self)
        q.setRenderHint(G.QPainter.RenderHint.TextAntialiasing)
        q.setPen(G.QColor(self.app.colors[2]))
        head.draw(q,C.QPointF(self.XPAD,self.YPAD))
        q.setPen(G.QColor(self.app.colors[6]))
        detail.draw(q,C.QPointF(self.XPAD,self.YPAD+h+self.GAP))
    def mousePressEvent(self,e):
        if e.button()==C.Qt.MouseButton.LeftButton: self.at=e.position().toPoint()
        super().mousePressEvent(e)
    def mouseDoubleClickEvent(self,e):
        if self.event_row["kind"]!="Окно":
            self.app.focus(self.event_row); self.app.edit_item()
        else: e.accept()
    def mouseMoveEvent(self,e):
        if (self.at is not None and e.buttons() & C.Qt.MouseButton.LeftButton and
            (self.at-e.position().toPoint()).manhattanLength()>W.QApplication.startDragDistance() and
            not self.app.busy and not self.app.shared_mode() and
            self.event_row["kind"] in ("Задача","Дело") and not self.event_row["done"]):
            self.at=None; self.setDown(False); self.app.dragged=self.event_row
            drag=G.QDrag(self); data=C.QMimeData(); data.setData(MIME,b"card"); drag.setMimeData(data)
            drag.setPixmap(self.grab()); drag.exec(C.Qt.DropAction.MoveAction); return
        super().mouseMoveEvent(e)
def bell_icon():
    pix=G.QPixmap(22,22); pix.fill(C.Qt.GlobalColor.transparent)
    q=G.QPainter(pix); q.setRenderHint(G.QPainter.RenderHint.Antialiasing)
    q.setPen(G.QPen(G.QColor("#f4e3bf"),1.4,C.Qt.PenStyle.SolidLine,C.Qt.PenCapStyle.RoundCap,C.Qt.PenJoinStyle.RoundJoin))
    p=G.QPainterPath(C.QPointF(5.5,9)); p.cubicTo(5.5,2.5,16.5,2.5,16.5,9)
    p.cubicTo(16.5,14,18,14.4,19,16); p.lineTo(3,16)
    p.cubicTo(4,14.4,5.5,14,5.5,9); p.moveTo(9,18); p.quadTo(11,21,13,18); q.drawPath(p); q.end()
    return G.QIcon(pix)

class Sheet(DropFrame):
    def __init__(self,accept,day,dark):
        super().__init__(accept,day); self.dark=dark
    def paintEvent(self,e):
        r=self.rect(); q=G.QPainter(self); q.setRenderHint(G.QPainter.RenderHint.Antialiasing)
        pg,edge,rule,ring=("#292d42","#586078","#3c455f","#bc9b60") if self.dark else ("#fffbef","#dfd0af","#ebe2c3","#a28b64")
        q.setBrush(G.QColor(pg)); q.setPen(G.QPen(G.QColor(edge),1))
        q.drawRoundedRect(C.QRectF(r).adjusted(.7,.7,-.7,-.7),10,10)
        q.setPen(G.QPen(G.QColor(rule),1))
        q.drawLine(41,63,41,r.height()-6)
        for y in range(77,r.height()-6,29): q.drawLine(42,y,r.width()-5,y)
        q.setBrush(C.Qt.BrushStyle.NoBrush); q.setPen(G.QPen(G.QColor(ring),2))
        for y in range(18,r.height()-8,41): q.drawRoundedRect(C.QRectF(8,y,24,9),4,4)
