import os, ssl, subprocess, sys, tempfile
from pathlib import Path
from copy import deepcopy
from datetime import timedelta
from urllib.request import build_opener, HTTPCookieProcessor, HTTPSHandler, ProxyHandler
from uuid import uuid4
from secrets import token_urlsafe
FIXTURE_INPUTS = {role: token_urlsafe(24) for role in ("andrey", "marina")}
HERE=Path(__file__).parent
sys.path.insert(0,str(HERE.parent))
from client import Client, Error, NoRedirect
import model as m

def cli(url,cert):
    c=Client(url)
    c.http=build_opener(ProxyHandler({}),NoRedirect(),HTTPCookieProcessor(c.jar),
        HTTPSHandler(context=ssl.create_default_context(cafile=str(cert))))
    return c
def error(code,fn):
    try: fn()
    except Error as e: assert e.status==code, (e.status,str(e))
    else: raise AssertionError(f"expected {code}")
def main(port,cert):
    u=f"https://127.0.0.1:{port}"; a=cli(u,cert); b=cli(u,cert)
    error(401,a.snapshot)
    error(401,lambda:a.sign_in("andrey",token_urlsafe(24)))
    a.sign_in("andrey",FIXTURE_INPUTS["andrey"]); b.sign_in("marina",FIXTURE_INPUTS["marina"])
    snap=a.snapshot()
    aid=str(uuid4()); rid=str(uuid4()); pid=str(uuid4()); lid=str(uuid4())
    now=m.today(); key=now.isoformat()
    end=(now+timedelta(days=80)).isoformat()
    rule={"kind":"daily","start":key}
    a.write("tasks","PATCH",{"project":"Пример"},snap)
    a.write("tasks","PUT",{"id":aid,"revision":0,"task":{"title":"Задача с повторениями","project":"Пример","done":False,"duration":30,"due":key,"plan":{"date":key,"start":800},"repeat":rule}},snap)
    a.write("reminders","PUT",{"id":rid,"revision":0,"title":"Позвонить","day":key,"time":"","repeatKind":"daily","repeatCount":2},snap)
    cal=deepcopy(snap["calendar"]["data"])
    cal.update(term={"start":key,"end":end},series=[{"id":lid,"title":"Лекция","group":"ЦК","room":"","start":590,"end":680,"from":key,"repeat":"once"}],purchases=[{"id":pid,"title":"Купить тестовый товар","done":False,"forOther":True,"plan":{"date":key,"start":1000}}])
    a.write("calendar","PUT",{"revision":snap["calendar"]["revision"],"data":cal},snap)
    error(409,lambda:a.write("calendar","PUT",{"revision":snap["calendar"]["revision"],"data":cal},snap))
    snap=a.snapshot()
    rows=m.agenda(snap,now)
    assert [r["kind"] for r in rows]==["Пара","Задача","Покупка","Дело"], rows
    t=rows[1]["item"]
    a.write("tasks","PUT",{"id":aid,"revision":t["revision"],"task":m.task_update(t,rows[1])},snap)
    a.write("reminders","PATCH",{"id":rid,"revision":rows[-1]["item"]["revision"],"completeDay":key,"instanceDay":key,"done":True},snap)
    snap=a.snapshot()
    assert sum(r["done"] for r in m.agenda(snap,now))==2
    assert sum(r["done"] for r in m.agenda(snap,now+timedelta(days=1)))==0
    assert [r["kind"] for r in m.agenda(snap,now+timedelta(days=2))]==["Задача"]
    t=snap["tasks"]["items"][0]
    a.write("incoming","POST",{"id":str(uuid4()),"sourceId":aid,"task":t},snap)
    a.write("transfers","POST",{"id":rid,"revision":snap["reminders"]["items"][0]["revision"]},snap)
    a.write("purchase-send","POST",{"id":pid},snap)
    second=b.snapshot()
    assert not second["tasks"]["items"] and len(second["incoming"]["items"])==1
    assert second["calendar"]["data"]["purchases"][0]["receivedFrom"]=="andrey"
    assert second["reminders"]["items"][0]["receivedFrom"]=="andrey"
    assert len(a.request("/api/transfers")["items"])==3
    error(403,lambda:b.request("/api/calendar/marina"))
    assert not a.request("/api/calendar/marina")["data"]["series"]
    error(409,lambda:a.write("tasks","PATCH",{"removeProject":"Пример"},snap))
    nid,cid=str(uuid4()),str(uuid4())
    a.write("notes","POST",{"id":nid,"revision":0,"text":"Проверка записки","color":"sky"},snap)
    a.write("contacts","PUT",{"id":cid,"revision":0,"name":"Тестовый контакт","phone":"+70000000001","email":"test@example.com","telegram":"example","tag":"","note":"","favorite":False},snap)
    snap=a.snapshot()
    assert snap["notes"]["items"][0]["id"]==nid
    assert snap["contacts"]["items"][0]["id"]==cid
    assert not b.snapshot()["notes"]["items"] and not b.snapshot()["contacts"]["items"]
    a.write("contacts","POST",{"id":cid,"revision":snap["contacts"]["items"][0]["revision"]},snap)
    bs=b.snapshot()
    pending=bs["contacts"]["incoming"][0]
    b.write("contacts","PATCH",{"id":pending["id"],"revision":pending["revision"],"action":"accept"},bs)
    assert b.snapshot()["contacts"]["items"][0]["email"]=="test@example.com"
    notices=b.snapshot()["notices"]["items"]
    assert notices and not notices[0]["read"]
    b.write("notices","PATCH",{"ids":[notices[0]["id"]]},bs)
    assert b.snapshot()["notices"]["items"][0]["read"]
    a.sign_out(); error(401,a.snapshot)
    print("PASS HTTPS: real worker sign-in, read/write, revision conflict, recurring completion, transfers, role isolation, logout")
    return snap
if __name__=="__main__":
    with tempfile.TemporaryDirectory(prefix="shtab-qa-") as directory:
        root=Path(directory); key=root/"key.pem"; cert=root/"cert.pem"
        worker=HERE.parents[1]/"web"/"deployment"/"_worker.js"
        # Copy into a temporary .mjs so Node loads the published Worker as ESM.
        fixture=root/"candidate.mjs"
        fixture.write_bytes(worker.read_bytes())
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1",
                        "-subj","/CN=127.0.0.1","-addext","subjectAltName=IP:127.0.0.1",
                        "-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        with subprocess.Popen(["node",str(HERE/"server.mjs"),str(fixture),str(key),str(cert)],
                              stdout=subprocess.PIPE,text=True,env={**os.environ, **{"SHTAB_QA_"+k.upper():v for k,v in FIXTURE_INPUTS.items()}}) as p:
            try: main(int(p.stdout.readline()),cert)
            finally: p.terminate()
