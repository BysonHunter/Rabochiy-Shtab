"""Deterministic, synthetic agenda parity with the published web calendar."""
import json
import subprocess
import sys
import unittest
from copy import deepcopy
from datetime import date
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import model as m

def lesson(id,from_,repeat="weekly",title="Тестовое занятие"):
    return {"id":id,"from":from_,"repeat":repeat,"title":title,"group":"Т1","room":"1","start":480,"end":570}

def dataset():
    return {"calendar":{"data":{
      "term":{"start":"2026-09-01","end":"2026-12-31"},
      "series":[lesson("first","2026-09-01")],"exceptions":[],
      "secondTerm":{
        "term":{"start":"2027-02-01","end":"2027-06-30"},
        "series":[lesson("odd","2027-02-01","odd"),lesson("even","2027-02-01","even"),lesson("once","2027-06-30","once")],
        "exceptions":[{"id":"odd","original":"2027-02-15","kind":"move","date":"2027-02-16","start":590,"end":680,"room":"2"},
                      {"id":"even","original":"2027-02-22","kind":"cancel"}]},
      "purchases":[{"id":"loose","title":"Молоко","done":False},
                   {"id":"bought","title":"Хлеб","done":True},
                   {"id":"planned","title":"Чай","done":False,"plan":{"date":"2027-02-03","start":600}}]}},
      "tasks":{"items":[]},"incoming":{"items":[]},"reminders":{"items":[]}}

def rows(data,d,**kw):
    return m.agenda(data,date.fromisoformat(d),**kw)

class Parity(unittest.TestCase):
    def setUp(self):
        self.data=dataset()
        self.t=patch.object(m,"today",lambda:date(2027,2,1))
        self.t.start()
        self.addCleanup(self.t.stop)
    def test_second_semester_against_web(self):
        cal=self.data["calendar"]["data"]
        # The same public, pure function processes the identical fixture.
        days=["2026-09-01","2026-12-31","2027-01-15","2027-02-01",
              "2027-02-08","2027-02-15","2027-02-16","2027-02-22","2027-06-30","2027-07-01"]
        module=(ROOT.parent/"web"/"client"/"calendar.mjs").as_uri()
        js="""import {events} from %s; let s='';for await(const c of process.stdin)s+=c;
const {cal,days}=JSON.parse(s);console.log(JSON.stringify(days.map(day=>events(cal,day).map(r=>[r.id,r.original,r.start,r.end,r.room]))));""" %json.dumps(module)
        out=subprocess.run(["node","--input-type=module","-e",js],input=json.dumps({"cal":cal,"days":days}),
                           capture_output=True,text=True,check=True)
        py=[sorted([r["id"],r["original"],r["start"],r["end"],r["room"]] for r in m.lesson_events(cal,d)) for d in days]
        web=[sorted(day) for day in json.loads(out.stdout)]
        self.assertEqual(py,web)
        self.assertEqual(list(m.lesson_events(cal,"2027-02-16"))[0]["_semester"],2)
        self.assertNotIn("_semester",list(m.lesson_events(cal,"2026-09-01"))[0])
        self.assertNotIn("_semester",cal["secondTerm"]["series"][0])
    def test_loose_purchases_until_completed(self):
        for d in ("2027-02-01","2027-02-02","2027-02-03","2027-08-01"):
            ids=[r["item"]["id"] for r in rows(self.data,d) if r["kind"]=="Покупка"]
            self.assertIn("loose",ids)
            self.assertNotIn("bought",ids)
            self.assertEqual("planned" in ids,d=="2027-02-03")
        for d in ("2027-01-31",):
            self.assertNotIn("loose",[r["item"]["id"] for r in rows(self.data,d)])
        self.assertFalse(any(r["kind"]=="Покупка" for r in rows(self.data,"2027-02-01",shared=True)))
        self.assertNotIn("loose",[r["item"]["id"] for r in rows(self.data,"2027-02-01",include_unplanned=False)])
        self.data["calendar"]["data"]["purchases"][0]["done"]=True
        self.assertNotIn("loose",[r["item"]["id"] for r in rows(self.data,"2027-02-02")])
    def test_recurring_completion_and_calendar_boundaries(self):
        self.assertTrue(m.matches({"kind":"monthly","start":"2027-01-31"},"2027-02-28"))
        self.assertTrue(m.matches({"kind":"yearly","start":"2024-02-29"},"2027-02-28"))
        self.assertFalse(m.matches({"kind":"daily","start":"2027-02-01","count":2},"2027-02-03"))
        task={"id":"task","title":"Пример","duration":30,"due":"","done":False,"project":"Тест",
              "repeat":{"kind":"daily","start":"2027-02-01","count":3},
              "plan":{"date":"2027-02-01","start":700}}
        self.data["tasks"]["items"]=[task]
        row=next(r for r in rows(self.data,"2027-02-01") if r["kind"]=="Задача")
        updated=m.task_update(task,row)
        self.assertFalse(task.get("occurrences"))
        self.data["tasks"]["items"]=[updated]
        self.assertTrue(next(r for r in rows(self.data,"2027-02-01") if r["kind"]=="Задача")["done"])
        self.assertFalse(next(r for r in rows(self.data,"2027-02-02") if r["kind"]=="Задача")["done"])
        self.assertFalse(any(r["kind"]=="Задача" for r in rows(self.data,"2027-02-04")))
        hidden=deepcopy(updated);hidden["occurrences"]["2027-02-02"]={"hidden":True}
        self.data["tasks"]["items"]=[hidden]
        self.assertFalse(any(r["kind"]=="Задача" for r in rows(self.data,"2027-02-02")))

if __name__=="__main__":
    unittest.main(verbosity=2)
