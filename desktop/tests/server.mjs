
import {DatabaseSync} from 'node:sqlite';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:https';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
// Integration tests may only communicate with the loopback fixture.
// Disallow network requests originating in the Worker.
globalThis.fetch=async()=>{throw new Error('External requests disabled in QA fixture');};
const [worker,keyPath,certPath]=process.argv.slice(2);
if(!worker||!keyPath||!certPath)throw new Error('Usage: server.mjs worker tls-key tls-cert');
const {default:app}=await import(pathToFileURL(resolve(worker)).href);
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE lesson_calendar(owner_id TEXT PRIMARY KEY,revision INTEGER NOT NULL,payload TEXT NOT NULL);
CREATE TABLE shtab_sessions(token_hash TEXT PRIMARY KEY,role TEXT,expires INTEGER);
CREATE TABLE shtab_accounts(role TEXT PRIMARY KEY,hash TEXT,salt TEXT);
CREATE TABLE shtab_attempts(id TEXT PRIMARY KEY,period INTEGER,count INTEGER);`);
for(const who of ['andrey','marina']){
  const salt='synthetic-'+who,pw=process.env['SHTAB_QA_'+who.toUpperCase()];
  if(!pw) throw new Error('Missing ephemeral test input');
  db.prepare('INSERT INTO shtab_accounts VALUES (?,?,?)').run(who,pbkdf2Sync(pw,salt,100000,32,'sha256').toString('hex'),salt);
}
const DB={prepare(sql){const s=db.prepare(sql);return{bind(...v){return{first:()=>s.get(...v)??null,all:()=>({results:s.all(...v)}),run:()=>({meta:s.run(...v)})}}}},batch(ops){db.exec('BEGIN');try{const r=ops.map(o=>o.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const server=createServer({key:readFileSync(keyPath),cert:readFileSync(certPath)},async(req,res)=>{
  try{
    const chunks=[];for await(const c of req)chunks.push(c);
    const p=new Request('https://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
    const result=await app.fetch(p,{DB,TEST_MODE:'1'});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  }catch(e){console.error(e);res.writeHead(500).end()}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
