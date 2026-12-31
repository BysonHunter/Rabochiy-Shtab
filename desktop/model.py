from datetime import date, datetime, timedelta, timezone
from calendar import monthrange

MSK = timezone(timedelta(hours=3))
DAYS = ("Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье")
MONTHS = ("января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря")
QUICK = ((480,570),(590,680),(690,780),(800,890),(900,990),(1000,1090),(1100,1190))

def today(): return datetime.now(MSK).date()
def dt(s): return date.fromisoformat(s)
def caption(d): return f"{d.day} {MONTHS[d.month-1]}"
def clock(m): return f"{m//60:02}:{m%60:02}"
def minute(t): return int(t[:2])*60+int(t[3:5])
def monday(d): return d-timedelta(days=d.weekday())

def matches(rule, key):
    if not rule or key < rule["start"]: return False
    a,b = dt(rule["start"]),dt(key)
    diff = (b-a).days
    k = rule["kind"]
    months = (b.year-a.year)*12+b.month-a.month
    if k == "custom": return key in (rule["start"],rule.get("next"))
    if k == "daily": ok,index=True,diff
    elif k == "weekly": ok,index=diff%7==0,diff//7
    elif k == "monthly": ok,index=b.day==min(a.day,monthrange(b.year,b.month)[1]),months
    elif k == "yearly": ok,index=b.month==a.month and b.day==min(a.day,monthrange(b.year,b.month)[1]),b.year-a.year
    else: return False
    return ok and (rule.get("count") is None or index<rule["count"])

def lesson_matches(s,term,key):
    if not term or not term["start"]<=key<=term["end"] or key<s["from"]: return False
    if s["repeat"]=="once": return key==s["from"]
    d=dt(key)
    w=(monday(d)-monday(dt(term["start"]))).days//7
    return d.weekday()==dt(s["from"]).weekday() and s["repeat"] in ("weekly",("even" if w%2 else "odd"))

def lesson_events(cal,key):
    # Web calendar chooses the second semester only inside its inclusive bounds.
    # Preserve the source semester on display copies so the older desktop editor
    # cannot mistake them for first-semester rows.
    second=cal.get("secondTerm") or {}
    term2=second.get("term") or {}
    if term2.get("start","")<=key<=term2.get("end",""):
        for row in lesson_events(second,key):
            yield {**row,"_semester":2}
        return
    series={s["id"]:s for s in cal.get("series",[])}
    ex={(o["id"],o["original"]):o for o in cal.get("exceptions",[])}
    term=cal.get("term")
    for s in series.values():
        if lesson_matches(s,term,key) and (s["id"],key) not in ex:
            yield {**s,"original":key,"date":key}
    for (i,d),e in ex.items():
        s=series.get(i)
        if s and e["kind"]=="move" and e["date"]==key and lesson_matches(s,term,d):
            yield {**s,**e}

def task_events(t,key):
    p=t.get("plan") or {}
    if not t.get("repeat"):
        if p.get("date")==key or (t.get("due")==key and t.get("hiddenDue")!=key):
            yield (None,p.get("start") if p.get("date")==key else None,t["done"])
        return
    states=t.get("occurrences",{})
    for d in dict.fromkeys([key,*(d for d,s in states.items() if s.get("movedTo")==key)]):
        s=states.get(d,{})
        if matches(t["repeat"],d) and s.get("movedTo",d)==key and not s.get("hidden"):
            yield (d,s.get("start",p.get("start")),bool(s.get("done")))

def reminder_events(t,key):
    if not t.get("repeat"):
        if t.get("day")==key: yield key
        return
    moves=t.get("moves",{})
    for d in dict.fromkeys([key,*(d for d,to in moves.items() if to==key)]):
        if matches(t["repeat"],d) and d not in t.get("skipped",[]) and moves.get(d,d)==key: yield d

def agenda(data,day,shared=False,include_unplanned=True):
    key=day.isoformat()
    arr=[]
    def add(kind,obj,start=None,end=None,done=False,instance=None):
        arr.append({"kind":kind,"item":obj,"start":start,"end":end,"done":done,"instance":instance,"day":key})
    cal=data["calendar"]["data"]
    for s in lesson_events(cal,key): add("Пара",s,s["start"],s["end"])
    if not shared:
        for t in data["tasks"]["items"]+data["incoming"]["items"]:
            for occurrence,start,done in task_events(t,key):
                add("Задача",t,start,(start+t["duration"]) if start is not None else None,done,occurrence)
        for t in data["reminders"]["items"]:
            for i in reminder_events(t,key):
                add("Дело",t,minute(t["time"]) if t.get("time") else None,done=i in t.get("completed",[]),instance=i)
        for t in cal.get("purchases",[]):
            plan=t.get("plan")
            if (plan or {}).get("date")==key:
                add("Покупка",t,plan["start"],done=t["done"])
            elif include_unplanned and day>=today() and not plan and not t["done"]:
                # Loose purchases are visible from today until completed.
                add("Покупка",t,done=False)
    return sorted(arr,key=lambda e:(1440 if e["start"] is None else e["start"],e["kind"],e["item"]["title"].casefold()))

def task_update(item,row,remove=False):
    from copy import deepcopy
    t=deepcopy(item)
    if row["instance"] and t.get("repeat"):
        states=t.setdefault("occurrences",{})
        s=states.setdefault(row["instance"],{})
        if remove: s.update(hidden=True,start=None)
        elif row["done"]: s.pop("done",None)
        else: s["done"]=True
        if not s: states.pop(row["instance"],None)
    elif remove:
        if (t.get("plan") or {}).get("date")==row["day"]: t.pop("plan",None)
        if t.get("due")==row["day"]: t["hiddenDue"]=row["day"]
    else: t["done"]=not row["done"]
    return t
