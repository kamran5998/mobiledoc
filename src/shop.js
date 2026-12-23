const initial={name:'MobileDock',phone:'918857969687',shopNo:'',street:'',area:'',city:'',district:'',state:'',address:'',lat:null,lon:null,fee:null};
const shopReady=cfg=>Boolean(cfg.address||(cfg.area&&cfg.city&&cfg.district)||coords(cfg.lat,cfg.lon));
const shopOrigin=cfg=>coords(cfg.lat,cfg.lon)?[cfg.lat,cfg.lon]:[20.667,75.351];
const defaultCategories=[
 ['chargers','Chargers','/img/acc-charger.jpg'],
 ['cables','Charging Cables','/img/acc-charger.jpg'],
 ['earbuds','Earbuds','/img/acc-earbuds.jpg'],
 ['headphones','Headphones','/img/acc-earbuds.jpg'],
 ['neckbands','Neckbands','/img/acc-earbuds.jpg'],
 ['speakers','Bluetooth Speakers','/img/acc-powerbank.jpg'],
 ['covers','Mobile Covers','/img/acc-cover.jpg'],
 ['tempered-glass','Tempered Glass','/img/acc-cover.jpg'],
 ['power-banks','Power Banks','/img/acc-powerbank.jpg'],
 ['smart-watches','Smart Watches','/img/acc-watch.jpg'],
 ['holders','Mobile Holders','/img/acc-cover.jpg'],
 ['otg-adapters','OTG and Adapters','/img/acc-charger.jpg'],
 ['memory-cards','Memory Cards','/img/acc-powerbank.jpg'],
 ['screen-protectors','Screen Protectors','/img/acc-cover.jpg'],
 ['other','Other Accessories','/img/acc-watch.jpg']
].map(([id,name,image],i)=>({id,name,image,enabled:true,order:i}));
const sampleAccs=[
 ['sample-charger','33W GaN Fast Charger + Cable','chargers','MobileDock Select',899,1299,'Dual-port USB-C PD fast charger with braided cable included.','/img/acc-charger.jpg',true],
 ['sample-earbuds','ANC Wireless Earbuds','earbuds','MobileDock Select',1499,2199,'Active noise cancellation, 30h battery case, Type-C fast charge.','/img/acc-earbuds.jpg',true],
 ['sample-powerbank','10000mAh Slim Power Bank','power-banks','MobileDock Select',1199,1699,'22.5W dual-output fast charging power bank with LED battery indicator.','/img/acc-powerbank.jpg',true],
 ['sample-watch','AMOLED Calling Smart Watch','smart-watches','MobileDock Select',1999,2999,'1.43" AMOLED display, Bluetooth calling, IP68 water resistance.','/img/acc-watch.jpg',true],
 ['sample-cover','MagSafe Matte Case + Glass','covers','MobileDock Select',399,599,'Shockproof frosted back cover paired with edge-to-edge tempered glass.','/img/acc-cover.jpg',false]
].map(([id,name,categoryId,brand,price,mrp,description,img,featured])=>({id,name,categoryId,brand,price,mrp,stock:1,featured,description,photos:[img],status:'Sample'}));
async function getCategories(b){
 let cats=await read(b,'shop/categories',null);
 if(!Array.isArray(cats)||!cats.length){cats=defaultCategories.map(c=>({...c}));await write(b,'shop/categories',cats)}
 return cats.sort((a,c)=>(a.order??0)-(c.order??0));
}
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
const examples=[
 ['iphone13','iPhone 13','128 GB','hero'],['iphone12','iPhone 12 Pro','128 GB','iphone12'],['galaxy','Samsung Galaxy S21','128 GB','galaxy-s21'],['oneplus','OnePlus 9','128 GB','oneplus9'],['pixel','Google Pixel 6','128 GB','pixel6']
].map(([id,name,storage,img],i)=>({id,name,storage,price:[24500,29500,18500,16000,17500][i],condition:'Illustrative listing',photos:['/img/'+img+'.webp'],status:'Sample'}));
 if(path==='/api/catalog'&&req.method==='GET'){let [phones,cats,accs]=await Promise.all([entries(b,'phones/'),getCategories(b),entries(b,'accessories/')]);return reply({settings:cfg,phones:phones.length?phones.sort((a,b)=>b.updated.localeCompare(a.updated)):examples,categories:cats,accessories:accs.length?accs.sort((a,b)=>b.updated.localeCompare(a.updated)):sampleAccs,admin})}
 if(path==='/api/book'&&req.method==='POST'){
 let d=await body(req,2800000),name=clean(d.name,100),phone=clean(d.phone,20),model=clean(d.model,120),problem=clean(d.problem,1400);
 requireThat(cfg.fee!==null&&shopReady(cfg),'Pickup settings are being configured',409);requireThat(d.fee===cfg.fee,'Pickup fee has changed. Refresh to confirm the new fee.',409);
 requireThat(name&&/^\d{10}$/.test(phone)&&model&&problem,'Enter your name, 10-digit mobile number, model and problem');requireThat(coords(d.lat,d.lon),'Select your pickup point');const [sLat,sLon]=shopOrigin(cfg);requireThat(distance(sLat,sLon,d.lat,d.lon)<=30,'Pickup is available within 30 km of the shop');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the booking form');const id=d.token,ref='R-'+id.slice(0,8).toUpperCase(),k='jobs/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 if(d.photo){const f=imgData(d.photo);await b.put('evidence/'+id,f.buf,{httpMetadata:{contentType:f.type},onlyIf:{etagDoesNotMatch:'*'}})}
 await write(b,k,{id,ref,name,phone,model,problem,lat:d.lat,lon:d.lon,address:clean(d.address,300),landmark:clean(d.landmark,240),photo:!!d.photo,fee:cfg.fee,status:'Requested',estimate:null,updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path==='/api/sell'&&req.method==='POST'){
 let d=await body(req,2800000),name=clean(d.name,100),phone=clean(d.phone,20),brand=clean(d.brand,60),model=clean(d.model,120),ram=clean(d.ram,30),storage=clean(d.storage,30),color=clean(d.color,50),year=clean(String(d.year??''),12),expectedPrice=Number(d.expectedPrice);
 requireThat(shopReady(cfg),'Pickup settings are being configured',409);
 requireThat(brand&&model&&ram&&storage&&color&&year&&Number.isSafeInteger(expectedPrice)&&expectedPrice>=500&&expectedPrice<=10000000,'Complete all device details and enter a valid expected price');
 requireThat(['Like New','Good','Fair','Needs Repair'].includes(d.condition),'Select device condition');
 requireThat(Array.isArray(d.photos)&&d.photos.length>=1&&d.photos.length<=4,'Upload 1–4 phone photos');
 requireThat(name&&/^\d{10}$/.test(phone),'Enter your name and 10-digit mobile number');requireThat(coords(d.lat,d.lon),'Select your pickup point');const [sLat,sLon]=shopOrigin(cfg);requireThat(distance(sLat,sLon,d.lat,d.lon)<=30,'Pickup is available within 30 km of the shop');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the selling form');const id=d.token,ref='S-'+id.slice(0,8).toUpperCase(),k='sells/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 const files=d.photos.map(imgData),photoUrls=[];
 for(const f of files){const pid=uuid();await b.put('sellphoto/'+pid,f.buf,{httpMetadata:{contentType:f.type},onlyIf:{etagDoesNotMatch:'*'}});photoUrls.push('/sellphoto/'+pid)}
 const issues=Array.isArray(d.issues)?d.issues.map(x=>clean(x,60)).filter(Boolean).slice(0,10):[];
 const accessories=Array.isArray(d.accessories)?d.accessories.map(x=>clean(x,40)).filter(Boolean).slice(0,5):[];
 await write(b,k,{id,ref,name,phone,brand,model,ram,storage,color,year,expectedPrice,condition:d.condition,issues,accessories,notes:clean(d.notes,1000),photos:photoUrls,lat:d.lat,lon:d.lon,address:clean(d.address,300),landmark:clean(d.landmark,240),status:'Requested',offer:null,updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path==='/api/buy'&&req.method==='POST'){
 let d=await body(req,80000),name=clean(d.name,100),phone=clean(d.phone,20),mode=d.mode==='delivery'?'delivery':'pickup',phoneId=clean(d.phoneId,60);
 requireThat(/^[a-f0-9-]{36}$/.test(phoneId),'This phone is not available for purchase');
 requireThat(name&&/^\d{10}$/.test(phone),'Enter your name and 10-digit mobile number');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the buy form');
 const id=d.token,ref='B-'+id.slice(0,8).toUpperCase(),k='buys/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 const target=await read(b,'phones/'+phoneId,null);requireThat(target,'Phone listing not found',404);
 requireThat(target.status==='Available','This phone is currently '+target.status.toLowerCase(),409);
 let lat=null,lon=null,fee=0;
 if(mode==='delivery'){
  requireThat(cfg.fee!==null&&shopReady(cfg),'Delivery settings are being configured',409);
  requireThat(coords(d.lat,d.lon),'Select your delivery location on the map');
  const [sLat,sLon]=shopOrigin(cfg);requireThat(distance(sLat,sLon,d.lat,d.lon)<=30,'Delivery is available within 30 km of the shop');
  lat=d.lat;lon=d.lon;fee=cfg.fee;
 }
 await write(b,k,{id,ref,phoneId,phoneName:target.name,phoneStorage:target.storage,price:target.price,photo:target.photos?.[0]||'',name,phone,mode,lat,lon,address:clean(d.address,300),landmark:clean(d.landmark,240),note:clean(d.note,500),fee,total:target.price+fee,status:'Pending approval',updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path==='/api/order'&&req.method==='POST'){
 let d=await body(req,80000),name=clean(d.name,100),phone=clean(d.phone,20),mode=d.mode==='delivery'?'delivery':'pickup';
 requireThat(name&&/^\d{10}$/.test(phone),'Enter your name and 10-digit mobile number');
 requireThat(Array.isArray(d.items)&&d.items.length>=1&&d.items.length<=25,'Your cart is empty');
 requireThat(/^[a-f0-9-]{36}$/.test(d.token),'Reload the checkout form');
 const id=d.token,ref='O-'+id.slice(0,8).toUpperCase(),k='orders/'+id;let prior=await read(b,k,null);if(prior)return reply({ref});
 let lat=null,lon=null,fee=0;
 if(mode==='delivery'){
  requireThat(cfg.fee!==null&&shopReady(cfg),'Delivery settings are being configured',409);
  requireThat(coords(d.lat,d.lon),'Select your delivery location on the map');
  const [sLat,sLon]=shopOrigin(cfg);requireThat(distance(sLat,sLon,d.lat,d.lon)<=30,'Delivery is available within 30 km of the shop');
  lat=d.lat;lon=d.lon;fee=cfg.fee;
 }
 const liveAccs=await entries(b,'accessories/'),byId=new Map(liveAccs.map(a=>[a.id,a]));
 const orderItems=[];let subtotal=0;
 for(const it of d.items){
  const qty=Number(it.qty);requireThat(Number.isSafeInteger(qty)&&qty>=1&&qty<=20,'Invalid item quantity');
  const item=byId.get(it.id);requireThat(item,'One or more items are no longer available',409);
  requireThat(item.status==='In Stock'&&item.stock>=qty,item.name+' does not have enough stock',409);
  orderItems.push({id:item.id,name:item.name,price:item.price,qty,photo:item.photos?.[0]||''});subtotal+=item.price*qty;
 }
 await write(b,k,{id,ref,name,phone,mode,lat,lon,address:clean(d.address,300),landmark:clean(d.landmark,240),items:orderItems,subtotal,fee,total:subtotal+fee,status:'Pending',updated:new Date().toISOString(),created:new Date().toISOString()},{onlyIf:{etagDoesNotMatch:'*'}});return reply({ref},201)
 }
 if(path.startsWith('/media/')||path.startsWith('/evidence/')||path.startsWith('/sellphoto/')){if(!path.startsWith('/media/'))requireThat(admin,'Owner access required',403);requireThat(/^\/(media|evidence|sellphoto)\/[\da-f-]{36}$/.test(path),'Photo not found',404);let f=await b.get(path.slice(1));requireThat(f,'Photo not found',404);return new Response(f.body,{headers:{'Content-Type':f.httpMetadata.contentType,'Cache-Control':admin?'private, no-store':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})}
 requireThat(admin,'Owner access required',403);
 if(path==='/api/jobs'&&req.method==='GET')return reply((await entries(b,'jobs/')).sort((a,c)=>c.created.localeCompare(a.created)));
 if(path==='/api/buys'&&req.method==='GET')return reply((await entries(b,'buys/')).sort((a,c)=>c.created.localeCompare(a.created)));
 if(path==='/api/sells'&&req.method==='GET')return reply((await entries(b,'sells/')).sort((a,c)=>c.created.localeCompare(a.created)));
 if(path==='/api/orders'&&req.method==='GET')return reply((await entries(b,'orders/')).sort((a,c)=>c.created.localeCompare(a.created)));
 requireThat(req.method==='POST','Unsupported method',405);
 if(path==='/api/upload'){let d=await body(req,2800000);let f=imgData(d.photo),id=uuid();await b.put('media/'+id,f.buf,{httpMetadata:{contentType:f.type}});return reply({url:'/media/'+id})}
 let d=await body(req);
 if(path==='/api/settings'){
  const name=clean(d.name,80),phone=clean(d.phone,16),fee=Number(d.fee),shopNo=clean(d.shopNo,120),street=clean(d.street,120),area=clean(d.area,120),city=clean(d.city,80),district=clean(d.district,80),stateName=clean(d.state,80);
  requireThat(name&&/^[1-9]\d{7,14}$/.test(phone)&&area&&city&&district&&Number.isSafeInteger(fee)&&fee>=0&&fee<=100000,'Check shop name, WhatsApp number, area, city, district and fee');
  const address=[shopNo,street,area,city,district,stateName].filter(Boolean).join(', ');
  const lat=coords(d.lat,d.lon)?d.lat:(coords(cfg.lat,cfg.lon)?cfg.lat:null);
  const lon=coords(d.lat,d.lon)?d.lon:(coords(cfg.lat,cfg.lon)?cfg.lon:null);
  await write(b,'shop/settings',{name,phone,shopNo,street,area,city,district,state:stateName,address,lat,lon,fee});
  return reply({ok:true})
 }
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
 }
 if(path==='/api/category'){
 const cats=await getCategories(b),name=clean(d.name,60),imgUrl=clean(d.image,120);
 requireThat(name,'Enter a category name');
 requireThat(!imgUrl||/^(\/media\/[\da-f-]{36}|\/img\/[a-z0-9-]+\.(png|webp|jpg))$/.test(imgUrl),'Invalid category image');
 const id=clean(d.id,60);
 if(id){
  const idx=cats.findIndex(c=>c.id===id);requireThat(idx>=0,'Category not found',404);
  const oldImg=cats[idx].image;
  cats[idx]={...cats[idx],name,image:imgUrl,enabled:d.enabled!==false};
  await write(b,'shop/categories',cats);
  if(oldImg&&oldImg!==imgUrl&&/^\/media\/[\da-f-]{36}$/.test(oldImg)){
   const used=new Set([...cats.map(c=>c.image),...(await entries(b,'phones/')).flatMap(p=>p.photos||[]),...(await entries(b,'accessories/')).flatMap(a=>a.photos||[])]);
   if(!used.has(oldImg))await b.del(oldImg.slice(1));
  }
 }else{
  requireThat(!cats.some(c=>c.name.toLowerCase()===name.toLowerCase()),'Category already exists');
  cats.push({id:uuid(),name,image:imgUrl,enabled:d.enabled!==false,order:cats.length});
  await write(b,'shop/categories',cats);
 }
 return reply({ok:true,categories:cats})
 }
 if(path==='/api/reordercat'){
 const cats=await getCategories(b),order=Array.isArray(d.order)?d.order:[];
 const map=new Map(cats.map(c=>[c.id,c])),next=[];
 for(const id of order)if(map.has(id)){next.push({...map.get(id),order:next.length});map.delete(id)}
 for(const c of map.values())next.push({...c,order:next.length});
 await write(b,'shop/categories',next);return reply({ok:true,categories:next})
 }
 if(path==='/api/delcat'){
 const cats=await getCategories(b),id=clean(d.id,60),idx=cats.findIndex(c=>c.id===id);
 requireThat(idx>=0,'Category not found',404);
 const accs=await entries(b,'accessories/'),inUse=accs.filter(a=>a.categoryId===id).length;
 requireThat(inUse===0,'Cannot delete category used by '+inUse+' accessory listing(s). Reassign or delete them first.',409);
 const [removed]=cats.splice(idx,1);const reordered=cats.map((c,i)=>({...c,order:i}));
 await write(b,'shop/categories',reordered);
 if(removed.image&&/^\/media\/[\da-f-]{36}$/.test(removed.image)){
  const used=new Set([...reordered.map(c=>c.image),...(await entries(b,'phones/')).flatMap(p=>p.photos||[]),...accs.flatMap(a=>a.photos||[])]);
  if(!used.has(removed.image))await b.del(removed.image.slice(1));
 }
 return reply({ok:true,categories:reordered})
 }
 if(path==='/api/acc'){
 requireThat(!d.id||/^[a-f0-9-]{36}$/.test(d.id),'Invalid accessory');
 const cats=await getCategories(b),catId=clean(d.categoryId,60);requireThat(cats.some(c=>c.id===catId),'Select a valid category');
 let id=d.id||uuid(),name=clean(d.name,100),brand=clean(d.brand,60),description=clean(d.description,1200),price=Number(d.price),mrp=d.mrp?Number(d.mrp):null,stock=Number(d.stock);
 requireThat(name&&description&&Number.isSafeInteger(price)&&price>0&&price<=10000000,'Check accessory name, price and description');
 requireThat(mrp===null||(Number.isSafeInteger(mrp)&&mrp>=price&&mrp<=10000000),'MRP must be greater than or equal to selling price');
 requireThat(Number.isSafeInteger(stock)&&stock>=0&&stock<=100000,'Enter valid stock quantity');
 requireThat(Array.isArray(d.photos)&&d.photos.length>=1&&d.photos.length<=6&&d.photos.every(p=>/^\/media\/[\da-f-]{36}$/.test(p)),'Upload 1–6 photos');
 const record={id,name,categoryId:catId,brand,price,mrp,stock,status:stock>0?'In Stock':'Out of Stock',featured:!!d.featured,description,photos:d.photos,updated:new Date().toISOString()};
 if(d.id)requireThat(await b.head('accessories/'+id),'Accessory not found',404);
 await write(b,'accessories/'+id,record);return reply({ok:true})
 }
 if(path==='/api/delacc'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid accessory');const target=await read(b,'accessories/'+d.id,null);requireThat(target,'Accessory not found',404);await b.del('accessories/'+d.id);
 const cats=await getCategories(b);
 const used=new Set([...cats.map(c=>c.image),...(await entries(b,'phones/')).flatMap(p=>p.photos||[]),...(await entries(b,'accessories/')).flatMap(a=>a.photos||[])]);
 for(const u of target.photos||[])if(/^\/media\/[\da-f-]{36}$/.test(u)&&!used.has(u))await b.del(u.slice(1));
 return reply({ok:true})
 }
 if(path==='/api/accorder'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid order');const obj=await b.get('orders/'+d.id);requireThat(obj,'Order not found',404);let o=await obj.json();
 const next={'Pending':['Confirmed','Cancelled'],'Confirmed':['Ready','Completed','Cancelled'],'Ready':['Completed','Cancelled']};
 requireThat(next[o.status]?.includes(d.status),'Order changed. Refresh the dashboard.',409);
 o.status=d.status;o.updated=new Date().toISOString();requireThat(await write(b,'orders/'+d.id,o,{onlyIf:{etagMatches:obj.etag}}),'Order changed. Refresh and retry.',409);return reply({ok:true})
 }
 if(path==='/api/delorder'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid order');const o=await read(b,'orders/'+d.id,null);requireThat(o,'Order not found',404);await b.del('orders/'+d.id);return reply({ok:true})
 }
 if(path==='/api/buyjob'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const obj=await b.get('buys/'+d.id);requireThat(obj,'Buy request not found',404);let br=await obj.json();
 const next={'Pending approval':['Approved','Rejected'],'Approved':['Completed','Rejected']};
 requireThat(next[br.status]?.includes(d.status),'Request changed. Refresh the dashboard.',409);
 const pObj=await b.get('phones/'+br.phoneId);
 if(pObj){
  const ph=await pObj.json();
  if(d.status==='Approved'&&ph.status==='Available')await write(b,'phones/'+ph.id,{...ph,status:'Reserved',updated:new Date().toISOString()},{onlyIf:{etagMatches:pObj.etag}});
  else if(d.status==='Completed'&&ph.status!=='Sold')await write(b,'phones/'+ph.id,{...ph,status:'Sold',updated:new Date().toISOString()},{onlyIf:{etagMatches:pObj.etag}});
  else if(d.status==='Rejected'&&br.status==='Approved'&&ph.status==='Reserved')await write(b,'phones/'+ph.id,{...ph,status:'Available',updated:new Date().toISOString()},{onlyIf:{etagMatches:pObj.etag}});
 }
 br.status=d.status;br.updated=new Date().toISOString();requireThat(await write(b,'buys/'+d.id,br,{onlyIf:{etagMatches:obj.etag}}),'Request changed. Refresh and retry.',409);return reply({ok:true})
 }
 if(path==='/api/delbuy'){
 requireThat(/^[\da-f-]{36}$/.test(d.id),'Invalid request');const br=await read(b,'buys/'+d.id,null);requireThat(br,'Buy request not found',404);await b.del('buys/'+d.id);return reply({ok:true})
 }return reply({error:'Not found'},404)
}
