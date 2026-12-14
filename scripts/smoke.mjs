import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
const temp=await mkdtemp(join(tmpdir(),'mobiledock-')),pw=randomBytes(24).toString('hex');
const free=createServer();free.listen(0,'127.0.0.1');await once(free,'listening');const port=free.address().port;await new Promise(done=>free.close(done));
const base='http://127.0.0.1:'+port;let child,cookie;
async function start(){child=spawn(process.execPath,['server.mjs'],{env:{...process.env,ADMIN_PASSWORD:pw,PORT:String(port),DATA_DIR:temp,RENDER:'',VERCEL:'',SUPABASE_URL:'',SUPABASE_SECRET_KEY:''},stdio:['ignore','pipe','pipe']});await once(child.stdout,'data')}
async function stop(){if(child&&child.exitCode===null){const done=once(child,'exit');child.kill();await done}child=null}
async function call(path,body,status,admin=false){let r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Origin:base,'Content-Type':'application/json',...(admin?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});assert.equal(r.status,status,path);return r}
try{
 await start();await call('/',undefined,200);await call('/api/jobs',undefined,403);
 await call('/api/login',{password:'wrong'},401);
 cookie=(await call('/api/login',{password:pw},200)).headers.get('set-cookie').split(';')[0];
 await call('/api/settings',{name:'Test shop',phone:'919999999999',lat:20.66,lon:75.35,fee:75},200,true);
 let photo='data:image/webp;base64,'+(await readFile('public/img/hero.webp')).toString('base64');
 let {url}=await(await call('/api/upload',{photo},200,true)).json();
 await call('/api/phone',{name:'Test phone',storage:'128 GB',price:8000,condition:'Light wear',status:'Available',photos:[url]},200,true);
 let d={name:'Test customer',phone:'9999999999',model:'Phone',problem:'Charging',lat:20.66,lon:75.35,fee:75,token:crypto.randomUUID(),photo};
 await call('/api/book',{...d,lat:23},400);await call('/api/book',d,201);await call('/api/book',d,200);
 for(const status of ['Pickup scheduled','Picked up','Approved on call','Repairing','Ready for return','Out for return','Delivered'])await call('/api/job',{id:d.token,status,estimate:900},200,true);
 await stop();await start();let jobs=await(await call('/api/jobs',undefined,200,true)).json();assert.equal(jobs.length,1);assert.equal(jobs[0].status,'Delivered');assert.equal(jobs[0].estimate,900);
 assert.equal((await(await call('/api/catalog',undefined,200)).json()).phones[0].name,'Test phone');
 await call(url,undefined,200);await call('/evidence/'+d.token,undefined,403);await call('/evidence/'+d.token,undefined,200,true);
 let sellToken=crypto.randomUUID();
 await call('/api/sell',{token:sellToken,brand:'Samsung',model:'Galaxy S23',ram:'8 GB',storage:'256 GB',color:'Phantom Black',year:'2023',expectedPrice:38000,condition:'Good',issues:['Light scratches'],accessories:['Original Box'],notes:'Single owner',photos:[photo],name:'Sell user',phone:'9888888888',landmark:'Station Road',address:'Station Road, Pachora',lat:20.66,lon:75.35},201);
 let sells=await(await call('/api/sells',undefined,200,true)).json();assert.equal(sells.length,1);assert.equal(sells[0].brand,'Samsung');
 let sp=sells[0].photos[0];await call(sp,undefined,403);await call(sp,undefined,200,true);
 await call('/api/selljob',{id:sellToken,status:'Offer sent',offer:35000},200,true);
 await call('/api/selljob',{id:sellToken,status:'Purchased'},200,true);
 await call('/api/delsell',{id:sellToken},200,true);await call(sp,undefined,404,true);
 let phones=(await(await call('/api/catalog',undefined,200)).json()).phones;
 await call('/api/delphone',{id:phones[0].id},200,true);await call(url,undefined,404);
 await call('/api/deljob',{id:d.token},200,true);await call('/evidence/'+d.token,undefined,404,true);
 await call('/api/logout',{},200,true);console.log('PASS: owner login, listings, photos, service radius, booking and repeated submission, repair lifecycle, sell phone lifecycle, deletes, protected photos and persistence across restart.');
}finally{await stop();await rm(temp,{recursive:true,force:true})}
