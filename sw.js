const prefix = 'om-' + self.registration.scope + '-';
const cacheName = prefix + '2.6.1';
const files = ['./staff.js','./logo.png','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./maskable.png','./favicon.png','./', './index.html', './manifest.json','./vendor/firebase-app-compat.js','./vendor/firebase-auth-compat.js','./vendor/firebase-firestore-compat.js','./vendor/xlsx.full.min.js'].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install', e=>e.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(url=>new Request(url,{cache:'no-store'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith(prefix)&&k!==cacheName) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e=>{
  const req=e.request, url=new URL(req.url);
  url.search='';
  if(req.method!=='GET'||!files.includes(url.href)) return;
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const res=await fetch(req,{cache:'no-store'});
      if(res.ok) await cache.put(url.href,res.clone()).catch(()=>{});
      if(res.status<500) return res;
    }catch{}
    return await cache.match(url.href)||Response.error();
  })());
});
