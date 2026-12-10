import {createHash,createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {api} from './shop.js';
import {storage} from './storage.js';
const asHash=s=>createHash('sha256').update(s).digest();
const equal=(a,b)=>timingSafeEqual(asHash(a),asHash(b));
const mac=(s,key)=>createHmac('sha256',key).update('MobileDock/owner/'+s).digest('hex');
const json=(obj,status=200,headers={})=>Response.json(obj,{status,headers:{'Cache-Control':'no-store',...headers}});
function session(req,key){let v=(req.headers.get('cookie')||'').match(/(?:^|;\s*)md_owner=([0-9]+\.[0-9a-f]+\.[0-9a-f]+)/)?.[1];if(!v)return false;let [exp,nonce,tag]=v.split('.');return +exp>Date.now()&&equal(tag,mac(exp+'.'+nonce,key))}
export async function handle(request,path){
 try{
  const key=process.env.ADMIN_PASSWORD;
  if(!key||key.length<16)return json({error:'Configure ADMIN_PASSWORD (16+ characters) before starting MobileDock.'},503);
  const url=new URL(request.url),secure=url.protocol==='https:',flags='; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'');
  if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return json({error:'Invalid request origin'},403);
  if(path==='/api/login'&&request.method==='POST'){
   const d=await request.json();if(typeof d.password!=='string'||!equal(d.password,key))return json({error:'Incorrect owner password'},401);
   const id=(Date.now()+8*3600000)+'.'+randomBytes(16).toString('hex');
   return json({ok:true},200,{'Set-Cookie':'md_owner='+id+'.'+mac(id,key)+'; Max-Age=28800'+flags});
  }
  if(path==='/api/logout'&&request.method==='POST')return json({ok:true},200,{'Set-Cookie':'md_owner=; Max-Age=0'+flags});
  return await api(request,{BUCKET:await storage(),admin:session(request,key)},path);
 }catch(e){return json({error:e.status?e.message:'Unable to process request. Check server and database configuration.'},e.status||500)}
}
export async function nodeAdapter(req,res,path,origin){
 try{
  const limit=2800000;let payload;
  if(!['GET','HEAD'].includes(req.method)){
   if(req.body!==undefined){payload=typeof req.body==='string'||Buffer.isBuffer(req.body)?req.body:JSON.stringify(req.body)}
   else{const pieces=[];let n=0;for await(const p of req){n+=p.length;if(n>limit)throw Error('limit');pieces.push(p)}payload=Buffer.concat(pieces)}
   if(Buffer.byteLength(payload)>limit)throw Error('limit');
  }
  const headers=new Headers();for(const k of ['cookie','origin','content-type'])if(typeof req.headers[k]==='string')headers.set(k,req.headers[k]);
  const response=await handle(new Request(origin+path,{method:req.method,headers,body:payload}),path);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(400);res.end('Invalid or oversized request')}
}
