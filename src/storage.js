import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';

function record(row){
 if(!row)return null;
 return {etag:row.etag,httpMetadata:{contentType:row.mime},body:row.mime?Buffer.from(row.payload,'base64'):row.payload,json:async()=>JSON.parse(row.payload)};
}
function makeRow(key,value,options){
 const mime=options.httpMetadata?.contentType??null;
 return {key,etag:randomUUID(),mime,payload:mime?Buffer.from(value).toString('base64'):value};
}
async function sqlite(dir){
 const {DatabaseSync}=await import('node:sqlite');
 mkdirSync(dir,{recursive:true});
 const db=new DatabaseSync(resolve(dir,'mobiledock.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS objects(key TEXT PRIMARY KEY,etag TEXT NOT NULL,mime TEXT,payload TEXT NOT NULL)');
 const get=db.prepare('SELECT * FROM objects WHERE key=?');
 return {
  get:async key=>record(get.get(key)),
  head:async key=>db.prepare('SELECT etag FROM objects WHERE key=?').get(key),
  list:async({prefix,cursor='',limit=250})=>{
   const rows=db.prepare('SELECT key FROM objects WHERE key LIKE ? AND key>? ORDER BY key LIMIT ?').all(prefix+'%',cursor,limit+1);
   return {objects:rows.slice(0,limit),truncated:rows.length>limit,cursor:rows[limit-1]?.key};
  },
  put:async(key,value,options={})=>{
   const r=makeRow(key,value,options);let op;
   if(options.onlyIf?.etagMatches)op=db.prepare('UPDATE objects SET etag=?,mime=?,payload=? WHERE key=? AND etag=?').run(r.etag,r.mime,r.payload,key,options.onlyIf.etagMatches);
   else{const verb=options.onlyIf?.etagDoesNotMatch==='*'?'INSERT OR IGNORE':'INSERT OR REPLACE';op=db.prepare(verb+' INTO objects VALUES(?,?,?,?)').run(key,r.etag,r.mime,r.payload)}
   return op.changes?{etag:r.etag}:null;
  },
  del:async key=>db.prepare('DELETE FROM objects WHERE key=?').run(key).changes>0
 };
}
function postgres(url,secret){
 const endpoint=new URL('/rest/v1/mobiledock_objects',url);
 async function query(params,method='GET',body,prefer){
  const u=new URL(endpoint);for(const [k,v] of params)u.searchParams.append(k,v);
  const headers={apikey:secret,'Content-Type':'application/json'};
  if(!secret.startsWith('sb_secret_'))headers.Authorization='Bearer '+secret;
  if(prefer)headers.Prefer=prefer;
  const res=await fetch(u,{method,headers,body:body&&JSON.stringify(body)});
  if(!res.ok)throw Error('Database request failed ('+res.status+')');return res.json();
 }
 const byKey=key=>[['key','eq.'+key]];
 return {
  get:async key=>record((await query(byKey(key)))[0]),
  head:async key=>(await query([...byKey(key),['select','etag']]))[0],
  list:async({prefix,cursor='',limit=250})=>{let q=[['select','key'],['key','like.'+prefix+'*'],['order','key.asc'],['limit',limit+1]];if(cursor)q.push(['key','gt.'+cursor]);let rows=await query(q);return {objects:rows.slice(0,limit),truncated:rows.length>limit,cursor:rows[limit-1]?.key}},
  put:async(key,value,options={})=>{
   const row=makeRow(key,value,options);let rows;
   if(options.onlyIf?.etagMatches)rows=await query([...byKey(key),['etag','eq.'+options.onlyIf.etagMatches],['select','etag']],'PATCH',row,'return=representation');
   else{const mode=options.onlyIf?.etagDoesNotMatch==='*'?'ignore':'merge';rows=await query([['on_conflict','key'],['select','etag']],'POST',row,'resolution='+mode+'-duplicates,return=representation')}
   return rows[0]??null;
  },
  del:async key=>{const rows=await query([...byKey(key),['select','key']],'DELETE',undefined,'return=representation');return rows.length>0}
 };
}
let active;
export async function storage(){
 if(!active){const {SUPABASE_URL:url,SUPABASE_SECRET_KEY:key,VERCEL,DATA_DIR}=process.env;
 if(url&&key)active=postgres(url,key);
 else if(url||key||VERCEL)throw Error('Configure both Supabase settings');
 else active=await sqlite(DATA_DIR||'data')}
 return active;
}
