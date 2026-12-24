import app from '../exact/candidate.mjs';
import {DatabaseSync} from 'node:sqlite';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:https';
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE lesson_calendar(owner_id TEXT PRIMARY KEY,revision INTEGER NOT NULL,payload TEXT NOT NULL);
CREATE TABLE shtab_sessions(token_hash TEXT PRIMARY KEY,role TEXT,expires INTEGER);
CREATE TABLE shtab_accounts(role TEXT PRIMARY KEY,hash TEXT,salt TEXT);
CREATE TABLE shtab_attempts(id TEXT PRIMARY KEY,period INTEGER,count INTEGER);`);
for(const who of ['andrey','marina']){
  const salt='synthetic-'+who,pw='Desktop-fixture-only!'+who;
  db.prepare('INSERT INTO shtab_accounts VALUES (?,?,?)').run(who,pbkdf2Sync(pw,salt,100000,32,'sha256').toString('hex'),salt);
}
const DB={prepare(sql){const s=db.prepare(sql);return{bind(...v){return{first:()=>s.get(...v)??null,all:()=>({results:s.all(...v)}),run:()=>({meta:s.run(...v)})}}}},batch(ops){db.exec('BEGIN');try{const r=ops.map(o=>o.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const server=createServer({key:readFileSync(new URL('./key.pem',import.meta.url)),cert:readFileSync(new URL('./cert.pem',import.meta.url))},async(req,res)=>{
  try{
    const chunks=[];for await(const c of req)chunks.push(c);
    const p=new Request('https://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
    const result=await app.fetch(p,{DB,TEST_MODE:'1'});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  }catch(e){console.error(e);res.writeHead(500).end()}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
