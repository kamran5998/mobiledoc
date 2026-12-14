const initial={name:'MobileDock',phone:'',lat:null,lon:null,fee:null};
const examples=[
 ['iphone13','iPhone 13','128 GB','hero'],['iphone12','iPhone 12 Pro','128 GB','iphone12'],['galaxy','Samsung Galaxy S21','128 GB','galaxy-s21'],['oneplus','OnePlus 9','128 GB','oneplus9'],['pixel','Google Pixel 6','128 GB','pixel6']
].map(([id,name,storage,img],i)=>({id,name,storage,price:[24500,29500,18500,16000,17500][i],condition:'Illustrative listing',photos:['/img/'+img+'.webp'],status:'Sample'}));
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function requireThat(ok,message,status=400){if(!ok)throw Object.assign(new Error(message),{status})}
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const coords=(a,b)=>Number.isFinite(a)&&Math.abs(a)<=90&&Number.isFinite(b)&&Math.abs(b)<=180;
function distance(a,b,c,d){const r=Math.PI/180;let h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,h)))}
async function read(bucket,key,fallback){const obj=await bucket.get(key);return obj?await obj.json():fallback}
async function entries(bucket,prefix){let all=[],cursor;do{let page=await bucket.list({prefix,cursor,limit:250});for(let i=0;i<page.objects.length;i+=12)all.push(...await Promise.all(page.objects.slice(i,i+12).map(o=>read(bucket,o.key,null))));cursor=page.truncated?page.cursor:null}while(cursor);return all.filter(Boolean)}
const write=(b,k,v,opts)=>b.put(k,JSON.stringify(v),opts);
const uuid=()=>crypto.randomUUID();
async function body(req,limit=80000){requireThat(+(req.headers.get('content-length')||0)<=limit,'Request too large',413);let t=await req.text();requireThat(t.length<=limit,'Request too large',413);try{return JSON.parse(t)}catch{throw Object.assign(Error('Invalid request'),{status:400})}}
function imgData(url){
 requireThat(typeof url==='string'&&url.length<2700000,'Photo is too large');
 let m=url.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);requireThat(m,'Select a JPG, PNG or WebP photo');
 let buf=Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0));
 const fmt=m[1],sig=Array.from(buf.slice(0,4)).join(',');
 requireThat(fmt==='jpeg'?buf[0]===255&&buf[1]===216&&buf[2]===255:fmt==='png'?sig==='137,80,78,71':sig==='82,73,70,70'&&String.fromCharCode(...buf.slice(8,12))==='WEBP','Invalid photo');return {buf,type:'image/'+fmt}
}
export async function api(req,env,path){
 const b=env.BUCKET;requireThat(b,'Shop storage unavailable',503);
 const admin=env.admin;
 const cfg=await read(b,'shop/settings',initial);
 if(path==='/api/catalog'&&req.method==='GET'){let phones=await entries(b,'phones/');return reply({settings:cfg,phones:phones.length?phones.sort((a,b)=>b.updated.localeCompare(a.updated)):examples,admin})}
 if(path==='/api/book'&&req.method==='POST'){
 let d=await body(req,2800000),name=clean(d.name,100),phone=clean(d.phone,20),model=clean(d.model,120),problem=clean(d.problem,1400);
 requireThat(cfg.fee!==null&&coords(cfg.lat,cfg.lon),'Pickup settings are being configured',409);requireThat(d.fee===cfg.fee,'Pickup fee has changed. Refresh to confirm the new fee.',409);
 requireThat(name&&/^\d{10}$/.test(phone)&&model&&problem,'Enter your name, 10-digit mobile number, model and problem');requireThat(coords(d.lat,d.lon),'Select your pickup point');requireThat(distance(cfg.lat,cfg.lon,d.lat,d.lon)<=30,'Pickup is available within 30 km of the shop');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the booking form');const id=d.token,ref='R-'+id.slice(0,8).toUpperCase(),k='jobs/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 if(d.photo){const f=imgData(d.photo);await b.put('evidence/'+id,f.buf,{httpMetadata:{contentType:f.type},onlyIf:{etagDoesNotMatch:'*'}})}
 await write(b,k,{id,ref,name,phone,model,problem,lat:d.lat,lon:d.lon,address:clean(d.address,300),landmark:clean(d.landmark,240),photo:!!d.photo,fee:cfg.fee,status:'Requested',estimate:null,updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path==='/api/sell'&&req.method==='POST'){
 let d=await body(req,2800000),name=clean(d.name,100),phone=clean(d.phone,20),brand=clean(d.brand,60),model=clean(d.model,120),ram=clean(d.ram,30),storage=clean(d.storage,30),color=clean(d.color,50),year=clean(String(d.year??''),12),expectedPrice=Number(d.expectedPrice);
 requireThat(coords(cfg.lat,cfg.lon),'Pickup settings are being configured',409);
 requireThat(brand&&model&&ram&&storage&&color&&year&&Number.isSafeInteger(expectedPrice)&&expectedPrice>=500&&expectedPrice<=10000000,'Complete all device details and enter a valid expected price');
 requireThat(['Like New','Good','Fair','Needs Repair'].includes(d.condition),'Select device condition');
 requireThat(Array.isArray(d.photos)&&d.photos.length>=1&&d.photos.length<=4,'Upload 1–4 phone photos');
 requireThat(name&&/^\d{10}$/.test(phone),'Enter your name and 10-digit mobile number');requireThat(coords(d.lat,d.lon),'Select your pickup point');requireThat(distance(cfg.lat,cfg.lon,d.lat,d.lon)<=30,'Pickup is available within 30 km of the shop');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the selling form');const id=d.token,ref='S-'+id.slice(0,8).toUpperCase(),k='sells/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 const files=d.photos.map(imgData),photoUrls=[];
 for(const f of files){const pid=uuid();await b.put('sellphoto/'+pid,f.buf,{httpMetadata:{contentType:f.type},onlyIf:{etagDoesNotMatch:'*'}});photoUrls.push('/sellphoto/'+pid)}
 const issues=Array.isArray(d.issues)?d.issues.map(x=>clean(x,60)).filter(Boolean).slice(0,10):[];
 const accessories=Array.isArray(d.accessories)?d.accessories.map(x=>clean(x,40)).filter(Boolean).slice(0,5):[];
 await write(b,k,{id,ref,name,phone,brand,model,ram,storage,color,year,expectedPrice,condition:d.condition,issues,accessories,notes:clean(d.notes,1000),photos:photoUrls,lat:d.lat,lon:d.lon,address:clean(d.address,300),landmark:clean(d.landmark,240),status:'Requested',offer:null,updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path.startsWith('/media/')||path.startsWith('/evidence/')||path.startsWith('/sellphoto/')){if(!path.startsWith('/media/'))requireThat(admin,'Owner access required',403);requireThat(/^\/(media|evidence|sellphoto)\/[\da-f-]{36}$/.test(path),'Photo not found',404);let f=await b.get(path.slice(1));requireThat(f,'Photo not found',404);return new Response(f.body,{headers:{'Content-Type':f.httpMetadata.contentType,'Cache-Control':admin?'private, no-store':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})}
 requireThat(admin,'Owner access required',403);
 if(path==='/api/jobs'&&req.method==='GET')return reply((await entries(b,'jobs/')).sort((a,c)=>c.created.localeCompare(a.created)));
 if(path==='/api/sells'&&req.method==='GET')return reply((await entries(b,'sells/')).sort((a,c)=>c.created.localeCompare(a.created)));
 requireThat(req.method==='POST','Unsupported method',405);
 if(path==='/api/upload'){let d=await body(req,2800000);let f=imgData(d.photo),id=uuid();await b.put('media/'+id,f.buf,{httpMetadata:{contentType:f.type}});return reply({url:'/media/'+id})}
 let d=await body(req);
 if(path==='/api/settings'){let name=clean(d.name,80),phone=clean(d.phone,16);requireThat(name&&/^[1-9]\d{7,14}$/.test(phone)&&coords(d.lat,d.lon)&&Number.isSafeInteger(d.fee)&&d.fee>=0&&d.fee<=100000,'Check shop name, WhatsApp number with country code, shop pin and fee');await write(b,'shop/settings',{name,phone,lat:d.lat,lon:d.lon,address:clean(d.address,300),fee:d.fee});return reply({ok:true})}
 if(path==='/api/phone'){
 requireThat(!d.id||/^[a-f0-9-]{36}$/.test(d.id),'Invalid listing');let id=d.id||uuid(),name=clean(d.name,100),condition=clean(d.condition,1200);requireThat(name&&condition&&Number.isSafeInteger(d.price)&&d.price>0&&d.price<=10000000&&['Available','Reserved','Sold'].includes(d.status),'Check model, price, status and condition');requireThat(Array.isArray(d.photos)&&d.photos.length>=1&&d.photos.length<=8&&d.photos.every(p=>/^\/media\/[\da-f-]{36}$/.test(p)),'Upload 1–8 photos');
 const record={id,name,storage:clean(d.storage,50),condition,price:d.price,status:d.status,photos:d.photos,updated:new Date().toISOString()};if(d.id)requireThat(await b.head('phones/'+id),'Listing not found',404);await write(b,'phones/'+id,record);return reply({ok:true})
 }
 if(path==='/api/delphone'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid listing');const target=await read(b,'phones/'+d.id,null);requireThat(target,'Listing not found',404);await b.del('phones/'+d.id);
 const used=new Set((await entries(b,'phones/')).flatMap(p=>p.photos||[]));
 for(const u of target.photos||[])if(/^\/media\/[\da-f-]{36}$/.test(u)&&!used.has(u))await b.del(u.slice(1));
 return reply({ok:true})
 }
 if(path==='/api/job'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const obj=await b.get('jobs/'+d.id);requireThat(obj,'Booking not found',404);let j=await obj.json();let next={'Requested':['Pickup scheduled','Cancelled'],'Pickup scheduled':['Picked up','Cancelled'],'Picked up':['Approved on call','Ready for return'],'Approved on call':['Repairing','Ready for return'],'Repairing':['Ready for return'],'Ready for return':['Out for return'],'Out for return':['Delivered']};requireThat(next[j.status]?.includes(d.status),'Booking changed. Refresh the dashboard.',409);
 if(d.status==='Approved on call'){requireThat(Number.isSafeInteger(d.estimate)&&d.estimate>=0&&d.estimate<=1000000,'Enter the agreed repair estimate');j.estimate=d.estimate;j.approvedAt=new Date().toISOString()}
 j.status=d.status;j.updated=new Date().toISOString();requireThat(await write(b,'jobs/'+d.id,j,{onlyIf:{etagMatches:obj.etag}}),'Booking changed. Refresh and retry.',409);return reply({ok:true})
 }
 if(path==='/api/deljob'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const j=await read(b,'jobs/'+d.id,null);requireThat(j,'Booking not found',404);await b.del('jobs/'+d.id);if(j.photo)await b.del('evidence/'+d.id);return reply({ok:true})
 }
 if(path==='/api/selljob'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const obj=await b.get('sells/'+d.id);requireThat(obj,'Sell request not found',404);let s=await obj.json();let next={'Requested':['Offer sent','Declined'],'Offer sent':['Inspection scheduled','Purchased','Declined'],'Inspection scheduled':['Purchased','Declined']};requireThat(next[s.status]?.includes(d.status),'Request changed. Refresh the dashboard.',409);
 if(d.status==='Offer sent'){requireThat(Number.isSafeInteger(d.offer)&&d.offer>=0&&d.offer<=10000000,'Enter the offered price');s.offer=d.offer}
 s.status=d.status;s.updated=new Date().toISOString();requireThat(await write(b,'sells/'+d.id,s,{onlyIf:{etagMatches:obj.etag}}),'Request changed. Refresh and retry.',409);return reply({ok:true})
 }
 if(path==='/api/delsell'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const s=await read(b,'sells/'+d.id,null);requireThat(s,'Sell request not found',404);await b.del('sells/'+d.id);
 for(const u of s.photos||[])if(/^\/sellphoto\/[\da-f-]{36}$/.test(u))await b.del(u.slice(1));
 return reply({ok:true})
 }return reply({error:'Not found'},404)
}
