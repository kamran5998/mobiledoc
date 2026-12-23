const CACHE='mobiledock-v6';
const SHELL=['/','/index.html','/style.css','/app.js','/map.js','/manifest.webmanifest','/icon-192.png','/icon-512.png','/img/acc-charger.jpg','/img/acc-earbuds.jpg','/img/acc-powerbank.jpg','/img/acc-watch.jpg','/img/acc-cover.jpg'];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin||/^\/(api|media|evidence|sellphoto)\//.test(url.pathname))return;
 e.respondWith(
  fetch(req).then(res=>{
   if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}
   return res;
  }).catch(()=>caches.match(req))
 );
});
